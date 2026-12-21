"""
Testes de integração para o Driver Arquitetural DA-DES-I2-01 (SCRUM-25):
Carregamento rápido e baixa latência na reprodução do vídeo.

Valida:
- Presença de Server-Timing e Cache-Control nos endpoints de metadados de playback
- Latência p90 da API de metadados inferior a 100ms sob 20 requisições consecutivas
- Preservação estrita da política Anti-Cheat (nenhum gabarito exposto)
"""
import math
import time
import pytest

from app.extensions import db
from app.models.challenge import Challenge
from app.services.token_service import TokenService


@pytest.fixture
def student_headers(sample_user):
    token = TokenService.generate_access_token(sample_user.id, sample_user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def playback_challenge(app):
    challenge = Challenge(
        id=901,
        title="DA-DES-I2-01 Low Latency Clip",
        video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        youtube_video_id="dQw4w9WgXcQ",
        start_time_seconds=5,
        end_time_seconds=18,
        difficulty_criteria=["strong_accent"],
        accent="British",
        transcript_official="Quick brown fox jumps over the lazy dog",
        is_active=True,
    )
    db.session.add(challenge)
    db.session.commit()
    return challenge


class TestPerformanceDriver001:
    def test_playback_endpoints_return_cache_control_and_server_timing_headers(
        self, client, student_headers, playback_challenge
    ):
        for url in (
            f"/api/challenges/{playback_challenge.id}/playback",
            "/api/challenges/daily/playback",
            "/api/challenges/active",
        ):
            res = client.get(url, headers=student_headers)
            assert res.status_code == 200
            assert "playback-meta;dur=" in res.headers.get("Server-Timing", "")
            cache_ctrl = res.headers.get("Cache-Control", "")
            assert "private" in cache_ctrl
            assert "max-age=60" in cache_ctrl
            assert "stale-while-revalidate=120" in cache_ctrl

            payload = res.get_json()
            if "challenges" in payload:
                assert all("transcript_official" not in item for item in payload["challenges"])
            else:
                assert "transcript_official" not in payload
                assert payload["embed_url"].startswith("https://www.youtube.com/embed/")

    def test_playback_metadata_p90_latency_under_100ms_across_20_requests(
        self, client, student_headers, playback_challenge
    ):
        latencies_ms = []
        for _ in range(20):
            started = time.perf_counter()
            res = client.get(
                f"/api/challenges/{playback_challenge.id}/playback",
                headers=student_headers,
            )
            elapsed_ms = (time.perf_counter() - started) * 1000.0
            assert res.status_code == 200
            latencies_ms.append(elapsed_ms)

        latencies_ms.sort()
        p90_index = max(0, math.ceil(0.90 * len(latencies_ms)) - 1)
        p90_ms = latencies_ms[p90_index]

        # Orçamento estrito para a fatia de API dentro do TTFF total de 1500ms
        assert p90_ms < 100.0, f"Latência p90 de metadados excedeu 100ms: {p90_ms:.2f}ms"
