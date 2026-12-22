"""
Testes unitários para o serviço AnalyticsService (SCRUM-98 / SCRUM-200 / SCRUM-202).
Valida cálculo de streak, agregações sem divisão por zero, ordenação de grupos
e limite da série temporal recente.
"""
from datetime import date, datetime, timedelta, timezone

from app.extensions import db
from app.models.challenge import Challenge
from app.models.user_attempt import UserAttempt
from app.services.analytics_service import AnalyticsService


class TestCalculateStreakDays:
    def test_empty_dates_returns_zero(self):
        assert AnalyticsService.calculate_streak_days([], reference_date=date(2026, 12, 7)) == 0

    def test_single_attempt_today_returns_one(self):
        ref = date(2026, 12, 7)
        dates = [datetime(2026, 12, 7, 14, 30, tzinfo=timezone.utc)]
        assert AnalyticsService.calculate_streak_days(dates, reference_date=ref) == 1

    def test_single_attempt_yesterday_still_active_streak(self):
        ref = date(2026, 12, 7)
        dates = [datetime(2026, 12, 6, 22, 0, tzinfo=timezone.utc)]
        assert AnalyticsService.calculate_streak_days(dates, reference_date=ref) == 1

    def test_gap_of_two_or_more_days_resets_streak_to_zero(self):
        ref = date(2026, 12, 7)
        dates = [
            datetime(2026, 12, 5, 18, 0, tzinfo=timezone.utc),
            datetime(2026, 12, 4, 18, 0, tzinfo=timezone.utc),
        ]
        assert AnalyticsService.calculate_streak_days(dates, reference_date=ref) == 0

    def test_multiple_attempts_same_day_count_once_in_streak(self):
        ref = date(2026, 12, 7)
        dates = [
            datetime(2026, 12, 7, 9, 0, tzinfo=timezone.utc),
            datetime(2026, 12, 7, 15, 0, tzinfo=timezone.utc),
            datetime(2026, 12, 6, 10, 0, tzinfo=timezone.utc),
            datetime(2026, 12, 5, 11, 0, tzinfo=timezone.utc),
            datetime(2026, 12, 3, 11, 0, tzinfo=timezone.utc),  # lacuna no dia 4
        ]
        assert AnalyticsService.calculate_streak_days(dates, reference_date=ref) == 3


