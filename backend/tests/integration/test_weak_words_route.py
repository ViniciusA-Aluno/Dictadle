"""
Testes de integração para o mapeamento de palavras erradas e endpoint
GET /api/dashboard/weak-words (SCRUM-119 / SCRUM-209 / SCRUM-211).

Cobre todos os critérios de aceite em Gherkin da US SCRUM-119:
- Cenário 1: Agregação das palavras mais erradas e omitidas em ordem decrescente.
- Cenário 2: Estudante sem erros registrados (sem tentativas ou 100% de acerto).
- Cenário 3: Isolamento entre estudantes e exigência de autenticação JWT (401).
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
    user = User(username="anacosta", email="ana@example.com", role="student")
    user.set_password("SenhaSegura123")
    db.session.add(user)
    db.session.commit()
    return user


@pytest.fixture
def second_student_headers(second_student):
    token = TokenService.generate_access_token(second_student.id, second_student.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def weak_words_challenge(app):
    challenge = Challenge(
        title="Through and Though Pronunciation",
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


@pytest.fixture
def large_vocab_challenge(app):
    challenge = Challenge(
        title="Twelve Words Vocabulary Clip",
        video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        youtube_video_id="dQw4w9WgXcQ",
        start_time_seconds=0,
        end_time_seconds=15,
        difficulty="hard",
        accent="British",
        transcript_official=(
            "alpha bravo charlie delta echo foxtrot "
            "golf hotel india juliet kilo lima"
        ),
        is_active=True,
    )
    db.session.add(challenge)
    db.session.commit()
    return challenge


class TestWeakWordsRoute:
    def test_scenario_1_aggregates_most_missed_and_incorrect_words_descending(
        self, client, student_headers, sample_user, weak_words_challenge
    ):
        # 2 tentativas errando "through" (incorrect) e omitindo "though" (missing)
        for _ in range(2):
            res = client.post(
                f"/api/challenges/{weak_words_challenge.id}/submit",
                json={"submitted_transcript": "Walk thru the door it is dark"},
                headers=student_headers,
            )
            assert res.status_code == 200

        # 2 tentativas omitindo "through" (missing) e acertando "though"
        for _ in range(2):
            res = client.post(
                f"/api/challenges/{weak_words_challenge.id}/submit",
                json={"submitted_transcript": "Walk the door though it is dark"},
                headers=student_headers,
            )
            assert res.status_code == 200

        response = client.get("/api/dashboard/weak-words", headers=student_headers)
        assert response.status_code == 200

        payload = response.get_json()
        assert payload["limit"] == 10
        assert payload["total"] == 2

        weak_words = payload["weak_words"]
        assert weak_words[0]["word"] == "through"
        assert weak_words[0]["expected_word"] == "through"
        assert weak_words[0]["error_count"] == 4
        assert weak_words[0]["incorrect_count"] == 2
        assert weak_words[0]["missing_count"] == 2

        assert weak_words[1]["word"] == "though"
        assert weak_words[1]["expected_word"] == "though"
        assert weak_words[1]["error_count"] == 2
        assert weak_words[1]["incorrect_count"] == 0
        assert weak_words[1]["missing_count"] == 2

        # Garante persistência dos 6 registros exatos na tabela attempt_word_errors
        assert AttemptWordError.query.filter_by(user_id=sample_user.id).count() == 6

    def test_scenario_2_no_attempts_returns_empty_list(self, client, student_headers):
        response = client.get("/api/dashboard/weak-words", headers=student_headers)
        assert response.status_code == 200

        payload = response.get_json()
        assert payload["weak_words"] == []
        assert payload["total"] == 0
        assert payload["limit"] == 10

    def test_scenario_2_only_perfect_attempts_returns_empty_list(
        self, client, student_headers, sample_user, weak_words_challenge
    ):
        submit_res = client.post(
            f"/api/challenges/{weak_words_challenge.id}/submit",
            json={"submitted_transcript": "WALK THROUGH THE DOOR, THOUGH IT IS DARK!"},
            headers=student_headers,
        )
        assert submit_res.status_code == 200
        assert submit_res.get_json()["accuracy_percentage"] == 100.0

        response = client.get("/api/dashboard/weak-words", headers=student_headers)
        assert response.status_code == 200
        assert response.get_json()["weak_words"] == []
        assert AttemptWordError.query.filter_by(user_id=sample_user.id).count() == 0

    def test_scenario_3_requires_valid_jwt_authentication(self, client, sample_user):
        # Sem header Authorization
        res_missing = client.get("/api/dashboard/weak-words")
        assert res_missing.status_code == 401

        # Token malformado/inválido
        res_invalid = client.get(
            "/api/dashboard/weak-words",
            headers={"Authorization": "Bearer token.invalido.aqui"},
        )
        assert res_invalid.status_code == 401

        # Token temporário de 2FA não pode acessar o endpoint
        temp_token = TokenService.generate_2fa_temp_token(sample_user.id)
        res_temp = client.get(
            "/api/dashboard/weak-words",
            headers={"Authorization": f"Bearer {temp_token}"},
        )
        assert res_temp.status_code == 401

    def test_scenario_3_strict_user_isolation(
        self,
        client,
        student_headers,
        second_student_headers,
        weak_words_challenge,
    ):
        # Estudante 1 erra "through"
        r1 = client.post(
            f"/api/challenges/{weak_words_challenge.id}/submit",
            json={"submitted_transcript": "Walk thru the door though it is dark"},
            headers=student_headers,
        )
        assert r1.status_code == 200

        # Estudante 2 omite "dark"
        r2 = client.post(
            f"/api/challenges/{weak_words_challenge.id}/submit",
            json={"submitted_transcript": "Walk through the door though it is"},
            headers=second_student_headers,
        )
        assert r2.status_code == 200

        res_u1 = client.get("/api/dashboard/weak-words", headers=student_headers)
        res_u2 = client.get("/api/dashboard/weak-words", headers=second_student_headers)

        assert res_u1.status_code == 200
        assert res_u2.status_code == 200

        words_u1 = [w["word"] for w in res_u1.get_json()["weak_words"]]
        words_u2 = [w["word"] for w in res_u2.get_json()["weak_words"]]

        assert words_u1 == ["through"]
        assert words_u2 == ["dark"]

    def test_default_top_10_limit_and_custom_limit_param(
        self, client, student_headers, large_vocab_challenge
    ):
        # Submete apenas "alpha" -> 11 palavras omitidas (bravo..lima)
        res_sub = client.post(
            f"/api/challenges/{large_vocab_challenge.id}/submit",
            json={"submitted_transcript": "alpha"},
            headers=student_headers,
        )
        assert res_sub.status_code == 200

        # Padrão: top 10
        res_default = client.get("/api/dashboard/weak-words", headers=student_headers)
        assert res_default.status_code == 200
        assert res_default.get_json()["limit"] == 10
        assert res_default.get_json()["total"] == 10
        assert len(res_default.get_json()["weak_words"]) == 10

        # Personalizado: ?limit=3
        res_custom = client.get("/api/dashboard/weak-words?limit=3", headers=student_headers)
        assert res_custom.status_code == 200
        assert res_custom.get_json()["limit"] == 3
        assert len(res_custom.get_json()["weak_words"]) == 3

        # Limite inválido volta ao padrão 10
        res_bad = client.get("/api/dashboard/weak-words?limit=invalid", headers=student_headers)
        assert res_bad.status_code == 200
        assert res_bad.get_json()["limit"] == 10

    def test_extra_words_without_expected_are_not_recorded_as_weak_words(
        self, client, student_headers, weak_words_challenge
    ):
        res_sub = client.post(
            f"/api/challenges/{weak_words_challenge.id}/submit",
            json={"submitted_transcript": "Walk through the big wooden door though it is dark"},
            headers=student_headers,
        )
        assert res_sub.status_code == 200

        response = client.get("/api/dashboard/weak-words", headers=student_headers)
        assert response.status_code == 200
        assert response.get_json()["weak_words"] == []

    def test_deleting_attempt_cascades_word_errors(
        self, client, student_headers, sample_user, weak_words_challenge
    ):
        res_sub = client.post(
            f"/api/challenges/{weak_words_challenge.id}/submit",
            json={"submitted_transcript": "Walk thru the door it is dark"},
            headers=student_headers,
        )
        assert res_sub.status_code == 200
        attempt_id = res_sub.get_json()["attempt"]["id"]

        assert AttemptWordError.query.filter_by(attempt_id=attempt_id).count() == 2

        attempt = db.session.get(UserAttempt, attempt_id)
        db.session.delete(attempt)
        db.session.commit()

        assert AttemptWordError.query.filter_by(attempt_id=attempt_id).count() == 0
