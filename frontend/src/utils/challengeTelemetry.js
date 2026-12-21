/**
 * Utilitários de telemetria real da sessão de desafio (SCRUM-216 / SCRUM-232).
 *
 * Contabiliza tempo gasto (time_spent_seconds) e quantidade de replays (replays_used),
 * garantindo inteiros não negativos (>= 0), reset limpo entre desafios/tentativas
 * e compatibilidade retroativa no payload de submissão para POST /api/challenges/<id>/submit.
 */

export function sanitizeNonNegativeInt(value) {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return 0;
  }
  return Math.max(0, Math.floor(numeric));
}

export function computeElapsedSeconds(startedAtMs, nowMs = Date.now(), accumulatedSeconds = 0) {
  const safeAccumulated = Math.max(0, Math.floor(Number(accumulatedSeconds) || 0));
  if (!Number.isFinite(startedAtMs) || !Number.isFinite(nowMs)) {
    return safeAccumulated;
  }
  const deltaSeconds = Math.max(0, Math.floor((nowMs - startedAtMs) / 1000));
  return safeAccumulated + deltaSeconds;
}

export function formatTelemetryDuration(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Monta o payload de submissão aceitando tanto assinatura moderna:
 *   buildSubmissionPayload({ submitted_transcript, time_spent_seconds, replays_used })
 * quanto a assinatura legada:
 *   buildSubmissionPayload('texto', { time_spent_seconds, replays_used })
 * mantendo compatibilidade retroativa quando campos opcionais são omitidos.
 */
export function buildSubmissionPayload(submittedTranscriptOrPayload, telemetry = {}) {
  const isObjectPayload =
    submittedTranscriptOrPayload !== null &&
    typeof submittedTranscriptOrPayload === 'object';

  const submittedTranscript = isObjectPayload
    ? submittedTranscriptOrPayload.submitted_transcript
    : submittedTranscriptOrPayload;

  const sourceTelemetry = isObjectPayload
    ? submittedTranscriptOrPayload
    : telemetry || {};

  const payload = {
    submitted_transcript: submittedTranscript,
  };

  const cleanTime = sanitizeNonNegativeInt(sourceTelemetry.time_spent_seconds);
  if (cleanTime !== undefined) {
    payload.time_spent_seconds = cleanTime;
  }

  const cleanReplays = sanitizeNonNegativeInt(sourceTelemetry.replays_used);
  if (cleanReplays !== undefined) {
    payload.replays_used = cleanReplays;
  }

  return payload;
}

/**
 * Máquina de estado pura para rastreamento de cronômetro e replays por tentativa.
 * Permite rastreamento determinístico em UI e testes unitários (SCRUM-216 / SCRUM-234).
 */
export function createTelemetryTracker(initialNowMs = Date.now()) {
  let startedAtMs = initialNowMs;
  let paused = false;
  let frozenSeconds = 0;
  let replaysUsed = 0;

  return {
    reset(nowMs = Date.now()) {
      startedAtMs = nowMs;
      paused = false;
      frozenSeconds = 0;
      replaysUsed = 0;
    },
    recordReplay() {
      replaysUsed += 1;
      return replaysUsed;
    },
    pause(nowMs = Date.now()) {
      if (!paused) {
        frozenSeconds = computeElapsedSeconds(startedAtMs, nowMs);
        paused = true;
      }
      return frozenSeconds;
    },
    resume(nowMs = Date.now()) {
      if (paused) {
        startedAtMs = nowMs - frozenSeconds * 1000;
        paused = false;
      }
    },
    getElapsedSeconds(nowMs = Date.now()) {
      if (paused) {
        return frozenSeconds;
      }
      return computeElapsedSeconds(startedAtMs, nowMs);
    },
    getReplaysUsed() {
      return replaysUsed;
    },
    getSnapshot(nowMs = Date.now()) {
      return {
        time_spent_seconds: paused
          ? frozenSeconds
          : computeElapsedSeconds(startedAtMs, nowMs),
        replays_used: replaysUsed,
        is_paused: paused,
      };
    },
  };
}
