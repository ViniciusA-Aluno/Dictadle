import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  TTFF_P90_BUDGET_MS,
  STABLE_PLAYBACK_WINDOW_MS,
  calculatePercentile,
  evaluateMediaDriverBudget,
  recordMediaSample,
  getRecordedMediaSamples,
  clearRecordedMediaSamples,
} from '../src/utils/mediaPerformance.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIR = path.resolve(__dirname, '..');
const SRC_DIR = path.resolve(FRONTEND_DIR, 'src');

test('Driver Arquitetural DA-DES-I2-01 (SCRUM-25) - Carregamento rápido e baixa latência na reprodução', async (t) => {
  await t.test('Orçamentos oficiais do Driver estão configurados corretamente (TTFF p90 < 1500ms, janela 5000ms)', () => {
    assert.equal(TTFF_P90_BUDGET_MS, 1500);
    assert.equal(STABLE_PLAYBACK_WINDOW_MS, 5000);
  });

  await t.test('Cálculo de p90 e aprovação com 20 amostras simuladas em rede 4G (TTFF p90 < 1500ms, 0 buffering)', () => {
    clearRecordedMediaSamples();
    const simulated4GSamples = [
      420, 510, 580, 610, 640, 690, 720, 760, 810, 845,
      890, 920, 960, 1020, 1080, 1140, 1210, 1290, 1380, 1460,
    ];

    for (const ttffMs of simulated4GSamples) {
      recordMediaSample({ videoId: 'dQw4w9WgXcQ', ttffMs, bufferingEventsFirst5s: 0 });
    }

    const recorded = getRecordedMediaSamples();
    assert.equal(recorded.length, 20);

    const p90 = calculatePercentile(simulated4GSamples, 90);
    assert.equal(p90, 1290);

    const evaluation = evaluateMediaDriverBudget(recorded);
    assert.equal(evaluation.passed, true);
    assert.equal(evaluation.ttffP90Ms, 1290);
    assert.equal(evaluation.bufferingViolations, 0);
  });

  await t.test('Detecta violação quando TTFF p90 >= 1500ms ou quando há buffering nos primeiros 5s', () => {
    const slowEvaluation = evaluateMediaDriverBudget([
      { ttffMs: 1200, bufferingEventsFirst5s: 0 },
      { ttffMs: 1650, bufferingEventsFirst5s: 0 },
    ]);
    assert.equal(slowEvaluation.passed, false);
    assert.ok(slowEvaluation.ttffP90Ms >= 1500);

    const bufferingEvaluation = evaluateMediaDriverBudget([
      { ttffMs: 650, bufferingEventsFirst5s: 1 },
      { ttffMs: 700, bufferingEventsFirst5s: 0 },
    ]);
    assert.equal(bufferingEvaluation.passed, false);
    assert.equal(bufferingEvaluation.bufferingViolations, 1);
  });

  await t.test('index.html possui resource hints preconnect e dns-prefetch para CDNs de mídia do YouTube', () => {
    const html = fs.readFileSync(path.join(FRONTEND_DIR, 'index.html'), 'utf8');
    assert.match(html, /rel="preconnect"\s+href="https:\/\/www\.youtube\.com"/);
    assert.match(html, /rel="preconnect"\s+href="https:\/\/www\.youtube-nocookie\.com"/);
    assert.match(html, /rel="preconnect"\s+href="https:\/\/i\.ytimg\.com"/);
    assert.match(html, /rel="preconnect"\s+href="https:\/\/s\.ytimg\.com"/);
    assert.match(html, /rel="dns-prefetch"\s+href="https:\/\/googlevideo\.com"/);
  });

  await t.test('useYouTubeIframe e ChallengeVideoPlayer instrumentam TTFF, buffering nos primeiros 5s e pré-carregamento', () => {
    const hookSrc = fs.readFileSync(path.join(SRC_DIR, 'hooks/useYouTubeIframe.js'), 'utf8');
    const playerSrc = fs.readFileSync(path.join(SRC_DIR, 'components/ChallengeVideoPlayer.jsx'), 'utf8');

    assert.match(hookSrc, /preloadYouTubeIframeApi/);
    assert.match(hookSrc, /recordMediaSample/);
    assert.match(hookSrc, /STABLE_PLAYBACK_WINDOW_MS/);
    assert.match(hookSrc, /bufferingEventsFirst5s/);
    assert.match(playerSrc, /data-ttff-ms/);
    assert.match(playerSrc, /data-buffering-first-5s/);
  });
});
