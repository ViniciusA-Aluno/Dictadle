"""
Serviço determinístico de classificação de nível de dificuldade por checklist ponderado
(SCRUM-215 / SCRUM-223).

Substitui a classificação subjetiva manual por 6 critérios objetivos com pesos fixos,
calculando automaticamente `difficulty_score` (0..14), `difficulty_level` (1..5),
`difficulty_label` e derivando a faixa legada `difficulty` (`easy`/`medium`/`hard`)
para 100% de retrocompatibilidade.
"""
from typing import Any, Optional, Tuple

DIFFICULTY_CRITERIA_CATALOG = [
    {
        "code": "fast_speech",
        "label": "Fala rápida",
        "description": "Velocidade da fala acima do normal (fala rápida)",
        "weight": 3,
    },
    {
        "code": "strong_accent",
        "label": "Sotaque forte",
        "description": "Sotaque forte ou regionalismo acentuado",
        "weight": 3,
    },
    {
        "code": "low_audibility",
        "label": "Baixa audibilidade",
        "description": "Ruído de fundo, música ou baixa audibilidade",
        "weight": 2,
    },
    {
        "code": "slang_connected",
        "label": "Gírias / Connected speech",
        "description": "Uso de gírias, contrações ou connected speech",
        "weight": 2,
    },
    {
        "code": "advanced_vocab",
        "label": "Vocabulário avançado",
        "description": "Vocabulário técnico, idiomático ou avançado",
        "weight": 2,
    },
    {
        "code": "multiple_speakers",
        "label": "Múltiplos falantes",
        "description": "Múltiplos falantes ou sobreposição de vozes",
        "weight": 2,
    },
]

CRITERIA_BY_CODE = {item["code"]: item for item in DIFFICULTY_CRITERIA_CATALOG}
VALID_CRITERIA_CODES = tuple(item["code"] for item in DIFFICULTY_CRITERIA_CATALOG)

LEVEL_LABELS = {
    1: "Iniciante",
    2: "Básico",
    3: "Intermediário",
    4: "Avançado",
    5: "Fluente",
}

LEGACY_DIFFICULTY_MAP = {
    "easy": {"difficulty_level": 1, "difficulty_score": 0, "difficulty": "easy"},
    "medium": {"difficulty_level": 3, "difficulty_score": 6, "difficulty": "medium"},
    "hard": {"difficulty_level": 4, "difficulty_score": 9, "difficulty": "hard"},
}


class DifficultyCalculatorService:
    """Calcula pontuação, nível pedagógico (1..5) e faixa legada a partir do checklist."""

    @staticmethod
    def get_catalog() -> list[dict]:
        return [dict(item) for item in DIFFICULTY_CRITERIA_CATALOG]

    @staticmethod
    def get_level_label(level: int) -> str:
        return LEVEL_LABELS.get(int(level or 1), "Iniciante")

    @staticmethod
    def score_to_level(score: int) -> int:
        if score <= 2:
            return 1
        if score <= 5:
            return 2
        if score <= 8:
            return 3
        if score <= 11:
            return 4
        return 5

    @staticmethod
    def level_to_legacy_difficulty(level: int) -> str:
        if level <= 2:
            return "easy"
        if level == 3:
            return "medium"
        return "hard"

    @classmethod
    def validate_and_calculate(cls, criteria: Any) -> Tuple[bool, Optional[str], Optional[dict]]:
        """
        Valida a lista de critérios recebida e calcula score, nível (1..5) e faixa legada.
        Retorna (is_valid, error_message, result_dict).
        """
        if not isinstance(criteria, list):
            return (
                False,
                "Os critérios de dificuldade (difficulty_criteria) devem ser enviados como uma lista.",
                None,
            )

        normalized_set = set()
        invalid_codes = []
        for raw_code in criteria:
            if not isinstance(raw_code, str) or not raw_code.strip():
                invalid_codes.append(str(raw_code))
                continue
            code = raw_code.strip().lower()
            if code not in CRITERIA_BY_CODE:
                invalid_codes.append(raw_code)
            else:
                normalized_set.add(code)

        if invalid_codes:
            accepted = ", ".join(VALID_CRITERIA_CODES)
            return (
                False,
                f"Critério(s) de dificuldade inválido(s): {', '.join(invalid_codes)}. Códigos aceitos: {accepted}.",
                None,
            )

        # Mantém ordem canônica do catálogo oficial
        ordered_criteria = [c for c in VALID_CRITERIA_CODES if c in normalized_set]
        score = sum(CRITERIA_BY_CODE[c]["weight"] for c in ordered_criteria)
        level = cls.score_to_level(score)
        legacy = cls.level_to_legacy_difficulty(level)

        return (
            True,
            None,
            {
                "difficulty_criteria": ordered_criteria,
                "difficulty_score": score,
                "difficulty_level": level,
                "difficulty_label": cls.get_level_label(level),
                "difficulty": legacy,
            },
        )

    @classmethod
    def from_legacy_difficulty(cls, difficulty: Optional[str]) -> dict:
        """Converte valor legado (`easy`/`medium`/`hard`) preservando retrocompatibilidade."""
        key = (difficulty or "medium").strip().lower()
        base = LEGACY_DIFFICULTY_MAP.get(key, LEGACY_DIFFICULTY_MAP["medium"])
        level = base["difficulty_level"]
        return {
            "difficulty_criteria": [],
            "difficulty_score": base["difficulty_score"],
            "difficulty_level": level,
            "difficulty_label": cls.get_level_label(level),
            "difficulty": base["difficulty"],
        }
