"""
Testes unitários para AttemptWordError e WeakWordsService (SCRUM-119 / SCRUM-211).
Valida sanitização de limite, extração de palavras incorretas/omitidas do diff,
serialização do modelo e agregação ordenada por frequência e isolamento por usuário.
"""
from datetime import datetime, timezone, timedelta
import pytest
from app.extensions import db
from app.models import User, Challenge, UserAttempt, AttemptWordError
from app.services.weak_words_service import WeakWordsService


class TestWeakWordsSanitizeLimit:
    @pytest.mark.parametrize("raw_limit", [None, "", "   ", "abc", 0, -3, "-10"])
    def test_invalid_or_empty_limit_falls_back_to_default(self, raw_limit):
        assert WeakWordsService.sanitize_limit(raw_limit) == WeakWordsService.DEFAULT_LIMIT

    def test_valid_limit_is_preserved(self):
        assert WeakWordsService.sanitize_limit(5) == 5
        assert WeakWordsService.sanitize_limit("15") == 15

    def test_limit_above_maximum_is_clamped(self):
        assert WeakWordsService.sanitize_limit(999) == WeakWordsService.MAX_LIMIT
        assert WeakWordsService.sanitize_limit("100") == WeakWordsService.MAX_LIMIT


class TestWeakWordsExtraction:
    def test_empty_or_none_diff_returns_empty_list(self):
        assert WeakWordsService.extract_word_errors([]) == []
        assert WeakWordsService.extract_word_errors(None) == []

    def test_only_correct_words_returns_empty_list(self):
        diff = [
            {"word": "hello", "expected": "hello", "status": "correct"},
            {"word": "world", "expected": "world", "status": "correct"},
        ]
        assert WeakWordsService.extract_word_errors(diff) == []

    def test_extracts_incorrect_and_missing_and_ignores_extra_words(self):
        diff = [
            {"word": "walk", "expected": "walk", "status": "correct"},
            {"word": "  THRU ", "expected": " Through ", "status": "incorrect"},
            {"word": None, "expected": "though", "status": "missing"},
            {"word": "extra", "expected": None, "status": "incorrect"},
            {"word": "   ", "expected": "   ", "status": "incorrect"},
            {"word": "   ", "expected": "dark", "status": "incorrect"},
        ]
        extracted = WeakWordsService.extract_word_errors(diff)
        assert extracted == [
            {"expected_word": "through", "submitted_word": "thru", "error_type": "incorrect"},
            {"expected_word": "though", "submitted_word": None, "error_type": "missing"},
            {"expected_word": "dark", "submitted_word": None, "error_type": "incorrect"},
        ]

    def test_truncates_overlong_words_to_column_limit(self):
        long_expected = "a" * 200
        long_submitted = "b" * 200
        diff = [{"word": long_submitted, "expected": long_expected, "status": "incorrect"}]
        extracted = WeakWordsService.extract_word_errors(diff)
        assert len(extracted) == 1
        assert len(extracted[0]["expected_word"]) == WeakWordsService.MAX_WORD_LENGTH
        assert len(extracted[0]["submitted_word"]) == WeakWordsService.MAX_WORD_LENGTH


