"""
Suíte de Testes de Verificação do Driver Arquitetural DA-DES-DEV-002 (SCRUM-26).
Atributo de Qualidade: Desempenho
Título: Feedback de correção de texto instantâneo

Cenário Arquitetural:
  Fonte do estímulo: Usuário realizando exercício.
  Estímulo: O usuário finaliza a digitação de uma frase de até 50 palavras e clica em submeter / Enter.
  Artefato: Módulo de validação de texto e endpoint POST /api/challenges/<id>/submit.
  Medida da resposta: Latência total de requisição, processamento e preparação da resposta
                      estritamente inferior a 300 milissegundos (com algoritmo < 50ms).
"""
import math
import time
import pytest
from app.extensions import db
from app.models.challenge import Challenge
from app.services.token_service import TokenService

DA_DES_DEV_002_BUDGET_MS = 300.0
ALGO_BUDGET_MS = 50.0


def _percentile(values, p):
    if not values:
        return 0.0
    ordered = sorted(values)
    k = (len(ordered) - 1) * (p / 100.0)
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return ordered[int(k)]
    return ordered[int(f)] * (c - k) + ordered[int(c)] * (k - f)


@pytest.fixture
def student_headers(sample_user):
    token = TokenService.generate_access_token(sample_user.id, sample_user.role)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def fifty_word_challenge(app):
    # Exatamente 50 palavras em inglês (cenário arquitetural DA-DES-DEV-002)
    transcript_50 = (
        "When practicing real spoken English every morning students quickly notice "
        "that native speakers link sounds drop weak syllables and speak rapidly during "
        "everyday conversations so listening closely to authentic video clips helps "
        "train the ear improve spelling accuracy build confidence and understand "
        "natural accents without relying on slow studio recordings"
    )
    assert len(transcript_50.split()) == 50
    challenge = Challenge(
        title="DA-DES-DEV-002 - 50 Word Listening Clip",
        video_url="https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        youtube_video_id="dQw4w9WgXcQ",
        start_time_seconds=0,
        end_time_seconds=15,
        difficulty="hard",
        accent="American",
        transcript_official=transcript_50,
        is_active=True,
    )
    db.session.add(challenge)
    db.session.commit()
    return challenge


class TestPerformanceDriver002:
    """Valida latência estrita < 300ms e telemetria Server-Timing do Driver DA-DES-DEV-002."""

    def test_da_des_002_fifty_word_submission_returns_diff_and_telemetry_under_300ms(
        self, client, student_headers, fifty_word_challenge
    ):
        # Submissão de ~50 palavras contendo erros ortográficos e omissões realistas
        submitted_50 = (
            "When practicing real spoken English every morning students quikly notice "
            "that native speakers link sounds drop weak sylables and speak rapidly during "
            "everyday conversations so listening closely to authentic video clips helps "
            "train the ear improve speling accuracy build confidence understand "
            "natural accents without relying on slow studio recordngs"
        )

        start = time.perf_counter()
        response = client.post(
            f"/api/challenges/{fifty_word_challenge.id}/submit",
            json={"submitted_transcript": submitted_50},
            headers=student_headers,
        )
        wall_ms = (time.perf_counter() - start) * 1000.0

        assert response.status_code == 200
        assert "Server-Timing" in response.headers
        assert "diff;dur=" in response.headers["Server-Timing"]
        assert "total;dur=" in response.headers["Server-Timing"]
        assert "X-Response-Time-Ms" in response.headers

        header_total_ms = float(response.headers["X-Response-Time-Ms"])
        data = response.get_json()

        assert data["words_total"] == 50
        assert isinstance(data["diff"], list) and len(data["diff"]) >= 50
        assert data["execution_time_ms"] < ALGO_BUDGET_MS
        assert data["total_processing_time_ms"] < DA_DES_DEV_002_BUDGET_MS
        assert header_total_ms < DA_DES_DEV_002_BUDGET_MS
        assert wall_ms < DA_DES_DEV_002_BUDGET_MS

    def test_da_des_002_load_burst_fifty_word_sentences_p95_and_max_under_300ms(
        self, client, student_headers, fifty_word_challenge
    ):
        submitted_50 = (
            "When practicing real spoken English every morning students quikly notice "
            "that native speakers link sounds drop weak syllables and speak rapidly during "
            "everyday conversations so listening closely to authentic video clips helps "
            "train the ear improve spelling acuracy build confidence and understand "
            "natural accents without relying on slow studio recordings"
        )

        wall_latencies_ms = []
        algo_latencies_ms = []
        server_latencies_ms = []

        for _ in range(30):
            start = time.perf_counter()
            res = client.post(
                f"/api/challenges/{fifty_word_challenge.id}/submit",
                json={"submitted_transcript": submitted_50},
                headers=student_headers,
            )
            wall_ms = (time.perf_counter() - start) * 1000.0
            assert res.status_code == 200
            payload = res.get_json()
            wall_latencies_ms.append(wall_ms)
            algo_latencies_ms.append(payload["execution_time_ms"])
            server_latencies_ms.append(payload["total_processing_time_ms"])

        p95_wall = _percentile(wall_latencies_ms, 95)
        p95_server = _percentile(server_latencies_ms, 95)
        p95_algo = _percentile(algo_latencies_ms, 95)

        assert p95_algo < ALGO_BUDGET_MS, f"p95 algoritmo excedeu 50ms: {p95_algo:.2f}ms"
        assert p95_server < DA_DES_DEV_002_BUDGET_MS, f"p95 servidor excedeu 300ms: {p95_server:.2f}ms"
        assert p95_wall < DA_DES_DEV_002_BUDGET_MS, f"p95 wall-clock excedeu 300ms: {p95_wall:.2f}ms"
        assert max(wall_latencies_ms) < DA_DES_DEV_002_BUDGET_MS

    def test_da_des_002_exact_fifty_word_fast_path_ultra_low_latency(
        self, client, student_headers, fifty_word_challenge
    ):
        start = time.perf_counter()
        res = client.post(
            f"/api/challenges/{fifty_word_challenge.id}/submit",
            json={"submitted_transcript": fifty_word_challenge.transcript_official},
            headers=student_headers,
        )
        wall_ms = (time.perf_counter() - start) * 1000.0

        assert res.status_code == 200
        data = res.get_json()
        assert data["is_perfect"] is True
        assert data["accuracy_percentage"] == 100.0
        assert data["execution_time_ms"] < 15.0
        assert data["total_processing_time_ms"] < DA_DES_DEV_002_BUDGET_MS
        assert wall_ms < DA_DES_DEV_002_BUDGET_MS
