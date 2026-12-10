"""
Serviço de gerenciamento, listagem paginada e arquivamento lógico (soft delete) do histórico pessoal
de tentativas do estudante (SCRUM-100 / SCRUM-206 / SCRUM-103 / SCRUM-212).

Garante isolamento estrito por `user_id` e isolamento competitivo (fair play):
as tentativas arquivadas recebem timestamp `archived_at` e deixam de aparecer nos indicadores
e histórico pessoal do Dashboard, sem apagar os registros físicos usados para integridade de ranking
e trava de desafios diários.
"""
import math
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple
from sqlalchemy import func
from app.extensions import db
from app.models.challenge import Challenge
from app.models.user_attempt import UserAttempt
from app.services.datetime_utils import to_utc_isoformat
from app.services.validators import sanitize_pagination_params


class AttemptHistoryService:
    DEFAULT_RECENT_LIMIT = 10
    MAX_PER_PAGE = 100
    VALID_DIFFICULTIES = ("easy", "medium", "hard")

    @classmethod
    def normalize_difficulty_filter(
        cls,
        raw_difficulty: Optional[str],
    ) -> Tuple[Optional[str], Optional[str]]:
        """
        Valida e normaliza o filtro opcional de dificuldade (SCRUM-100 / SCRUM-206).
        Aceita None, string vazia ou 'all' como ausência de filtro.
        """
        if raw_difficulty is None:
            return None, None

        cleaned = str(raw_difficulty).strip().lower()
        if not cleaned or cleaned == "all":
            return None, None

        if cleaned not in cls.VALID_DIFFICULTIES:
            return (
                None,
                "Filtro de dificuldade inválido. Valores aceitos: easy, medium ou hard.",
            )

        return cleaned, None

    @classmethod
    def get_personal_summary(
        cls,
        user_id: int,
        limit: int = DEFAULT_RECENT_LIMIT,
        page: Any = 1,
        per_page: Any = None,
        difficulty: Optional[str] = None,
    ) -> Dict:
        """
        Retorna os indicadores pessoais de estudo e o histórico paginado de tentativas
        considerando exclusivamente tentativas ativas (archived_at IS NULL) pertencentes
        ao usuário autenticado (isolamento estrito por user_id).
        """
        effective_per_page = per_page if per_page is not None else limit
        clean_page, clean_per_page = sanitize_pagination_params(
            page=page,
            per_page=effective_per_page,
            default_per_page=cls.DEFAULT_RECENT_LIMIT,
            max_per_page=cls.MAX_PER_PAGE,
        )
        normalized_difficulty, _ = cls.normalize_difficulty_filter(difficulty)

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

        history_query = (
            db.session.query(
                UserAttempt,
                Challenge.title.label("challenge_title"),
                Challenge.difficulty.label("challenge_difficulty"),
                Challenge.accent.label("challenge_accent"),
            )
            .outerjoin(Challenge, UserAttempt.challenge_id == Challenge.id)
            .filter(*active_filter)
        )

        if normalized_difficulty:
            history_query = history_query.filter(
                func.lower(Challenge.difficulty) == normalized_difficulty
            )

        total = int(history_query.count() or 0)
        pages = math.ceil(total / clean_per_page) if total > 0 else 0
        has_next = clean_page < pages
        has_prev = clean_page > 1 and pages > 0

        recent_rows = (
            history_query
            .order_by(UserAttempt.created_at.desc(), UserAttempt.id.desc())
            .offset((clean_page - 1) * clean_per_page)
            .limit(clean_per_page)
            .all()
        )

        recent_attempts = []
        for attempt, challenge_title, challenge_difficulty, challenge_accent in recent_rows:
            item = attempt.to_dict()
            item["challenge_title"] = challenge_title
            item["challenge_difficulty"] = challenge_difficulty
            item["challenge_accent"] = challenge_accent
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
            "last_archived_at": to_utc_isoformat(archived_agg.last_archived_at),
            "page": clean_page,
            "per_page": clean_per_page,
            "total": total,
            "pages": pages,
            "has_next": has_next,
            "has_prev": has_prev,
            "difficulty": normalized_difficulty,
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
