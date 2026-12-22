"""
Serviço analítico para cálculo consolidado de estatísticas do estudante
(SCRUM-98 / SCRUM-200).

Consulta tentativas em `user_attempts` estritamente isoladas por `user_id`,
calcula indicadores globais, sequência diária (streak), agrupamentos por
dificuldade/sotaque e série temporal recente pronta para gráficos no Dashboard.
"""
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import Iterable, Optional

from app.extensions import db
from app.models.challenge import Challenge
from app.models.user_attempt import UserAttempt
from app.services.datetime_utils import to_utc_isoformat

DIFFICULTY_ORDER = {"easy": 0, "medium": 1, "hard": 2}
RECENT_TREND_LIMIT = 10


def _to_utc_date(value: datetime | date) -> date:
    if isinstance(value, datetime):
        if value.tzinfo is not None:
            return value.astimezone(timezone.utc).date()
        return value.date()
    return value


class AnalyticsService:
    """Agrega estatísticas pedagógicas e de desempenho de um estudante."""

    @staticmethod
    def calculate_streak_days(
        attempt_datetimes: Iterable[datetime | date],
        reference_date: Optional[date] = None,
    ) -> int:
        """
        Calcula a sequência atual de dias consecutivos de prática (UTC).
        - Múltiplas tentativas no mesmo dia contam como apenas 1 dia.
        - A sequência permanece ativa se o dia mais recente de prática for
          `reference_date` (hoje) ou `reference_date - 1 dia` (ontem).
        - Se não houver tentativas ou houver lacuna >= 2 dias desde a última
          prática, retorna 0.
        """
        unique_dates = sorted(
            {_to_utc_date(dt) for dt in attempt_datetimes if dt is not None},
            reverse=True,
        )
        if not unique_dates:
            return 0

        today = reference_date or datetime.now(timezone.utc).date()
        latest_day = unique_dates[0]

        if latest_day < today - timedelta(days=1):
            return 0

        streak = 0
        expected_day = latest_day
        for practice_day in unique_dates:
            if practice_day == expected_day:
                streak += 1
                expected_day = expected_day - timedelta(days=1)
            elif practice_day < expected_day:
                break

        return streak

    @staticmethod
    def _empty_stats() -> dict:
        return {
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

    @staticmethod
    def _build_grouped_stats(groups: dict, key_name: str, sort_key=None) -> list[dict]:
        result = []
        keys = sorted(groups.keys(), key=sort_key) if sort_key else sorted(groups.keys())
        for group_key in keys:
            bucket = groups[group_key]
            acc_values = bucket["accuracies"]
            time_values = bucket["times"]
            avg_acc = round(sum(acc_values) / len(acc_values), 2) if acc_values else 0.0
            avg_time = round(sum(time_values) / len(time_values), 2) if time_values else 0.0
            result.append(
                {
                    key_name: group_key,
                    "attempts_count": bucket["count"],
                    "average_accuracy": avg_acc,
                    "average_time_seconds": avg_time,
                }
            )
        return result

    @classmethod
    def get_user_dashboard_stats(
        cls,
        user_id: int,
        reference_date: Optional[date] = None,
    ) -> dict:
        """
        Consolida todas as estatísticas do Dashboard para o estudante `user_id`
        em uma única consulta JOIN entre `user_attempts` e `challenges`.
        """
        rows = (
            db.session.query(
                UserAttempt.id,
                UserAttempt.challenge_id,
                UserAttempt.accuracy_percentage,
                UserAttempt.words_total,
                UserAttempt.words_correct,
                UserAttempt.time_spent_seconds,
                UserAttempt.replays_used,
                UserAttempt.created_at,
                Challenge.title,
                Challenge.difficulty,
                Challenge.accent,
            )
            .join(Challenge, UserAttempt.challenge_id == Challenge.id)
            .filter(
                UserAttempt.user_id == user_id,
                UserAttempt.archived_at.is_(None),
            )
            .order_by(UserAttempt.created_at.asc(), UserAttempt.id.asc())
            .all()
        )

        if not rows:
            return cls._empty_stats()

        total_attempts = len(rows)
        unique_challenges = set()
        accuracies = []
        times = []
        attempt_dates = []

        total_words_correct = 0
        total_words_attempted = 0
        total_replays_used = 0

        difficulty_groups = defaultdict(lambda: {"count": 0, "accuracies": [], "times": []})
        accent_groups = defaultdict(lambda: {"count": 0, "accuracies": [], "times": []})

        for row in rows:
            unique_challenges.add(row.challenge_id)
            if row.accuracy_percentage is not None:
                accuracies.append(float(row.accuracy_percentage))
            if row.time_spent_seconds is not None:
                times.append(int(row.time_spent_seconds))
            if row.created_at is not None:
                attempt_dates.append(row.created_at)

            total_words_correct += int(row.words_correct or 0)
            total_words_attempted += int(row.words_total or 0)
            total_replays_used += int(row.replays_used or 0)

            diff_key = (row.difficulty or "medium").strip().lower()
            d_bucket = difficulty_groups[diff_key]
            d_bucket["count"] += 1
            if row.accuracy_percentage is not None:
                d_bucket["accuracies"].append(float(row.accuracy_percentage))
            if row.time_spent_seconds is not None:
                d_bucket["times"].append(int(row.time_spent_seconds))

            accent_key = (row.accent or "American").strip()
            a_bucket = accent_groups[accent_key]
            a_bucket["count"] += 1
            if row.accuracy_percentage is not None:
                a_bucket["accuracies"].append(float(row.accuracy_percentage))
            if row.time_spent_seconds is not None:
                a_bucket["times"].append(int(row.time_spent_seconds))

        average_accuracy = round(sum(accuracies) / len(accuracies), 2) if accuracies else 0.0
        best_accuracy = round(max(accuracies), 2) if accuracies else 0.0
        average_time_seconds = round(sum(times) / len(times), 2) if times else 0.0
        total_words_incorrect = max(0, total_words_attempted - total_words_correct)
        current_streak_days = cls.calculate_streak_days(attempt_dates, reference_date=reference_date)

        by_difficulty = cls._build_grouped_stats(
            difficulty_groups,
            key_name="difficulty",
            sort_key=lambda k: (DIFFICULTY_ORDER.get(k, 99), k),
        )
        by_accent = cls._build_grouped_stats(
            accent_groups,
            key_name="accent",
            sort_key=lambda k: k.lower(),
        )

        recent_rows = rows[-RECENT_TREND_LIMIT:]
        recent_trend = [
            {
                "attempt_id": row.id,
                "challenge_id": row.challenge_id,
                "challenge_title": row.title,
                "accuracy_percentage": round(float(row.accuracy_percentage), 2)
                if row.accuracy_percentage is not None
                else 0.0,
                "created_at": to_utc_isoformat(row.created_at),
            }
            for row in recent_rows
        ]

        return {
            "total_attempts": total_attempts,
            "unique_challenges_completed": len(unique_challenges),
            "average_accuracy": average_accuracy,
            "best_accuracy": best_accuracy,
            "total_words_correct": total_words_correct,
            "total_words_attempted": total_words_attempted,
            "total_words_incorrect": total_words_incorrect,
            "average_time_seconds": average_time_seconds,
            "total_replays_used": total_replays_used,
            "current_streak_days": current_streak_days,
            "by_difficulty": by_difficulty,
            "by_accent": by_accent,
            "recent_trend": recent_trend,
        }
