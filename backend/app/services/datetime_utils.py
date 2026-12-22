"""
Utilitários de serialização de datas em UTC para evitar ambiguidade de fuso horário
entre SQLite/MySQL (que retornam datetimes naive) e o frontend JavaScript.
"""
from datetime import datetime, timezone
from typing import Optional


def to_utc_isoformat(dt: Optional[datetime]) -> Optional[str]:
    """
    Garante que datetimes naive (armazenados em UTC no banco) sejam serializados
    com offset explícito `+00:00`, permitindo conversão precisa para o fuso local
    no navegador do usuário.
    """
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    else:
        dt = dt.astimezone(timezone.utc)
    return dt.isoformat()