class TestWeakWordsPersistenceAndAggregation:
    def _create_challenge(self):
        challenge = Challenge(
            title="Unit Test Clip",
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

    def test_attempt_word_error_to_dict(self, app, sample_user):
        challenge = self._create_challenge()
        attempt = UserAttempt(
            user_id=sample_user.id,
            challenge_id=challenge.id,
            submitted_transcript="Walk thru",
            accuracy_percentage=50.0,
        )
        db.session.add(attempt)
        db.session.flush()

        record = AttemptWordError(
            attempt_id=attempt.id,
            user_id=sample_user.id,
            expected_word="through",
            submitted_word="thru",
            error_type="incorrect",
        )
        db.session.add(record)
        db.session.commit()

        serialized = record.to_dict()
        assert serialized["id"] == record.id
        assert serialized["attempt_id"] == attempt.id
        assert serialized["user_id"] == sample_user.id
        assert serialized["expected_word"] == "through"
        assert serialized["submitted_word"] == "thru"
        assert serialized["error_type"] == "incorrect"
        assert serialized["created_at"] is not None

    def test_record_attempt_word_errors_noop_when_perfect(self, app, sample_user):
        challenge = self._create_challenge()
        attempt = UserAttempt(
            user_id=sample_user.id,
            challenge_id=challenge.id,
            submitted_transcript="perfect",
            accuracy_percentage=100.0,
        )
        db.session.add(attempt)
        db.session.flush()

        created = WeakWordsService.record_attempt_word_errors(
            attempt,
            [{"word": "perfect", "expected": "perfect", "status": "correct"}],
        )
        db.session.commit()

        assert created == []
        assert AttemptWordError.query.count() == 0

    def test_get_weak_words_orders_by_frequency_and_isolates_users(self, app, sample_user):
        other_user = User(username="maria", email="maria@example.com", role="student")
        other_user.set_password("SenhaSegura123")
        db.session.add(other_user)
        db.session.commit()

        challenge = self._create_challenge()
        attempt_u1 = UserAttempt(
            user_id=sample_user.id,
            challenge_id=challenge.id,
            submitted_transcript="walk",
            accuracy_percentage=20.0,
        )
        attempt_u2 = UserAttempt(
            user_id=other_user.id,
            challenge_id=challenge.id,
            submitted_transcript="walk",
            accuracy_percentage=20.0,
        )
        db.session.add_all([attempt_u1, attempt_u2])
        db.session.flush()

        now = datetime.now(timezone.utc)
        records = [
            # sample_user: "through" x3 (2 incorrect, 1 missing), "though" x2 (2 missing)
            AttemptWordError(attempt_id=attempt_u1.id, user_id=sample_user.id, expected_word="through", submitted_word="thru", error_type="incorrect", created_at=now - timedelta(minutes=3)),
            AttemptWordError(attempt_id=attempt_u1.id, user_id=sample_user.id, expected_word="through", submitted_word="trough", error_type="incorrect", created_at=now - timedelta(minutes=2)),
            AttemptWordError(attempt_id=attempt_u1.id, user_id=sample_user.id, expected_word="through", submitted_word=None, error_type="missing", created_at=now - timedelta(minutes=1)),
            AttemptWordError(attempt_id=attempt_u1.id, user_id=sample_user.id, expected_word="though", submitted_word=None, error_type="missing", created_at=now - timedelta(minutes=2)),
            AttemptWordError(attempt_id=attempt_u1.id, user_id=sample_user.id, expected_word="though", submitted_word=None, error_type="missing", created_at=now - timedelta(minutes=1)),
            # other_user: "thought" x5 (must NOT appear for sample_user)
            *[
                AttemptWordError(attempt_id=attempt_u2.id, user_id=other_user.id, expected_word="thought", submitted_word=None, error_type="missing", created_at=now)
                for _ in range(5)
            ],
        ]
        db.session.add_all(records)
        db.session.commit()

        ranking = WeakWordsService.get_weak_words(user_id=sample_user.id, limit=10)
        assert len(ranking) == 2
        assert ranking[0]["word"] == "through"
        assert ranking[0]["expected_word"] == "through"
        assert ranking[0]["error_count"] == 3
        assert ranking[0]["incorrect_count"] == 2
        assert ranking[0]["missing_count"] == 1
        assert ranking[0]["last_error_at"] is not None

        assert ranking[1]["word"] == "though"
        assert ranking[1]["error_count"] == 2
        assert ranking[1]["incorrect_count"] == 0
        assert ranking[1]["missing_count"] == 2

        top_one = WeakWordsService.get_weak_words(user_id=sample_user.id, limit=1)
        assert len(top_one) == 1
        assert top_one[0]["word"] == "through"
