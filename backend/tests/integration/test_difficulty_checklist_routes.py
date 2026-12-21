"""
Testes de integração para o sistema de níveis por checklist ponderado na API
(SCRUM-215 / SCRUM-223 / SCRUM-225).
Cobre os Cenários Gherkin 1, 2 e 3 + atualização (PUT) + política Anti-Cheat no playback.
"""
import pytest
from app.extensions import db
from app.models.challenge import Challenge
from app.models.user import User
from app.services.token_service import TokenService


@pytest.fixture
def admin_headers(app):
    admin = User(
        username="admin_checklist",
        email="admin_checklist@dictadle.com",
        role="admin",
        is_active=True,
    )
    admin.set_password("AdminForte123!")
    db.session.add(admin)
    db.session.commit()
    token = TokenService.generate_access_token(admin.id, admin.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def student_headers(sample_user):
    token = TokenService.generate_access_token(sample_user.id, sample_user.role)
    return {"Authorization": f"Bearer {token}"}


class TestDifficultyChecklistRoutesScrum215:
    def test_scenario_1_create_challenge_with_weighted_checklist(self, client, admin_headers):
        """
        Cenário 1 (Gherkin):
        POST /api/challenges com ["strong_accent", "fast_speech", "low_audibility"]
        -> score=8, level=3 (Intermediário), difficulty="medium", HTTP 201.
        """
        res = client.post(
            "/api/challenges",
            json={
                "title": "British Fast Speech Clip",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "start_time_seconds": 10,
                "end_time_seconds": 22,
                "difficulty_criteria": ["strong_accent", "fast_speech", "low_audibility"],
                "accent": "British",
                "transcript_official": "Stay calm and carry on",
            },
            headers=admin_headers,
        )
        assert res.status_code == 201
        challenge = res.get_json()["challenge"]
        assert challenge["difficulty_score"] == 8
        assert challenge["difficulty_level"] == 3
        assert challenge["difficulty_label"] == "Intermediário"
        assert challenge["difficulty"] == "medium"
        assert challenge["difficulty_criteria"] == [
            "fast_speech",
            "strong_accent",
            "low_audibility",
        ]

        saved = Challenge.query.get(challenge["id"])
        assert saved is not None
        assert saved.difficulty_score == 8
        assert saved.difficulty_level == 3
        assert saved.difficulty == "medium"

    def test_scenario_2_empty_checklist_assigns_level_1_iniciante(self, client, admin_headers):
        """
        Cenário 2 (Gherkin):
        POST /api/challenges com difficulty_criteria=[] -> score=0, level=1, difficulty="easy".
        """
        res = client.post(
            "/api/challenges",
            json={
                "title": "Clear Slow Speech",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "start_time_seconds": 0,
                "end_time_seconds": 12,
                "difficulty_criteria": [],
                "accent": "American",
                "transcript_official": "Hello everyone welcome",
            },
            headers=admin_headers,
        )
        assert res.status_code == 201
        challenge = res.get_json()["challenge"]
        assert challenge["difficulty_score"] == 0
        assert challenge["difficulty_level"] == 1
        assert challenge["difficulty_label"] == "Iniciante"
        assert challenge["difficulty"] == "easy"
        assert challenge["difficulty_criteria"] == []

    def test_scenario_3_rejects_invalid_criterion_without_persisting(self, client, admin_headers):
        """
        Cenário 3 (Gherkin):
        POST /api/challenges com ["criterio_inexistente"] -> HTTP 400 sem gravar no banco.
        """
        res = client.post(
            "/api/challenges",
            json={
                "title": "Invalid Criterion Clip",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "start_time_seconds": 0,
                "end_time_seconds": 12,
                "difficulty_criteria": ["criterio_inexistente"],
                "accent": "American",
                "transcript_official": "Test transcript",
            },
            headers=admin_headers,
        )
        assert res.status_code == 400
        assert "criterio_inexistente" in res.get_json()["error"]
        assert Challenge.query.count() == 0

    def test_update_challenge_recalculates_level_and_playback_stays_anti_cheat(
        self, client, admin_headers, student_headers
    ):
        create_res = client.post(
            "/api/challenges",
            json={
                "title": "Updatable Clip",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "start_time_seconds": 0,
                "end_time_seconds": 12,
                "difficulty_criteria": [],
                "accent": "American",
                "transcript_official": "Good morning",
            },
            headers=admin_headers,
        )
        assert create_res.status_code == 201
        cid = create_res.get_json()["challenge"]["id"]

        # Atualiza para Nível 5 (Fluente) marcando todos os 6 critérios (14 pts)
        put_res = client.put(
            f"/api/challenges/{cid}",
            json={
                "difficulty_criteria": [
                    "fast_speech",
                    "strong_accent",
                    "low_audibility",
                    "slang_connected",
                    "advanced_vocab",
                    "multiple_speakers",
                ]
            },
            headers=admin_headers,
        )
        assert put_res.status_code == 200
        updated = put_res.get_json()["challenge"]
        assert updated["difficulty_score"] == 14
        assert updated["difficulty_level"] == 5
        assert updated["difficulty_label"] == "Fluente"
        assert updated["difficulty"] == "hard"

        # Verifica playback do estudante (Anti-Cheat mantido)
        pb_res = client.get(f"/api/challenges/{cid}/playback", headers=student_headers)
        assert pb_res.status_code == 200
        pb = pb_res.get_json()
        assert pb["difficulty_level"] == 5
        assert pb["difficulty_score"] == 14
        assert pb["difficulty_label"] == "Fluente"
        assert len(pb["difficulty_criteria"]) == 6
        assert "transcript_official" not in pb
