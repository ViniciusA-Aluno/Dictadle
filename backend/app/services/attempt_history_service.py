"""
Serviço de gerenciamento e arquivamento lógico (soft delete) do histórico pessoal
de tentativas do estudante (SCRUM-103 / SCRUM-212).

Garante isolamento competitivo (fair play): as tentativas arquivadas recebem
timestamp `archived_at` e deixam de aparecer nos indicadores pessoais do Dashboard,
sem apagar os registros físicos usados para integridade de ranking e trava de desafios diários.
"""
from datetime import datetime, timezone
from typing import Dict, Optional, Tuple
from sqlalchemy import func
from app.extensions import db
from app.models.challenge import Challenge
from app.models.user_attempt import UserAttempt


class AttemptHistoryService:
    DEFAULT_RECENT_LIMIT = 10

    @classmethod
    def get_personal_summary(cls, user_id: int, limit: int = DEFAULT_RECENT_LIMIT) -> Dict:
        """
        Retorna os indicadores pessoais de estudo e tentativas recentes considerando
        exclusivamente tentativas ativas (archived_at IS NULL).
        """
        active_filter = (
            UserAttempt.user_id == user_id,
            UserAttempt.archived_at.is_(None),
        )

        agg = (
            db.session.query(
                func.count(UserAttempt.id).label("total_attempts"),
                func.avg(UserAttempt.accuracy_percentage).label("average_accuracy"),
                func.coalesce(func.sum(UserAttempt.words_correct), 0).label("words_correct"),
                func.coalesce(func.sum(UserAttempt.words_total), 0).label("words_total"),
            )
            .filter(*active_filter)
            .one()
        )

        archived_agg = (
            db.session.query(
                func.count(UserAttempt.id).label("archived_count"),
                func.max(UserAttempt.archived_at).label("last_archived_at"),
            )
            .filter(
                UserAttempt.user_id == user_id,
                UserAttempt.archived_at.is_not(None),
            )
            .one()
        )

        recent_rows = (
            db.session.query(UserAttempt, Challenge.title.label("challenge_title"))
            .outerjoin(Challenge, UserAttempt.challenge_id == Challenge.id)
            .filter(*active_filter)
            .order_by(UserAttempt.created_at.desc(), UserAttempt.id.desc())
            .limit(limit)
            .all()
        )

        recent_attempts = []
        for attempt, challenge_title in recent_rows:
            item = attempt.to_dict()
            item["challenge_title"] = challenge_title
            recent_attempts.append(item)

        total_attempts = int(agg.total_attempts or 0)
        average_accuracy = (
            round(float(agg.average_accuracy), 2)
            if total_attempts > 0 and agg.average_accuracy is not None
            else 0.0
        )

        return {
            "total_attempts": total_attempts,
            "average_accuracy": average_accuracy,
            "words_correct": int(agg.words_correct or 0),
            "words_total": int(agg.words_total or 0),
            "archived_attempts_count": int(archived_agg.archived_count or 0),
            "last_archived_at": (
                archived_agg.last_archived_at.isoformat()
                if archived_agg.last_archived_at
                else None
            ),
            "attempts": recent_attempts,
        }

    @classmethod
    def archive_all_user_attempts(cls, user_id: int) -> Dict:
        """
        Arquiva logicamente (soft delete) todas as tentativas pessoais não arquivadas
        do usuário autenticado, preservando os registros no banco para fair play competitivo.
        """
        now = datetime.now(timezone.utc)
        archived_count = (
            UserAttempt.query.filter(
                UserAttempt.user_id == user_id,
                UserAttempt.archived_at.is_(None),
            ).update({"archived_at": now}, synchronize_session=False)
        )
        db.session.commit()

        return {
            "message": "Histórico pessoal e métricas de estudo redefinidos com sucesso.",
            "archived_count": int(archived_count or 0),
            "archived_at": now.isoformat(),
            "ranking_preserved": True,
            "daily_challenges_lock_preserved": True,
        }

    @classmethod
    def archive_single_attempt(
        cls,
        attempt_id: int,
        requester_user_id: int,
    ) -> Tuple[Optional[Dict], Optional[Tuple[str, int]]]:
        """
        Arquiva logicamente (soft delete) uma tentativa específica com validação estrita
        de propriedade JWT: somente o dono da tentativa pode arquivá-la (caso contrário, HTTP 403).
        """
        attempt = (
            db.session.get(UserAttempt, attempt_id)
            if hasattr(db.session, "get")
            else UserAttempt.query.get(attempt_id)
        )
        if not attempt:
            return None, ("Tentativa não encontrada.", 404)

        if attempt.user_id != requester_user_id:
            return (
                None,
                ("Você não tem permissão para arquivar tentativas de outro usuário.", 403),
            )

        already_archived = attempt.archived_at is not None
        if not already_archived:
            attempt.archived_at = datetime.now(timezone.utc)
            db.session.commit()

        return (
            {
                "message": (
                    "Tentativa já estava arquivada no histórico pessoal."
                    if already_archived
                    else "Tentativa arquivada do histórico pessoal com sucesso."
                ),
                "attempt": attempt.to_dict(),
                "archived_count": 0 if already_archived else 1,
                "already_archived": already_archived,
                "ranking_preserved": True,
                "daily_challenges_lock_preserved": True,
            },
            None,
        )
