/**
 * Utilitário de telemetria e verificação de desempenho de mídia
 * Driver Arquitetural DA-DES-I2-01 (SCRUM-25):
 * - Tempo até o Primeiro Quadro (TTFF) < 1500ms no percentil 90 (p90)
 * - Zero pausas para buffering nos primeiros 5 segundos (5000ms) após início da reprodução
 */

export const TTFF_P90_BUDGET_MS = 1500;
export const STABLE_PLAYBACK_WINDOW_MS = 5000;
export const MAX_BUFFERING_FIRST_5S = 0;
export const PREBUFFER_READY_FALLBACK_MS = 900;

const youtubeApiReadyListeners = new Set();
let youtubeApiHookInstalled = false;

const MAX_STORED_SAMPLES = 50;
let memorySamples = [];

/**
 * Calcula o percentil pelo método nearest-rank (ex.: p90).
 */
export function calculatePercentile(values, percentile = 90) {
  const valid = (Array.isArray(values) ? values : [])
    .filter((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) return 0;

  const rank = Math.ceil((percentile / 100) * valid.length);
  const index = Math.min(valid.length - 1, Math.max(0, rank - 1));
  return Number(valid[index].toFixed(2));
}

/**
 * Avalia um conjunto de amostras de reprodução contra os critérios do Driver DA-DES-I2-01.
 */
export function evaluateMediaDriverBudget(samples = []) {
  const validSamples = (Array.isArray(samples) ? samples : []).filter(
    (s) => s && typeof s.ttffMs === 'number' && Number.isFinite(s.ttffMs)
  );

  if (validSamples.length === 0) {
    return {
      passed: false,
      sampleCount: 0,
      ttffP90Ms: 0,
      budgetMs: TTFF_P90_BUDGET_MS,
      bufferingViolations: 0,
    };
  }

  const ttffP90Ms = calculatePercentile(
    validSamples.map((s) => s.ttffMs),
    90
  );
  const bufferingViolations = validSamples.filter(
    (s) => (s.bufferingEventsFirst5s || 0) > MAX_BUFFERING_FIRST_5S
  ).length;

  return {
    passed: ttffP90Ms < TTFF_P90_BUDGET_MS && bufferingViolations === 0,
    sampleCount: validSamples.length,
    ttffP90Ms,
    budgetMs: TTFF_P90_BUDGET_MS,
    bufferingViolations,
  };
}

/**
 * Registra uma amostra de TTFF/buffering para auditoria de QA/DevTools/Playwright.
 */
export function recordMediaSample(sample) {
  if (!sample || typeof sample.ttffMs !== 'number' || !Number.isFinite(sample.ttffMs)) {
    return null;
  }

  const normalized = {
    videoId: sample.videoId || null,
    ttffMs: Number(Math.max(0, sample.ttffMs).toFixed(2)),
    bufferingEventsFirst5s: Math.max(0, Number(sample.bufferingEventsFirst5s || 0)),
    withinBudget: sample.ttffMs < TTFF_P90_BUDGET_MS && Number(sample.bufferingEventsFirst5s || 0) === 0,
    timestamp: sample.timestamp || new Date().toISOString(),
  };

  memorySamples = [...memorySamples.slice(-(MAX_STORED_SAMPLES - 1)), normalized];

  if (typeof window !== 'undefined') {
    window.__DICTADLE_MEDIA_METRICS__ = {
      driverId: 'DA-DES-I2-01',
      samples: memorySamples,
      summary: evaluateMediaDriverBudget(memorySamples),
    };
  }

  return normalized;
}

export function getRecordedMediaSamples() {
  return [...memorySamples];
}

export function clearRecordedMediaSamples() {
  memorySamples = [];
  if (typeof window !== 'undefined') {
    delete window.__DICTADLE_MEDIA_METRICS__;
  }
}

/**
 * Pré-carregamento assíncrono e idempotente da YouTube IFrame Player API
 * para reduzir o tempo até o primeiro quadro (TTFF).
 */
export function preloadYouTubeIframeApi() {
  if (typeof document === 'undefined') return false;
  if (typeof window !== 'undefined' && window.YT && typeof window.YT.Player === 'function') {
    return true;
  }
  const existing = document.getElementById('youtube-iframe-api-script');
  if (existing) return true;

  const tag = document.createElement('script');
  tag.id = 'youtube-iframe-api-script';
  tag.src = 'https://www.youtube.com/iframe_api';
  tag.async = true;
  document.head.appendChild(tag);
  return true;
}

/**
 * Inscreve um callback para disparo imediato assim que window.YT.Player estiver disponível
 * (Risco 236: elimina atrasos de polling na inicialização de áudio e vídeo).
 */
export function onYouTubeIframeApiReady(callback) {
  if (typeof callback !== 'function') {
    return () => {};
  }

  preloadYouTubeIframeApi();

  if (typeof window !== 'undefined' && window.YT && typeof window.YT.Player === 'function') {
    callback();
    return () => {};
  }

  youtubeApiReadyListeners.add(callback);

  if (typeof window !== 'undefined' && !youtubeApiHookInstalled) {
    youtubeApiHookInstalled = true;
    const previousHandler =
      typeof window.onYouTubeIframeAPIReady === 'function'
        ? window.onYouTubeIframeAPIReady
        : null;

    window.onYouTubeIframeAPIReady = () => {
      if (previousHandler) {
        try {
          previousHandler();
        } catch {
          // Mantém notificação dos demais listeners mesmo se um handler legado falhar
        }
      }
      const pending = Array.from(youtubeApiReadyListeners);
      youtubeApiReadyListeners.clear();
      for (const listener of pending) {
        try {
          listener();
        } catch {
          // Isola falhas individuais de inicialização
        }
      }
    };
  }

  return () => {
    youtubeApiReadyListeners.delete(callback);
  };
}
