"""
Testes unitários para DifficultyCalculatorService e modelo Challenge
(SCRUM-215 / SCRUM-223 / SCRUM-225).
"""
from app.models.challenge import Challenge
from app.services.difficulty_calculator import DifficultyCalculatorService


class TestDifficultyCalculatorService:
    def test_empty_criteria_maps_to_level_1_iniciante_and_easy(self):
        ok, err, res = DifficultyCalculatorService.validate_and_calculate([])
        assert ok is True
        assert err is None
        assert res["difficulty_criteria"] == []
        assert res["difficulty_score"] == 0
        assert res["difficulty_level"] == 1
        assert res["difficulty_label"] == "Iniciante"
        assert res["difficulty"] == "easy"

    def test_level_2_basico_for_score_3_to_5(self):
        ok, err, res = DifficultyCalculatorService.validate_and_calculate(
            ["strong_accent", "slang_connected"]
        )
        assert ok is True
        assert err is None
        assert res["difficulty_score"] == 5
        assert res["difficulty_level"] == 2
        assert res["difficulty_label"] == "Básico"
        assert res["difficulty"] == "easy"

    def test_level_3_intermediario_for_score_6_to_8(self):
        ok, err, res = DifficultyCalculatorService.validate_and_calculate(
            ["strong_accent", "fast_speech", "low_audibility"]
        )
        assert ok is True
        assert err is None
        assert res["difficulty_score"] == 8
        assert res["difficulty_level"] == 3
        assert res["difficulty_label"] == "Intermediário"
        assert res["difficulty"] == "medium"
        # Ordem canônica garantida
        assert res["difficulty_criteria"] == ["fast_speech", "strong_accent", "low_audibility"]

    def test_level_4_avancado_for_score_9_to_11(self):
        ok, err, res = DifficultyCalculatorService.validate_and_calculate(
            ["fast_speech", "strong_accent", "low_audibility", "advanced_vocab"]
        )
        assert ok is True
        assert res["difficulty_score"] == 10
        assert res["difficulty_level"] == 4
        assert res["difficulty_label"] == "Avançado"
        assert res["difficulty"] == "hard"

    def test_level_5_fluente_for_score_12_to_14(self):
        ok, err, res = DifficultyCalculatorService.validate_and_calculate(
            [
                "fast_speech",
                "strong_accent",
                "low_audibility",
                "slang_connected",
                "advanced_vocab",
                "multiple_speakers",
            ]
        )
        assert ok is True
        assert res["difficulty_score"] == 14
        assert res["difficulty_level"] == 5
        assert res["difficulty_label"] == "Fluente"
        assert res["difficulty"] == "hard"

    def test_deduplicates_repeated_criteria_codes(self):
        ok, err, res = DifficultyCalculatorService.validate_and_calculate(
            ["strong_accent", "strong_accent", "STRONG_ACCENT"]
        )
        assert ok is True
        assert res["difficulty_criteria"] == ["strong_accent"]
        assert res["difficulty_score"] == 3
        assert res["difficulty_level"] == 2

    def test_rejects_unknown_or_non_list_criteria(self):
        ok1, err1, res1 = DifficultyCalculatorService.validate_and_calculate(["criterio_inexistente"])
        assert ok1 is False
        assert "criterio_inexistente" in err1
        assert res1 is None

        ok2, err2, res2 = DifficultyCalculatorService.validate_and_calculate("strong_accent")
        assert ok2 is False
        assert res2 is None

    def test_legacy_difficulty_fallback_preserves_compatibility(self):
        easy = DifficultyCalculatorService.from_legacy_difficulty("easy")
        medium = DifficultyCalculatorService.from_legacy_difficulty("medium")
        hard = DifficultyCalculatorService.from_legacy_difficulty("hard")
        assert easy["difficulty_level"] == 1 and easy["difficulty"] == "easy"
        assert medium["difficulty_level"] == 3 and medium["difficulty"] == "medium"
        assert hard["difficulty_level"] == 4 and hard["difficulty"] == "hard"

    def test_challenge_model_exposes_checklist_fields_without_leaking_transcript(self):
        c = Challenge(
            title="Weighted Clip",
            video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            start_time_seconds=0,
            end_time_seconds=12,
            difficulty_criteria=["strong_accent", "fast_speech", "low_audibility"],
            accent="British",
            transcript_official="Mind the gap please",
        )
        playback = c.to_playback_dict()
        assert playback["difficulty_score"] == 8
        assert playback["difficulty_level"] == 3
        assert playback["difficulty_label"] == "Intermediário"
        assert playback["difficulty"] == "medium"
        assert playback["difficulty_criteria"] == ["fast_speech", "strong_accent", "low_audibility"]
        assert "transcript_official" not in playback

        admin = c.to_admin_dict()
        assert admin["transcript_official"] == "Mind the gap please"
        assert admin["difficulty_level"] == 3
