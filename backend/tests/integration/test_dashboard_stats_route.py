"""
Testes de integração para o endpoint GET /api/dashboard/stats
(SCRUM-98 / SCRUM-200 / SCRUM-201 / SCRUM-202).
Cobre todos os 3 cenários Gherkin da User Story + isolamento multi-usuário.
"""
from datetime import datetime, timedelta, timezone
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
def other_student(app):
    user = User(
        username="outro_aluno",
        email="outro_aluno@dictadle.com",
        role="student",
        is_active=True,
    )
    user.set_password("SenhaForte123!")
    db.session.add(user)
    db.session.commit()
    return user


class TestDashboardStatsRoute:
    def test_scrum98_scenario_1_consolidated_stats_with_history(
        self, app, client, student_headers, sample_user
    ):
        """
        Cenário 1 (Gherkin):
        Dado que o estudante autenticado possui 3 tentativas gravadas com acurácias 100%, 80% e 60%
        Quando consulta GET /api/dashboard/stats
        Então o servidor retorna HTTP 200 OK
        E informa total_attempts=3, average_accuracy=80.0, by_difficulty e by_accent corretos.
        """
        c_easy = Challenge(
            title="Easy US",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            youtube_video_id="dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=10,
            difficulty="easy",
            accent="American",
            transcript_official="stay calm now",
        )
        c_med = Challenge(
            title="Medium UK",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            youtube_video_id="dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=12,
            difficulty="medium",
            accent="British",
            transcript_official="mind the gap please today",
        )
        db.session.add_all([c_easy, c_med])
        db.session.commit()

        now = datetime.now(timezone.utc)
        db.session.add_all(
            [
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=c_easy.id,
                    submitted_transcript="stay calm now",
                    accuracy_percentage=100.0,
                    words_total=3,
                    words_correct=3,
                    edit_distance=0,
                    time_spent_seconds=30,
                    replays_used=1,
                    created_at=now - timedelta(days=1),
                ),
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=c_med.id,
                    submitted_transcript="mind the gap please",
                    accuracy_percentage=80.0,
                    words_total=5,
                    words_correct=4,
                    edit_distance=1,
                    time_spent_seconds=45,
                    replays_used=2,
                    created_at=now - timedelta(hours=2),
                ),
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=c_med.id,
                    submitted_transcript="mind the gap",
                    accuracy_percentage=60.0,
                    words_total=5,
                    words_correct=3,
                    edit_distance=2,
                    time_spent_seconds=60,
                    replays_used=3,
                    created_at=now,
                ),
            ]
        )
        db.session.commit()

        res = client.get("/api/dashboard/stats", headers=student_headers)
        assert res.status_code == 200
        data = res.get_json()

        assert data["total_attempts"] == 3
        assert data["unique_challenges_completed"] == 2
        assert data["average_accuracy"] == 80.0
        assert data["best_accuracy"] == 100.0
        assert data["total_words_correct"] == 10
        assert data["total_words_attempted"] == 13
        assert data["total_words_incorrect"] == 3
        assert data["average_time_seconds"] == 45.0
        assert data["total_replays_used"] == 6
        assert data["current_streak_days"] == 2

        assert data["by_difficulty"] == [
            {
                "difficulty": "easy",
                "attempts_count": 1,
                "average_accuracy": 100.0,
                "average_time_seconds": 30.0,
            },
            {
                "difficulty": "medium",
                "attempts_count": 2,
                "average_accuracy": 70.0,
                "average_time_seconds": 52.5,
            },
        ]
        assert data["by_accent"] == [
            {
                "accent": "American",
                "attempts_count": 1,
                "average_accuracy": 100.0,
                "average_time_seconds": 30.0,
            },
            {
                "accent": "British",
                "attempts_count": 2,
                "average_accuracy": 70.0,
                "average_time_seconds": 52.5,
            },
        ]
        assert len(data["recent_trend"]) == 3
        assert data["recent_trend"][0]["accuracy_percentage"] == 100.0
        assert data["recent_trend"][-1]["accuracy_percentage"] == 60.0

    def test_scrum98_scenario_2_new_student_without_attempts(self, client, student_headers):
        """
        Cenário 2 (Gherkin):
        Dado que o estudante autenticado ainda não realizou nenhum desafio
        Quando consulta GET /api/dashboard/stats
        Então retorna HTTP 200 OK com zeros limpos e listas vazias.
        """
        res = client.get("/api/dashboard/stats", headers=student_headers)
        assert res.status_code == 200
        data = res.get_json()

        assert data["total_attempts"] == 0
        assert data["unique_challenges_completed"] == 0
        assert data["average_accuracy"] == 0.0
        assert data["best_accuracy"] == 0.0
        assert data["total_words_correct"] == 0
        assert data["total_words_attempted"] == 0
        assert data["total_words_incorrect"] == 0
        assert data["average_time_seconds"] == 0.0
        assert data["total_replays_used"] == 0
        assert data["current_streak_days"] == 0
        assert data["by_difficulty"] == []
        assert data["by_accent"] == []
        assert data["recent_trend"] == []

    def test_scrum98_scenario_3_unauthenticated_request_returns_401(self, client):
        """
        Cenário 3 (Gherkin):
        Dado que um cliente anônimo requisita GET /api/dashboard/stats
        Então retorna HTTP 401 Unauthorized.
        """
        res = client.get("/api/dashboard/stats")
        assert res.status_code == 401

        res_invalid = client.get(
            "/api/dashboard/stats",
            headers={"Authorization": "Bearer token-invalido-xyz"},
        )
        assert res_invalid.status_code == 401

    def test_scrum98_strict_user_isolation(
        self, app, client, student_headers, sample_user, other_student
    ):
        """
        Garante que tentativas de outro estudante jamais vazam nas estatísticas
        do usuário autenticado.
        """
        challenge = Challenge(
            title="Isolation Clip",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            youtube_video_id="dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=10,
            difficulty="hard",
            accent="British",
            transcript_official="keep going strong",
        )
        db.session.add(challenge)
        db.session.commit()

        db.session.add(
            UserAttempt(
                user_id=other_student.id,
                challenge_id=challenge.id,
                submitted_transcript="keep going strong",
                accuracy_percentage=100.0,
                words_total=3,
                words_correct=3,
                edit_distance=0,
                time_spent_seconds=15,
                replays_used=0,
            )
        )
        db.session.commit()

        res = client.get("/api/dashboard/stats", headers=student_headers)
        assert res.status_code == 200
        data = res.get_json()
        assert data["total_attempts"] == 0
        assert data["average_accuracy"] == 0.0
        assert data["by_difficulty"] == []

    def test_scrum99_stats_respects_soft_deleted_history(
        self, app, client, student_headers, sample_user
    ):
        """
        Garante consistência entre GET /api/dashboard/stats e DELETE /api/attempts/me:
        tentativas arquivadas (archived_at != NULL) não entram nos KPIs nem gráficos pessoais.
        """
        challenge = Challenge(
            title="Clear History Sync Clip",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            youtube_video_id="dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=10,
            difficulty="medium",
            accent="British",
            transcript_official="practice every day",
        )
        db.session.add(challenge)
        db.session.commit()

        db.session.add(
            UserAttempt(
                user_id=sample_user.id,
                challenge_id=challenge.id,
                submitted_transcript="practice every day",
                accuracy_percentage=100.0,
                words_total=3,
                words_correct=3,
                edit_distance=0,
                time_spent_seconds=18,
                replays_used=1,
            )
        )
        db.session.commit()

        before = client.get("/api/dashboard/stats", headers=student_headers)
        assert before.status_code == 200
        assert before.get_json()["total_attempts"] == 1

        clear_res = client.delete("/api/attempts/me", headers=student_headers)
        assert clear_res.status_code == 200

        after = client.get("/api/dashboard/stats", headers=student_headers)
        assert after.status_code == 200
        after_data = after.get_json()
        assert after_data["total_attempts"] == 0
        assert after_data["average_accuracy"] == 0.0
        assert after_data["by_difficulty"] == []
        assert after_data["by_accent"] == []
        assert after_data["recent_trend"] == []
