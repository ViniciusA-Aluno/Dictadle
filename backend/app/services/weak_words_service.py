"""
Serviço de mapeamento e agregação de palavras mais erradas/omitidas (SCRUM-119 / SCRUM-209).

Extrai as palavras incorretas ou omitidas a partir do diff gerado pelo motor de correção,
persiste os registros vinculados à tentativa/estudante na tabela attempt_word_errors e
fornece o ranking agregado para o endpoint GET /api/dashboard/weak-words.
"""
from typing import Dict, List
from sqlalchemy import case, func
from app.extensions import db
from app.models.attempt_word_error import AttemptWordError
from app.models.user_attempt import UserAttempt


class WeakWordsService:
    DEFAULT_LIMIT = 10
    MAX_LIMIT = 50
    MAX_WORD_LENGTH = 120
    TRACKED_ERROR_TYPES = ("incorrect", "missing")

    @classmethod
    def sanitize_limit(cls, raw_limit, default: int = DEFAULT_LIMIT) -> int:
        """Converte e limita com segurança o parâmetro de quantidade máxima (top N)."""
        if raw_limit is None or str(raw_limit).strip() == "":
            return default
        try:
            limit = int(raw_limit)
        except (TypeError, ValueError):
            return default
        if limit < 1:
            return default
        return min(limit, cls.MAX_LIMIT)

    @classmethod
    def extract_word_errors(cls, diff: List[Dict]) -> List[Dict]:
        """
        Filtra os itens do diff de correção que correspondem a palavras esperadas
        do gabarito erradas (incorrect) ou omitidas (missing).
        Palavras extras sem termo esperado (expected=None) são desconsideradas.
        """
        errors: List[Dict] = []
        if not diff:
            return errors

        for item in diff:
            status = item.get("status")
            if status not in cls.TRACKED_ERROR_TYPES:
                continue

            raw_expected = item.get("expected")
            if raw_expected is None:
                continue

            expected_word = str(raw_expected).strip().lower()
            if not expected_word:
                continue

            raw_submitted = item.get("word")
            submitted_word = None
            if raw_submitted is not None:
                cleaned_sub = str(raw_submitted).strip().lower()
                submitted_word = cleaned_sub[: cls.MAX_WORD_LENGTH] if cleaned_sub else None

            errors.append({
                "expected_word": expected_word[: cls.MAX_WORD_LENGTH],
                "submitted_word": submitted_word,
                "error_type": status,
            })

        return errors

    @classmethod
    def record_attempt_word_errors(
        cls,
        attempt: UserAttempt,
        diff: List[Dict],
    ) -> List[AttemptWordError]:
        """
        Cria e adiciona na sessão atual do SQLAlchemy os registros AttemptWordError
        associados à tentativa recém-persistida.
        """
        extracted = cls.extract_word_errors(diff)
        if not extracted:
            return []

        records = [
            AttemptWordError(
                attempt_id=attempt.id,
                user_id=attempt.user_id,
                expected_word=err["expected_word"],
                submitted_word=err["submitted_word"],
                error_type=err["error_type"],
            )
            for err in extracted
        ]
        db.session.add_all(records)
        return records

    @classmethod
    def get_weak_words(cls, user_id: int, limit: int = DEFAULT_LIMIT) -> List[Dict]:
        """
        Retorna o top N de palavras em inglês mais erradas ou omitidas pelo estudante,
        ordenadas por frequência decrescente (desempate por ocorrência mais recente e ordem alfabética).
        """
        safe_limit = cls.sanitize_limit(limit)

        error_count_expr = func.count(AttemptWordError.id).label("error_count")
        incorrect_count_expr = func.sum(
            case((AttemptWordError.error_type == "incorrect", 1), else_=0)
        ).label("incorrect_count")
        missing_count_expr = func.sum(
            case((AttemptWordError.error_type == "missing", 1), else_=0)
        ).label("missing_count")
        last_error_at_expr = func.max(AttemptWordError.created_at).label("last_error_at")

        rows = (
            db.session.query(
                AttemptWordError.expected_word,
                error_count_expr,
                incorrect_count_expr,
                missing_count_expr,
                last_error_at_expr,
            )
            .join(UserAttempt, AttemptWordError.attempt_id == UserAttempt.id)
            .filter(
                AttemptWordError.user_id == user_id,
                UserAttempt.archived_at.is_(None),
            )
            .group_by(AttemptWordError.expected_word)
            .order_by(
                error_count_expr.desc(),
                last_error_at_expr.desc(),
                AttemptWordError.expected_word.asc(),
            )
            .limit(safe_limit)
            .all()
        )

        return [
            {
                "word": row.expected_word,
                "expected_word": row.expected_word,
                "error_count": int(row.error_count or 0),
                "incorrect_count": int(row.incorrect_count or 0),
                "missing_count": int(row.missing_count or 0),
                "last_error_at": row.last_error_at.isoformat() if row.last_error_at else None,
            }
            for row in rows
        ]
