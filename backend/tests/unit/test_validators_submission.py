"""
Testes unitários para validação de submissão de transcrição e modelo UserAttempt (SCRUM-109 / SCRUM-187).
"""
from datetime import datetime, timezone
from app.models.user_attempt import UserAttempt
from app.services.validators import validate_submission_payload, validate_attempt_telemetry


class TestValidateSubmissionPayload:
    def test_valid_submission_applies_strip(self):
        is_valid, err, clean, status = validate_submission_payload(
            {"submitted_transcript": "  I have a dream today  "}
        )
        assert is_valid is True
        assert err is None
        assert clean == "I have a dream today"
        assert status == 200

    def test_valid_submission_accepts_transcript_fallback_key(self):
        is_valid, err, clean, status = validate_submission_payload(
            {"transcript": "Hello world"}
        )
        assert is_valid is True
        assert err is None
        assert clean == "Hello world"
        assert status == 200

    def test_exact_500_characters_is_accepted(self):
        text_500 = "a" * 500
        is_valid, err, clean, status = validate_submission_payload(
            {"submitted_transcript": text_500}
        )
        assert is_valid is True
        assert err is None
        assert len(clean) == 500
        assert status == 200

    def test_501_characters_is_rejected_with_422(self):
        text_501 = "a" * 501
        is_valid, err, clean, status = validate_submission_payload(
            {"submitted_transcript": text_501}
        )
        assert is_valid is False
        assert "500" in err
        assert clean is None
        assert status == 422

    def test_empty_or_whitespace_only_is_rejected_with_400(self):
        for bad in ["", "     ", "\n\t  "]:
            is_valid, err, clean, status = validate_submission_payload(
                {"submitted_transcript": bad}
            )
            assert is_valid is False
            assert clean is None
            assert status == 400

    def test_missing_or_non_string_or_non_dict_is_rejected_with_400(self):
        for payload in [None, "raw string", {}, {"submitted_transcript": None}, {"submitted_transcript": 12345}]:
            is_valid, err, clean, status = validate_submission_payload(payload)
            assert is_valid is False
            assert clean is None
            assert status == 400


class TestUserAttemptModel:
    def test_user_attempt_to_dict_serialization(self):
        now = datetime(2026, 11, 19, 20, 0, 0, tzinfo=timezone.utc)
        attempt = UserAttempt(
            id=7,
            user_id=2,
            challenge_id=20,
            submitted_transcript="Stay calm everyone",
            accuracy_percentage=None,
            created_at=now,
        )
        data = attempt.to_dict()
        assert data["id"] == 7
        assert data["user_id"] == 2
        assert data["challenge_id"] == 20
        assert data["submitted_transcript"] == "Stay calm everyone"
        assert data["accuracy_percentage"] is None
        assert data["words_total"] == 0
        assert data["words_correct"] == 0
        assert data["edit_distance"] == 0
        assert data["time_spent_seconds"] is None
        assert data["replays_used"] == 0
        assert data["created_at"] == now.isoformat()

    def test_user_attempt_to_dict_with_full_metrics_scrum95(self):
        now = datetime(2026, 12, 3, 12, 0, 0, tzinfo=timezone.utc)
        attempt = UserAttempt(
            id=8,
            user_id=2,
            challenge_id=20,
            submitted_transcript="Stay calm everyone",
            accuracy_percentage=80.0,
            words_total=5,
            words_correct=4,
            edit_distance=1,
            time_spent_seconds=45,
            replays_used=2,
            created_at=now,
        )
        data = attempt.to_dict()
        assert data["words_total"] == 5
        assert data["words_correct"] == 4
        assert data["edit_distance"] == 1
        assert data["time_spent_seconds"] == 45
        assert data["replays_used"] == 2


class TestValidateAttemptTelemetry:
    """Testes unitários para validação de telemetria opcional (SCRUM-95 / SCRUM-198 / SCRUM-199)."""

    def test_valid_telemetry_values(self):
        ok, err, clean, status = validate_attempt_telemetry(
            {"submitted_transcript": "stay calm", "time_spent_seconds": 45, "replays_used": 2}
        )
        assert ok is True
        assert err is None
        assert status == 200
        assert clean == {"time_spent_seconds": 45, "replays_used": 2}

    def test_zero_telemetry_values_are_accepted(self):
        ok, err, clean, status = validate_attempt_telemetry(
            {"submitted_transcript": "stay calm", "time_spent_seconds": 0, "replays_used": 0}
        )
        assert ok is True
        assert err is None
        assert status == 200
        assert clean == {"time_spent_seconds": 0, "replays_used": 0}

    def test_omitted_or_null_telemetry_uses_backward_compatible_defaults(self):
        for payload in [
            {"submitted_transcript": "stay calm"},
            {"submitted_transcript": "stay calm", "time_spent_seconds": None, "replays_used": None},
        ]:
            ok, err, clean, status = validate_attempt_telemetry(payload)
            assert ok is True
            assert err is None
            assert status == 200
            assert clean == {"time_spent_seconds": None, "replays_used": 0}

    def test_negative_time_spent_seconds_rejected_with_400(self):
        ok, err, clean, status = validate_attempt_telemetry(
            {"submitted_transcript": "stay calm", "time_spent_seconds": -5}
        )
        assert ok is False
        assert "time_spent_seconds" in err
        assert clean is None
        assert status == 400

    def test_negative_replays_used_rejected_with_400(self):
        ok, err, clean, status = validate_attempt_telemetry(
            {"submitted_transcript": "stay calm", "replays_used": -1}
        )
        assert ok is False
        assert "replays_used" in err
        assert clean is None
        assert status == 400

    def test_non_integer_or_boolean_telemetry_rejected_with_400(self):
        bad_payloads = [
            {"time_spent_seconds": True},
            {"time_spent_seconds": False},
            {"time_spent_seconds": 12.5},
            {"time_spent_seconds": "45"},
            {"replays_used": True},
            {"replays_used": 1.5},
            {"replays_used": "2"},
        ]
        for payload in bad_payloads:
            ok, err, clean, status = validate_attempt_telemetry(payload)
            assert ok is False
            assert clean is None
            assert status == 400
