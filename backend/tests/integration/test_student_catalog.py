"""
Testes de integração — Catálogo Interativo de Desafios do Estudante (US-105 / SCRUM-226 / SCRUM-228).

Valida:
- Cenário 1: Listagem paginada com status individual (best_accuracy, is_completed >= 80%, user_attempts_count)
- Política Anti-Cheat estrita: nenhum item expõe transcript_official
- Isolamento de progresso por estudante e exclusão de tentativas arquivadas
- Cenário 3: Desafios com is_active=False nunca aparecem no catálogo
- Cenário 4: Bloqueio de acesso anônimo com HTTP 401 Unauthorized
- Paginação (page, per_page, pages, has_prev, has_next, total)
"""
from datetime import datetime, timezone
import pytest

from app.extensions import db
from app.models.challenge import Challenge
from app.models.user import User
from app.models.user_attempt import UserAttempt
from app.services.token_service import TokenService


@pytest.fixture
def student_headers(sample_user):
    token = TokenService.generate_access_token(sample_user.id, sample_user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def second_student(app):
    user = User(username="mariasilva", email="maria@example.com", role="student")
    user.set_password("SenhaSegura123")
    db.session.add(user)
    db.session.commit()
    return user


def _create_challenge(title, is_active=True, accent="American", criteria=None):
    challenge = Challenge(
        title=title,
        video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        youtube_video_id="dQw4w9WgXcQ",
        start_time_seconds=10,
        end_time_seconds=22,
        difficulty_criteria=criteria if criteria is not None else [],
        accent=accent,
        transcript_official="Never disclose this secret transcript to the catalog",
        is_active=is_active,
    )
    db.session.add(challenge)
    db.session.commit()
    return challenge


class TestStudentCatalogActiveEndpoint:
    def test_catalog_returns_individual_status_and_enforces_anti_cheat(
        self, client, sample_user, second_student, student_headers
    ):
        c1 = _create_challenge("Challenge One", criteria=["strong_accent"])
        c2 = _create_challenge("Challenge Two", criteria=["fast_speech", "slang_idioms"])
        c3 = _create_challenge("Challenge Three In Progress")

        # sample_user completou c1 (95%), tentou c3 abaixo de 80% (62.5%), nunca tentou c2
        db.session.add_all([
            UserAttempt(
                user_id=sample_user.id,
                challenge_id=c1.id,
                submitted_transcript="attempt 1",
                accuracy_percentage=70.0,
            ),
            UserAttempt(
                user_id=sample_user.id,
                challenge_id=c1.id,
                submitted_transcript="attempt 2",
                accuracy_percentage=95.0,
            ),
            UserAttempt(
                user_id=sample_user.id,
                challenge_id=c3.id,
                submitted_transcript="attempt 3",
                accuracy_percentage=62.5,
            ),
            # Tentativa arquivada em c2 não deve contar no progresso ativo
            UserAttempt(
                user_id=sample_user.id,
                challenge_id=c2.id,
                submitted_transcript="archived attempt",
                accuracy_percentage=100.0,
                archived_at=datetime.now(timezone.utc),
            ),
            # Tentativa de outro aluno em c2 não deve vazar para sample_user
            UserAttempt(
                user_id=second_student.id,
                challenge_id=c2.id,
                submitted_transcript="other user attempt",
                accuracy_percentage=98.0,
            ),
        ])
        db.session.commit()

        resp = client.get("/api/challenges/active", headers=student_headers)
        assert resp.status_code == 200
        data = resp.get_json()

        assert data["total"] == 3
        assert data["page"] == 1
        assert data["per_page"] == 12
        assert data["pages"] == 1
        assert data["has_prev"] is False
        assert data["has_next"] is False

        by_id = {item["id"]: item for item in data["challenges"]}
        assert set(by_id.keys()) == {c1.id, c2.id, c3.id}

        # Política Anti-Cheat: nenhum item expõe transcript_official
        for item in data["challenges"]:
            assert "transcript_official" not in item
            assert "difficulty_level" in item
            assert "difficulty_label" in item
            assert "difficulty_criteria" in item

        # c1: concluído com 95% e 2 tentativas
        assert by_id[c1.id]["is_completed"] is True
        assert by_id[c1.id]["best_accuracy"] == 95.0
        assert by_id[c1.id]["user_attempts_count"] == 2

        # c2: nunca tentado (arquivada e outro usuário ignorados)
        assert by_id[c2.id]["is_completed"] is False
        assert by_id[c2.id]["best_accuracy"] is None
        assert by_id[c2.id]["user_attempts_count"] == 0

        # c3: em progresso (< 80%)
        assert by_id[c3.id]["is_completed"] is False
        assert by_id[c3.id]["best_accuracy"] == 62.5
        assert by_id[c3.id]["user_attempts_count"] == 1

    def test_inactive_challenges_are_never_returned(self, client, student_headers):
        active = _create_challenge("Active Challenge", is_active=True)
        inactive = _create_challenge("Inactive Challenge", is_active=False)

        resp = client.get("/api/challenges/active", headers=student_headers)
        assert resp.status_code == 200
        data = resp.get_json()

        returned_ids = [item["id"] for item in data["challenges"]]
        assert active.id in returned_ids
        assert inactive.id not in returned_ids
        assert data["total"] == 1

    def test_anonymous_request_is_blocked_with_401(self, client):
        _create_challenge("Protected Challenge", is_active=True)

        resp = client.get("/api/challenges/active")
        assert resp.status_code == 401

    def test_catalog_pagination_respects_page_and_per_page(self, client, student_headers):
        for idx in range(1, 6):
            _create_challenge(f"Paginated Challenge {idx}", is_active=True)

        resp_p1 = client.get("/api/challenges/active?page=1&per_page=2", headers=student_headers)
        assert resp_p1.status_code == 200
        d1 = resp_p1.get_json()
        assert d1["total"] == 5
        assert d1["page"] == 1
        assert d1["per_page"] == 2
        assert d1["pages"] == 3
        assert d1["has_prev"] is False
        assert d1["has_next"] is True
        assert len(d1["challenges"]) == 2

        resp_p3 = client.get("/api/challenges/active?page=3&per_page=2", headers=student_headers)
        assert resp_p3.status_code == 200
        d3 = resp_p3.get_json()
        assert d3["page"] == 3
        assert d3["has_prev"] is True
        assert d3["has_next"] is False
        assert len(d3["challenges"]) == 1


class TestStudentCatalogFiltersScrum106:
    def test_combined_filter_by_level_and_accent(self, client, student_headers):
        # Nível 1 (0 pts), Nível 2 (2 pts: strong_accent), Nível 3 (5 pts: strong_accent + fast_speech)
        _create_challenge("US Level 1", accent="American", criteria=[])
        c_uk_l2 = _create_challenge("UK Level 2", accent="British", criteria=["strong_accent"])
        _create_challenge("US Level 2", accent="American", criteria=["strong_accent"])
        _create_challenge("UK Level 3", accent="British", criteria=["strong_accent", "fast_speech"])

        resp = client.get(
            "/api/challenges/active?level=2&accent=British",
            headers=student_headers,
        )
        assert resp.status_code == 200
        data = resp.get_json()
        assert data["total"] == 1
        assert len(data["challenges"]) == 1
        assert data["challenges"][0]["id"] == c_uk_l2.id
        assert data["challenges"][0]["difficulty_level"] == 2
        assert data["challenges"][0]["accent"] == "British"

        # Filtro accent case-insensitive
        resp_ci = client.get(
            "/api/challenges/active?level=2&accent=british",
            headers=student_headers,
        )
        assert resp_ci.status_code == 200
        assert resp_ci.get_json()["total"] == 1

    def test_filter_by_individual_status_pending_and_completed(
        self, client, sample_user, second_student, student_headers
    ):
        c1 = _create_challenge("Completed Challenge")
        c2 = _create_challenge("Pending Never Tried")
        c3 = _create_challenge("Pending Low Accuracy")

        db.session.add_all([
            UserAttempt(
                user_id=sample_user.id,
                challenge_id=c1.id,
                submitted_transcript="great",
                accuracy_percentage=90.0,
            ),
            UserAttempt(
                user_id=sample_user.id,
                challenge_id=c3.id,
                submitted_transcript="partial",
                accuracy_percentage=65.0,
            ),
            # Outro usuário completou c2: não pode torná-lo completed para sample_user
            UserAttempt(
                user_id=second_student.id,
                challenge_id=c2.id,
                submitted_transcript="other user",
                accuracy_percentage=100.0,
            ),
        ])
        db.session.commit()

        resp_pending = client.get(
            "/api/challenges/active?status=pending",
            headers=student_headers,
        )
        assert resp_pending.status_code == 200
        pending_ids = [item["id"] for item in resp_pending.get_json()["challenges"]]
        assert set(pending_ids) == {c2.id, c3.id}
        assert c1.id not in pending_ids

        resp_completed = client.get(
            "/api/challenges/active?status=completed",
            headers=student_headers,
        )
        assert resp_completed.status_code == 200
        completed_ids = [item["id"] for item in resp_completed.get_json()["challenges"]]
        assert completed_ids == [c1.id]

    def test_rejects_invalid_level_difficulty_and_status_with_400(self, client, student_headers):
        for bad_level in ("99", "0", "-1", "abc"):
            resp = client.get(
                f"/api/challenges/active?level={bad_level}",
                headers=student_headers,
            )
            assert resp.status_code == 400
            err_msg = resp.get_json()["error"]
            assert "1" in err_msg and "5" in err_msg

        resp_bad_status = client.get(
            "/api/challenges/active?status=invalid",
            headers=student_headers,
        )
        assert resp_bad_status.status_code == 400

        resp_bad_diff = client.get(
            "/api/challenges/active?difficulty=extreme",
            headers=student_headers,
        )
        assert resp_bad_diff.status_code == 400

    def test_search_and_legacy_difficulty_filter_with_pagination(self, client, student_headers):
        c1 = _create_challenge("London Travel Dialogue", accent="British", criteria=[])
        _create_challenge("Airport Security Check", accent="American", criteria=[])
        _create_challenge("Advanced Physics Lecture", accent="British", criteria=[
            "strong_accent", "fast_speech", "slang_idioms", "background_noise"
        ])

        resp_search = client.get(
            "/api/challenges/active?search=travel",
            headers=student_headers,
        )
        assert resp_search.status_code == 200
        data = resp_search.get_json()
        assert data["total"] == 1
        assert data["challenges"][0]["id"] == c1.id

        resp_diff = client.get(
            "/api/challenges/active?difficulty=easy&page=1&per_page=1",
            headers=student_headers,
        )
        assert resp_diff.status_code == 200
        d_diff = resp_diff.get_json()
        assert d_diff["total"] == 2
        assert d_diff["pages"] == 2
        assert d_diff["has_next"] is True
        assert len(d_diff["challenges"]) == 1