class TestAnalyticsServiceAggregations:
    def test_empty_user_returns_clean_zeros_without_division_error(self, app, sample_user):
        stats = AnalyticsService.get_user_dashboard_stats(user_id=sample_user.id)
        assert stats == {
            "total_attempts": 0,
            "unique_challenges_completed": 0,
            "average_accuracy": 0.0,
            "best_accuracy": 0.0,
            "total_words_correct": 0,
            "total_words_attempted": 0,
            "total_words_incorrect": 0,
            "average_time_seconds": 0.0,
            "total_replays_used": 0,
            "current_streak_days": 0,
            "by_difficulty": [],
            "by_accent": [],
            "recent_trend": [],
        }

    def test_handles_null_time_spent_and_orders_difficulties_pedagogically(self, app, sample_user):
        c_hard = Challenge(
            title="Hard Australian",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            youtube_video_id="dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=10,
            difficulty="hard",
            accent="Australian",
            transcript_official="mate how are you",
        )
        c_easy = Challenge(
            title="Easy American",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            youtube_video_id="dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=10,
            difficulty="easy",
            accent="American",
            transcript_official="hello world",
        )
        db.session.add_all([c_hard, c_easy])
        db.session.commit()

        ref_dt = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
        db.session.add_all(
            [
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=c_hard.id,
                    submitted_transcript="mate how",
                    accuracy_percentage=50.0,
                    words_total=4,
                    words_correct=2,
                    edit_distance=2,
                    time_spent_seconds=None,
                    replays_used=3,
                    created_at=ref_dt - timedelta(days=1),
                ),
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=c_easy.id,
                    submitted_transcript="hello world",
                    accuracy_percentage=100.0,
                    words_total=2,
                    words_correct=2,
                    edit_distance=0,
                    time_spent_seconds=20,
                    replays_used=1,
                    created_at=ref_dt,
                ),
            ]
        )
        db.session.commit()

        stats = AnalyticsService.get_user_dashboard_stats(
            user_id=sample_user.id, reference_date=date(2026, 12, 7)
        )
        assert stats["total_attempts"] == 2
        assert stats["unique_challenges_completed"] == 2
        assert stats["average_accuracy"] == 75.0
        assert stats["best_accuracy"] == 100.0
        assert stats["total_words_correct"] == 4
        assert stats["total_words_attempted"] == 6
        assert stats["total_words_incorrect"] == 2
        assert stats["average_time_seconds"] == 20.0
        assert stats["total_replays_used"] == 4
        assert stats["current_streak_days"] == 2
        # Ordem pedagógica: easy antes de hard
        assert [item["difficulty"] for item in stats["by_difficulty"]] == ["easy", "hard"]
        assert stats["by_difficulty"][1]["average_time_seconds"] == 0.0
        # Ordem alfabética em by_accent: American antes de Australian
        assert [item["accent"] for item in stats["by_accent"]] == ["American", "Australian"]

    def test_recent_trend_capped_at_ten_most_recent_chronologically(self, app, sample_user):
        challenge = Challenge(
            title="Trend Clip",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            youtube_video_id="dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=10,
            difficulty="medium",
            accent="American",
            transcript_official="stay calm",
        )
        db.session.add(challenge)
        db.session.commit()

        base = datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)
        for idx in range(12):
            db.session.add(
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=challenge.id,
                    submitted_transcript="stay calm",
                    accuracy_percentage=float(idx * 5),
                    words_total=2,
                    words_correct=2,
                    edit_distance=0,
                    time_spent_seconds=10,
                    replays_used=0,
                    created_at=base + timedelta(hours=idx),
                )
            )
        db.session.commit()

        stats = AnalyticsService.get_user_dashboard_stats(user_id=sample_user.id)
        assert stats["total_attempts"] == 12
        assert len(stats["recent_trend"]) == 10
        assert stats["recent_trend"][0]["accuracy_percentage"] == 10.0  # idx=2
        assert stats["recent_trend"][-1]["accuracy_percentage"] == 55.0  # idx=11

    def test_ignores_archived_attempts_in_dashboard_stats(self, app, sample_user):
        challenge = Challenge(
            title="Archived Filter Clip",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            youtube_video_id="dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=10,
            difficulty="easy",
            accent="American",
            transcript_official="hello world",
        )
        db.session.add(challenge)
        db.session.commit()

        now = datetime(2026, 12, 7, 12, 0, tzinfo=timezone.utc)
        db.session.add_all(
            [
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=challenge.id,
                    submitted_transcript="hello",
                    accuracy_percentage=50.0,
                    words_total=2,
                    words_correct=1,
                    edit_distance=1,
                    time_spent_seconds=30,
                    replays_used=3,
                    archived_at=now,
                    created_at=now - timedelta(days=1),
                ),
                UserAttempt(
                    user_id=sample_user.id,
                    challenge_id=challenge.id,
                    submitted_transcript="hello world",
                    accuracy_percentage=100.0,
                    words_total=2,
                    words_correct=2,
                    edit_distance=0,
                    time_spent_seconds=12,
                    replays_used=1,
                    archived_at=None,
                    created_at=now,
                ),
            ]
        )
        db.session.commit()

        stats = AnalyticsService.get_user_dashboard_stats(
            user_id=sample_user.id, reference_date=date(2026, 12, 7)
        )
        assert stats["total_attempts"] == 1
        assert stats["average_accuracy"] == 100.0
        assert stats["total_replays_used"] == 1
        assert stats["current_streak_days"] == 1
        assert len(stats["recent_trend"]) == 1
