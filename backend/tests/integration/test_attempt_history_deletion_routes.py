"""
Testes de integração e segurança para exclusão (arquivamento lógico) de métricas
de histórico pessoal (SCRUM-103 / SCRUM-212 / SCRUM-214 / CT-28 e CT-29).

Cobre todos os critérios de aceite em Gherkin da US SCRUM-103:
- CT-28 (Cenário 1): Redefinição bem-sucedida das métricas pessoais preservando
  integridade competitiva (ranking e trava de desafios diários) via soft delete.
- CT-29 (Cenário 2): Bloqueio de acesso sem token JWT válido (401 Unauthorized)
  e bloqueio de tentativa de manipulação em conta/tentativa de terceiro (403 Forbidden).
"""
import pytest
from app.extensions import db
from app.models import User, Challenge, UserAttempt, AttemptWordError
from app.services.token_service import TokenService


@pytest.fixture
def student_headers(sample_user):
    token = TokenService.generate_access_token(sample_user.id, sample_user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def second_student(app):
    user = User(username="carloslima", email="carlos@example.com", role="student")
    user.set_password("SenhaSegura123")
    db.session.add(user)
    db.session.commit()
    return user


@pytest.fixture
def second_student_headers(second_student):
    token = TokenService.generate_access_token(second_student.id, second_student.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin_user(app):
    admin = User(username="adminhistory", email="adminhistory@example.com", role="admin")
    admin.set_password("SenhaSegura123")
    db.session.add(admin)
    db.session.commit()
    return admin


@pytest.fixture
def admin_headers(admin_user):
    token = TokenService.generate_access_token(admin_user.id, admin_user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def sample_challenge(app):
    challenge = Challenge(
        title="Daily Listening Challenge",
        video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        youtube_video_id="dQw4w9WgXcQ",
        start_time_seconds=0,
        end_time_seconds=12,
        difficulty="medium",
        accent="American",
        transcript_official="Walk through the door though it is dark",
        is_active=True,
    )
    db.session.add(challenge)
    db.session.commit()
    return challenge


class TestAttemptHistoryDeletionCT28:
    """CT-28 / Cenário 1: Arquivamento lógico preservando integridade competitiva."""

    def test_ct28_delete_my_attempts_archives_personal_metrics_and_preserves_fair_play(
        self, client, student_headers, sample_user, sample_challenge
    ):
        # Cria 2 tentativas com erros para popular métricas pessoais e weak words
        for transcript in (
            "Walk thru the door though it is dark",
            "Walk the door it is dark",
        ):
            sub_res = client.post(
                f"/api/challenges/{sample_challenge.id}/submit",
                json={"submitted_transcript": transcript},
                headers=student_headers,
            )
            assert sub_res.status_code == 200

        # Antes da limpeza: indicadores pessoais e palavras para revisar estão populados
        pre_summary = client.get("/api/attempts/me", headers=student_headers)
        assert pre_summary.status_code == 200
        pre_data = pre_summary.get_json()
        assert pre_data["total_attempts"] == 2
        assert pre_data["average_accuracy"] > 0
        assert len(pre_data["attempts"]) == 2
        assert pre_data["attempts"][0]["challenge_title"] == sample_challenge.title

        pre_weak = client.get("/api/dashboard/weak-words", headers=student_headers)
        assert pre_weak.status_code == 200
        assert len(pre_weak.get_json()["weak_words"]) > 0

        # Confirma limpeza via DELETE /api/attempts/me
        del_res = client.delete("/api/attempts/me", headers=student_headers)
        assert del_res.status_code == 200
        del_data = del_res.get_json()
        assert del_data["archived_count"] == 2
        assert del_data["archived_at"] is not None
        assert del_data["ranking_preserved"] is True
        assert del_data["daily_challenges_lock_preserved"] is True

        # Dashboard pessoal passa a exibir contadores de estudo zerados e lista vazia
        post_summary = client.get("/api/attempts/me", headers=student_headers)
        assert post_summary.status_code == 200
        post_data = post_summary.get_json()
        assert post_data["total_attempts"] == 0
        assert post_data["average_accuracy"] == 0.0
        assert post_data["words_correct"] == 0
        assert post_data["words_total"] == 0
        assert post_data["attempts"] == []
        assert post_data["archived_attempts_count"] == 2
        assert post_data["last_archived_at"] is not None

        # Card de Palavras para Revisar também respeita o arquivamento pessoal
        post_weak = client.get("/api/dashboard/weak-words", headers=student_headers)
        assert post_weak.status_code == 200
        assert post_weak.get_json()["weak_words"] == []

        # Fair Play: registros físicos permanecem no banco (soft delete) para ranking e trava diária
        persisted_attempts = UserAttempt.query.filter_by(user_id=sample_user.id).all()
        assert len(persisted_attempts) == 2
        assert all(a.archived_at is not None for a in persisted_attempts)
        assert AttemptWordError.query.filter_by(user_id=sample_user.id).count() > 0

    def test_ct28_new_study_cycle_after_reset_tracks_only_new_attempts(
        self, client, student_headers, sample_user, sample_challenge
    ):
        # Ciclo antigo
        res1 = client.post(
            f"/api/challenges/{sample_challenge.id}/submit",
            json={"submitted_transcript": "Walk thru the door though it is dark"},
            headers=student_headers,
        )
        assert res1.status_code == 200

        # Redefine histórico
        assert client.delete("/api/attempts/me", headers=student_headers).status_code == 200

        # Novo ciclo com 100% de acerto
        res2 = client.post(
            f"/api/challenges/{sample_challenge.id}/submit",
            json={"submitted_transcript": "Walk through the door though it is dark"},
            headers=student_headers,
        )
        assert res2.status_code == 200

        summary = client.get("/api/attempts/me", headers=student_headers).get_json()
        assert summary["total_attempts"] == 1
        assert summary["average_accuracy"] == 100.0
        assert summary["archived_attempts_count"] == 1

        weak = client.get("/api/dashboard/weak-words", headers=student_headers).get_json()
        assert weak["weak_words"] == []

    def test_ct28_delete_single_attempt_by_owner_is_soft_and_idempotent(
        self, client, student_headers, sample_user, sample_challenge
    ):
        r1 = client.post(
            f"/api/challenges/{sample_challenge.id}/submit",
            json={"submitted_transcript": "Walk thru the door though it is dark"},
            headers=student_headers,
        )
        r2 = client.post(
            f"/api/challenges/{sample_challenge.id}/submit",
            json={"submitted_transcript": "Walk through the door though it is"},
            headers=student_headers,
        )
        attempt_1_id = r1.get_json()["attempt"]["id"]
        attempt_2_id = r2.get_json()["attempt"]["id"]

        # Arquiva apenas a tentativa 1
        del_one = client.delete(f"/api/attempts/{attempt_1_id}", headers=student_headers)
        assert del_one.status_code == 200
        del_payload = del_one.get_json()
        assert del_payload["archived_count"] == 1
        assert del_payload["already_archived"] is False
        assert del_payload["attempt"]["archived_at"] is not None
        assert del_payload["ranking_preserved"] is True

        # Chamada repetida na mesma tentativa já arquivada é idempotente
        del_again = client.delete(f"/api/attempts/{attempt_1_id}", headers=student_headers)
        assert del_again.status_code == 200
        assert del_again.get_json()["archived_count"] == 0
        assert del_again.get_json()["already_archived"] is True

        # Apenas tentativa 2 permanece ativa no Dashboard pessoal e no ranking de palavras
        summary = client.get("/api/attempts/me", headers=student_headers).get_json()
        assert summary["total_attempts"] == 1
        assert summary["attempts"][0]["id"] == attempt_2_id

        weak_words = [
            w["word"]
            for w in client.get("/api/dashboard/weak-words", headers=student_headers).get_json()["weak_words"]
        ]
        assert weak_words == ["dark"]

    def test_ct28_delete_my_attempts_when_empty_returns_200_zero_count(
        self, client, student_headers
    ):
        res = client.delete("/api/attempts/me", headers=student_headers)
        assert res.status_code == 200
        assert res.get_json()["archived_count"] == 0


class TestAttemptHistorySecurityCT29:
    """CT-29 / Cenário 2: Segurança JWT e validação estrita de propriedade."""

    def test_ct29_unauthenticated_and_invalid_tokens_return_401(
        self, client, sample_user
    ):
        # Sem token
        assert client.get("/api/attempts/me").status_code == 401
        assert client.delete("/api/attempts/me").status_code == 401
        assert client.delete("/api/attempts/1").status_code == 401

        # Token inválido
        bad_headers = {"Authorization": "Bearer token.invalido.jwt"}
        assert client.get("/api/attempts/me", headers=bad_headers).status_code == 401
        assert client.delete("/api/attempts/me", headers=bad_headers).status_code == 401
        assert client.delete("/api/attempts/1", headers=bad_headers).status_code == 401

        # Token temporário 2FA (não é access token)
        temp_token = TokenService.generate_2fa_temp_token(sample_user.id)
        temp_headers = {"Authorization": f"Bearer {temp_token}"}
        assert client.delete("/api/attempts/me", headers=temp_headers).status_code == 401
        assert client.delete("/api/attempts/1", headers=temp_headers).status_code == 401

    def test_ct29_delete_third_party_attempt_by_id_returns_403_and_preserves_data(
        self,
        client,
        student_headers,
        second_student_headers,
        admin_headers,
        sample_user,
        sample_challenge,
    ):
        # Estudante 1 cria uma tentativa
        sub = client.post(
            f"/api/challenges/{sample_challenge.id}/submit",
            json={"submitted_transcript": "Walk thru the door though it is dark"},
            headers=student_headers,
        )
        attempt_id = sub.get_json()["attempt"]["id"]

        # Estudante 2 tenta arquivar tentativa do Estudante 1 -> 403 Forbidden
        res_other = client.delete(
            f"/api/attempts/{attempt_id}",
            headers=second_student_headers,
        )
        assert res_other.status_code == 403

        # Até mesmo outro usuário com perfil admin não pode manipular métricas pessoais via rota do dono
        res_admin = client.delete(
            f"/api/attempts/{attempt_id}",
            headers=admin_headers,
        )
        assert res_admin.status_code == 403

        # Registro do Estudante 1 permanece intacto e ativo
        attempt = db.session.get(UserAttempt, attempt_id)
        assert attempt is not None
        assert attempt.archived_at is None
        assert client.get("/api/attempts/me", headers=student_headers).get_json()["total_attempts"] == 1

    def test_ct29_delete_me_blocks_foreign_user_id_in_query_or_payload_with_403(
        self,
        client,
        student_headers,
        second_student_headers,
        sample_user,
        second_student,
        sample_challenge,
    ):
        client.post(
            f"/api/challenges/{sample_challenge.id}/submit",
            json={"submitted_transcript": "Walk thru the door though it is dark"},
            headers=student_headers,
        )

        # Tentativa via query string ?user_id=<terceiro> -> 403
        res_query = client.delete(
            f"/api/attempts/me?user_id={sample_user.id}",
            headers=second_student_headers,
        )
        assert res_query.status_code == 403

        # Tentativa via payload JSON {"user_id": <terceiro>} -> 403
        res_body = client.delete(
            "/api/attempts/me",
            json={"user_id": sample_user.id},
            headers=second_student_headers,
        )
        assert res_body.status_code == 403

        # Tentativa via user_id não numérico -> 403
        res_bad = client.delete(
            "/api/attempts/me?user_id=invalid",
            headers=second_student_headers,
        )
        assert res_bad.status_code == 403

        # Passar o próprio user_id ou vazio continua permitido e isolado
        res_self = client.delete(
            f"/api/attempts/me?user_id={second_student.id}",
            headers=second_student_headers,
        )
        assert res_self.status_code == 200

        res_empty_param = client.delete(
            "/api/attempts/me?user_id=",
            headers=second_student_headers,
        )
        assert res_empty_param.status_code == 200

        # Dados do Estudante 1 permanecem 100% preservados
        assert client.get("/api/attempts/me", headers=student_headers).get_json()["total_attempts"] == 1

    def test_ct29_delete_nonexistent_attempt_returns_404(
        self, client, student_headers
    ):
        res = client.delete("/api/attempts/999999", headers=student_headers)
        assert res.status_code == 404

    def test_ct29_resetting_own_history_does_not_affect_other_students(
        self,
        client,
        student_headers,
        second_student_headers,
        sample_challenge,
    ):
        client.post(
            f"/api/challenges/{sample_challenge.id}/submit",
            json={"submitted_transcript": "Walk thru the door though it is dark"},
            headers=student_headers,
        )
        client.post(
            f"/api/challenges/{sample_challenge.id}/submit",
            json={"submitted_transcript": "Walk through the door though it is"},
            headers=second_student_headers,
        )

        # Estudante 1 limpa seu histórico
        assert client.delete("/api/attempts/me", headers=student_headers).status_code == 200

        # Estudante 1 zerado
        assert client.get("/api/attempts/me", headers=student_headers).get_json()["total_attempts"] == 0
        assert client.get("/api/dashboard/weak-words", headers=student_headers).get_json()["weak_words"] == []

        # Estudante 2 intacto
        u2_summary = client.get("/api/attempts/me", headers=second_student_headers).get_json()
        assert u2_summary["total_attempts"] == 1
        u2_weak = client.get("/api/dashboard/weak-words", headers=second_student_headers).get_json()["weak_words"]
        assert [w["word"] for w in u2_weak] == ["dark"]
