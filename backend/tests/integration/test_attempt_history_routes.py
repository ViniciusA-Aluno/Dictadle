"""
Testes de integração para o endpoint paginado GET /api/attempts/me
(SCRUM-100 / SCRUM-206 / SCRUM-208).

Cobre os Critérios de Aceite em Gherkin da US-100:
- Cenário 1: Listagem paginada do histórico do estudante (15 tentativas -> page=1&per_page=10
  retorna 10 itens ordenados por data decrescente, total: 15, pages: 2 e has_next: true).
- Cenário 2: Isolamento estrito de dados entre usuário A e usuário B.
- Filtro opcional por dificuldade (?difficulty=easy|medium|hard) e rejeição de valores inválidos (400).
- Proteção JWT obrigatória (401 Unauthorized sem token).
"""
from datetime import datetime, timedelta, timezone
import pytest
from app.extensions import db
from app.models import User, Challenge, UserAttempt
from app.services.token_service import TokenService


@pytest.fixture
def student_a_headers(sample_user):
    token = TokenService.generate_access_token(sample_user.id, sample_user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def student_b(app):
    user = User(username="estudanteb", email="estudanteb@example.com", role="student")
    user.set_password("SenhaSegura123")
    db.session.add(user)
    db.session.commit()
    return user


@pytest.fixture
def student_b_headers(student_b):
    token = TokenService.generate_access_token(student_b.id, student_b.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def sample_challenges(app):
    easy = Challenge(
        title="Easy Greeting Clip",
        video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        youtube_video_id="dQw4w9WgXcQ",
        start_time_seconds=0,
        end_time_seconds=10,
        difficulty="easy",
        accent="American",
        transcript_official="Hello how are you doing today",
        is_active=True,
    )
    hard = Challenge(
        title="Hard Technical Podcast",
        video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        youtube_video_id="dQw4w9WgXcQ",
        start_time_seconds=10,
        end_time_seconds=25,
        difficulty="hard",
        accent="British",
        transcript_official="Asynchronous distributed consensus guarantees fault tolerance",
        is_active=True,
    )
    db.session.add_all([easy, hard])
    db.session.commit()
    return {"easy": easy, "hard": hard}


class TestChallengeHistoryEndpointSCRUM100:
    def test_scenario_1_paginated_history_returns_10_items_desc_with_metadata(
        self, client, sample_user, student_a_headers, sample_challenges
    ):
        base_time = datetime(2026, 7, 1, 9, 0, 0, tzinfo=timezone.utc)
        for idx in range(15):
            challenge = sample_challenges["easy"] if idx % 2 == 0 else sample_challenges["hard"]
            db.session.add(
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=challenge.id,
                    submitted_transcript=f"transcript {idx}",
                    accuracy_percentage=round(60.0 + idx * 2.5, 1),
                    words_total=10,
                    words_correct=6 + (idx % 4),
                    created_at=base_time + timedelta(hours=idx),
                )
            )
        db.session.commit()

        res_p1 = client.get(
            "/api/attempts/me?page=1&per_page=10",
            headers=student_a_headers,
        )
        assert res_p1.status_code == 200
        data_p1 = res_p1.get_json()
        assert data_p1["total"] == 15
        assert data_p1["pages"] == 2
        assert data_p1["page"] == 1
        assert data_p1["per_page"] == 10
        assert data_p1["has_next"] is True
        assert data_p1["has_prev"] is False
        assert len(data_p1["attempts"]) == 10

        # Ordenação estritamente decrescente por data de criação
        timestamps = [item["created_at"] for item in data_p1["attempts"]]
        assert timestamps == sorted(timestamps, reverse=True)
        assert data_p1["attempts"][0]["submitted_transcript"] == "transcript 14"
        assert data_p1["attempts"][0]["challenge_title"] == "Easy Greeting Clip"
        assert data_p1["attempts"][0]["challenge_difficulty"] == "easy"

        res_p2 = client.get(
            "/api/attempts/me?page=2&per_page=10",
            headers=student_a_headers,
        )
        assert res_p2.status_code == 200
        data_p2 = res_p2.get_json()
        assert data_p2["total"] == 15
        assert data_p2["pages"] == 2
        assert data_p2["page"] == 2
        assert data_p2["has_next"] is False
        assert data_p2["has_prev"] is True
        assert len(data_p2["attempts"]) == 5
        assert data_p2["attempts"][-1]["submitted_transcript"] == "transcript 0"

    def test_scenario_2_strict_user_isolation_between_users_a_and_b(
        self,
        client,
        sample_user,
        student_a_headers,
        student_b,
        student_b_headers,
        sample_challenges,
    ):
        now = datetime.now(timezone.utc)
        db.session.add_all(
            [
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=sample_challenges["easy"].id,
                    submitted_transcript="user A attempt 1",
                    accuracy_percentage=95.0,
                    created_at=now,
                ),
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=sample_challenges["hard"].id,
                    submitted_transcript="user A attempt 2",
                    accuracy_percentage=72.0,
                    created_at=now + timedelta(minutes=1),
                ),
                UserAttempt(
                    user_id=student_b.id,
                    challenge_id=sample_challenges["hard"].id,
                    submitted_transcript="user B private attempt",
                    accuracy_percentage=45.0,
                    created_at=now + timedelta(minutes=2),
                ),
            ]
        )
        db.session.commit()

        res_a = client.get("/api/attempts/me", headers=student_a_headers)
        assert res_a.status_code == 200
        data_a = res_a.get_json()
        assert data_a["total"] == 2
        assert all(item["user_id"] == sample_user.id for item in data_a["attempts"])
        assert all("user B" not in item["submitted_transcript"] for item in data_a["attempts"])

        res_b = client.get("/api/attempts/me", headers=student_b_headers)
        assert res_b.status_code == 200
        data_b = res_b.get_json()
        assert data_b["total"] == 1
        assert data_b["attempts"][0]["user_id"] == student_b.id
        assert data_b["attempts"][0]["submitted_transcript"] == "user B private attempt"

    def test_difficulty_filter_valid_and_invalid(
        self, client, sample_user, student_a_headers, sample_challenges
    ):
        db.session.add_all(
            [
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=sample_challenges["easy"].id,
                    submitted_transcript="easy one",
                    accuracy_percentage=92.0,
                ),
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=sample_challenges["hard"].id,
                    submitted_transcript="hard one",
                    accuracy_percentage=55.0,
                ),
            ]
        )
        db.session.commit()

        res_hard = client.get(
            "/api/attempts/me?difficulty=HARD",
            headers=student_a_headers,
        )
        assert res_hard.status_code == 200
        data_hard = res_hard.get_json()
        assert data_hard["difficulty"] == "hard"
        assert data_hard["total"] == 1
        assert len(data_hard["attempts"]) == 1
        assert data_hard["attempts"][0]["challenge_difficulty"] == "hard"

        res_invalid = client.get(
            "/api/attempts/me?difficulty=impossible",
            headers=student_a_headers,
        )
        assert res_invalid.status_code == 400
        assert "error" in res_invalid.get_json()

    def test_unauthenticated_request_returns_401(self, client):
        res = client.get("/api/attempts/me?page=1&per_page=10")
        assert res.status_code == 401
