"""
Testes unitários do serviço AttemptHistoryService (SCRUM-100 / SCRUM-206 / SCRUM-208).
Valida normalização de dificuldade, paginação, ordenação decrescente,
isolamento por user_id e exclusão de tentativas arquivadas.
"""
from datetime import datetime, timedelta, timezone
import pytest
from app.extensions import db
from app.models import User, Challenge, UserAttempt
from app.services.attempt_history_service import AttemptHistoryService


def _create_challenge(title: str, difficulty: str = "medium", accent: str = "American") -> Challenge:
    challenge = Challenge(
        title=title,
        video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        youtube_video_id="dQw4w9WgXcQ",
        start_time_seconds=0,
        end_time_seconds=12,
        difficulty=difficulty,
        accent=accent,
        transcript_official="Practice listening every single day",
        is_active=True,
    )
    db.session.add(challenge)
    db.session.commit()
    return challenge


class TestNormalizeDifficultyFilter:
    @pytest.mark.parametrize("raw_value", [None, "", "   ", "all", "ALL"])
    def test_empty_or_all_returns_none_without_error(self, raw_value):
        normalized, error = AttemptHistoryService.normalize_difficulty_filter(raw_value)
        assert normalized is None
        assert error is None

    @pytest.mark.parametrize(
        "raw_value,expected",
        [
            ("easy", "easy"),
            ("EASY", "easy"),
            (" Medium ", "medium"),
            ("HaRd", "hard"),
        ],
    )
    def test_valid_difficulties_are_normalized_lowercase(self, raw_value, expected):
        normalized, error = AttemptHistoryService.normalize_difficulty_filter(raw_value)
        assert normalized == expected
        assert error is None

    @pytest.mark.parametrize("invalid_value", ["extreme", "beginner", "123", "facil"])
    def test_invalid_difficulty_returns_error(self, invalid_value):
        normalized, error = AttemptHistoryService.normalize_difficulty_filter(invalid_value)
        assert normalized is None
        assert error is not None


class TestAttemptHistoryServicePaginationAndIsolation:
    def test_paginated_history_orders_desc_and_computes_metadata(self, app, sample_user):
        challenge = _create_challenge("Daily Dictation", difficulty="medium", accent="British")
        base_time = datetime(2026, 6, 1, 10, 0, 0, tzinfo=timezone.utc)

        for idx in range(15):
            attempt = UserAttempt(
                user_id=sample_user.id,
                challenge_id=challenge.id,
                submitted_transcript=f"attempt {idx}",
                accuracy_percentage=float(50 + idx),
                words_total=10,
                words_correct=5 + (idx % 5),
                created_at=base_time + timedelta(minutes=idx),
            )
            db.session.add(attempt)
        db.session.commit()

        page1 = AttemptHistoryService.get_personal_summary(
            user_id=sample_user.id,
            page=1,
            per_page=10,
        )
        assert page1["total"] == 15
        assert page1["pages"] == 2
        assert page1["page"] == 1
        assert page1["per_page"] == 10
        assert page1["has_next"] is True
        assert page1["has_prev"] is False
        assert len(page1["attempts"]) == 10
        assert page1["attempts"][0]["submitted_transcript"] == "attempt 14"
        assert page1["attempts"][-1]["submitted_transcript"] == "attempt 5"
        assert page1["attempts"][0]["challenge_title"] == "Daily Dictation"
        assert page1["attempts"][0]["challenge_difficulty"] == "medium"
        assert page1["attempts"][0]["challenge_accent"] == "British"

        page2 = AttemptHistoryService.get_personal_summary(
            user_id=sample_user.id,
            page=2,
            per_page=10,
        )
        assert page2["total"] == 15
        assert page2["pages"] == 2
        assert page2["page"] == 2
        assert page2["has_next"] is False
        assert page2["has_prev"] is True
        assert len(page2["attempts"]) == 5
        assert page2["attempts"][0]["submitted_transcript"] == "attempt 4"
        assert page2["attempts"][-1]["submitted_transcript"] == "attempt 0"

    def test_difficulty_filter_and_archived_exclusion(self, app, sample_user):
        easy_ch = _create_challenge("Easy Clip", difficulty="easy")
        hard_ch = _create_challenge("Hard Clip", difficulty="hard")

        now = datetime.now(timezone.utc)
        db.session.add_all(
            [
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=easy_ch.id,
                    submitted_transcript="easy active",
                    accuracy_percentage=90.0,
                    words_total=5,
                    words_correct=5,
                    created_at=now,
                ),
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=hard_ch.id,
                    submitted_transcript="hard active",
                    accuracy_percentage=65.0,
                    words_total=5,
                    words_correct=3,
                    created_at=now + timedelta(minutes=1),
                ),
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=hard_ch.id,
                    submitted_transcript="hard archived",
                    accuracy_percentage=40.0,
                    words_total=5,
                    words_correct=2,
                    created_at=now + timedelta(minutes=2),
                    archived_at=now + timedelta(minutes=3),
                ),
            ]
        )
        db.session.commit()

        hard_only = AttemptHistoryService.get_personal_summary(
            user_id=sample_user.id,
            page=1,
            per_page=10,
            difficulty="hard",
        )
        assert hard_only["difficulty"] == "hard"
        assert hard_only["total"] == 1
        assert hard_only["pages"] == 1
        assert hard_only["has_next"] is False
        assert len(hard_only["attempts"]) == 1
        assert hard_only["attempts"][0]["submitted_transcript"] == "hard active"
        assert hard_only["attempts"][0]["challenge_difficulty"] == "hard"

    def test_strict_user_isolation_and_pagination_fallback(self, app, sample_user):
        other_user = User(username="outroaluno", email="outro@example.com", role="student")
        other_user.set_password("SenhaSegura123")
        db.session.add(other_user)
        db.session.commit()

        challenge = _create_challenge("Shared Challenge", difficulty="easy")
        db.session.add_all(
            [
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=challenge.id,
                    submitted_transcript="mine",
                    accuracy_percentage=88.0,
                ),
                UserAttempt(
                    user_id=other_user.id,
                    challenge_id=challenge.id,
                    submitted_transcript="not mine",
                    accuracy_percentage=33.0,
                ),
            ]
        )
        db.session.commit()

        res = AttemptHistoryService.get_personal_summary(
            user_id=sample_user.id,
            page=-3,
            per_page="invalid",
        )
        assert res["page"] == 1
        assert res["per_page"] == 10
        assert res["total"] == 1
        assert len(res["attempts"]) == 1
        assert res["attempts"][0]["user_id"] == sample_user.id
        assert res["attempts"][0]["submitted_transcript"] == "mine"
        assert res["attempts"][0]["created_at"].endswith("+00:00")
