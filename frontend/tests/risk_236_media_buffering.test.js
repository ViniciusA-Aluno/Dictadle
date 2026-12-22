/**
 * Suíte de Testes — Mitigação de Risco (SCRUM-236)
 * Otimização do tempo de buffering e inicialização rápida de áudio e vídeo.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PREBUFFER_READY_FALLBACK_MS,
  onYouTubeIframeApiReady,
} from '../src/utils/mediaPerformance.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const hookSource = fs.readFileSync(
  path.resolve(__dirname, '../src/hooks/useYouTubeIframe.js'),
  'utf-8'
);
const challengePageSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/ChallengeResolutionPage.jsx'),
  'utf-8'
);

describe('Mitigação de Risco (SCRUM-236) - Inicialização Rápida e Redução de Buffering', () => {
  test('Fallback de prontidão do player está abaixo de 1000ms (PREBUFFER_READY_FALLBACK_MS)', () => {
    assert.ok(
      PREBUFFER_READY_FALLBACK_MS <= 900,
      `PREBUFFER_READY_FALLBACK_MS deve ser <= 900ms, obtido ${PREBUFFER_READY_FALLBACK_MS}ms`
    );
    assert.ok(hookSource.includes('PREBUFFER_READY_FALLBACK_MS'));
  });

  test('ChallengeResolutionPage pré-carrega a YouTube IFrame API em paralelo ao fetch dos desafios', () => {
    assert.ok(challengePageSource.includes("from '../utils/mediaPerformance'"));
    assert.ok(challengePageSource.includes('preloadYouTubeIframeApi()'));
  });

  test('useYouTubeIframe usa callback onYouTubeIframeApiReady, define origin e evita seekTo redundante após cueVideoById', () => {
    assert.ok(hookSource.includes('onYouTubeIframeApiReady'));
    assert.ok(hookSource.includes('origin:'));
    assert.strictEqual(
      hookSource.includes('setTimeout(checkAndInit, 50)'),
      false,
      'Não deve manter atraso artificial de 50ms antes de iniciar o player'
    );

    const cueBlockMatch = hookSource.match(/cueVideoById\(\{[\s\S]{0,250}setCurrentTime\(startTime\)/);
    assert.ok(cueBlockMatch, 'Bloco cueVideoById deve existir para troca rápida de clipe');
    assert.strictEqual(
      cueBlockMatch[0].includes('seekTo('),
      false,
      'Troca via cueVideoById não deve disparar seekTo redundante que causa re-buffering'
    );
  });

  test('onYouTubeIframeApiReady dispara imediatamente quando window.YT.Player já está carregado', () => {
    const prevWindow = globalThis.window;
    let called = 0;

    globalThis.window = {
      YT: { Player: function MockPlayer() {} },
    };

    try {
      const unsubscribe = onYouTubeIframeApiReady(() => {
        called += 1;
      });
      assert.strictEqual(called, 1);
      assert.strictEqual(typeof unsubscribe, 'function');
    } finally {
      if (prevWindow === undefined) {
        delete globalThis.window;
      } else {
        globalThis.window = prevWindow;
      }
    }
  });
});
