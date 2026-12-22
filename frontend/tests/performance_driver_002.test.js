/**
 * Suíte de Testes de Verificação do Driver Arquitetural DA-DES-DEV-002 (SCRUM-26).
 * Atributo de Qualidade: Desempenho (Feedback de correção de texto instantâneo < 300ms)
 *
 * Critério de Aceite (Gherkin):
 *   Dado que o usuário terminou a frase (até 50 palavras)
 *   Quando ele pressiona a tecla Enter
 *   Então as marcações coloridas corrigindo o texto devem aparecer na tela em menos de 300 ms.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import {
  computeWordDiff,
  buildVisualFeedbackSummary,
  evaluateFeedbackLatency,
  PERFORMANCE_BUDGET_MS,
} from '../src/utils/diffUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const answerInputSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/AnswerInputBox.jsx'),
  'utf-8'
);
const challengePageSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/ChallengeResolutionPage.jsx'),
  'utf-8'
);
const feedbackPanelSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/CorrectionFeedbackPanel.jsx'),
  'utf-8'
);

describe('Driver Arquitetural DA-DES-DEV-002 - Feedback Instantâneo < 300ms (SCRUM-26)', () => {
  test('Cenário Gherkin: Tecla Enter dispara submissão imediata e página mede latência até a pintura do frame', () => {
    // Tecla Enter (sem Shift) e Ctrl+Enter submetem imediatamente no AnswerInputBox
    assert.ok(answerInputSource.includes("e.key === 'Enter' && !e.shiftKey"));
    assert.ok(answerInputSource.includes('handleSubmit()'));

    // Instrumentação ponta a ponta compatível com Chrome DevTools Performance
    assert.ok(challengePageSource.includes("performance.mark('dictadle:submit-start')"));
    assert.ok(challengePageSource.includes("performance.mark('dictadle:feedback-painted')"));
    assert.ok(challengePageSource.includes("'dictadle:correction-feedback'"));
    assert.ok(challengePageSource.includes('requestAnimationFrame'));
    assert.ok(challengePageSource.includes('feedbackLatencyMs={correctionResult?.feedback_latency_ms ?? null}'));

    // Renderização memoizada para evitar retrabalho durante pintura e interação de tooltips
    assert.ok(feedbackPanelSource.includes('export default memo(CorrectionFeedbackPanel)'));
    assert.ok(feedbackPanelSource.includes('useMemo'));
    assert.ok(feedbackPanelSource.includes('data-latency-ms'));
    assert.ok(feedbackPanelSource.includes('data-testid="feedback-latency-badge"'));
  });

  test('Cenário 2 (Benchmark 50 palavras): Cálculo visual de diff e sumário executa muito abaixo do orçamento de 300ms', () => {
    const official50 =
      'When practicing real spoken English every morning students quickly notice ' +
      'that native speakers link sounds drop weak syllables and speak rapidly during ' +
      'everyday conversations so listening closely to authentic video clips helps ' +
      'train the ear improve spelling accuracy build confidence and understand ' +
      'natural accents without relying on slow studio recordings';

    const submitted50 =
      'When practicing real spoken English every morning students quikly notice ' +
      'that native speakers link sounds drop weak sylables and speak rapidly during ' +
      'everyday conversations so listening closely to authentic video clips helps ' +
      'train the ear improve speling accuracy build confidence understand ' +
      'natural accents without relying on slow studio recordngs';

    assert.strictEqual(official50.split(/\s+/).length, 50);

    const durationsMs = [];
    for (let i = 0; i < 100; i += 1) {
      const start = performance.now();
      const diff = computeWordDiff(submitted50, official50);
      const summary = buildVisualFeedbackSummary(diff);
      const elapsed = performance.now() - start;
      durationsMs.push(elapsed);
      assert.ok(summary.tokens.length >= 49);
      assert.ok(summary.counts.totalErrors > 0);
    }

    const sorted = [...durationsMs].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    const maxMs = sorted[sorted.length - 1];

    // Processamento frontend deve consumir pequena fração (< 50ms) do orçamento total de 300ms
    assert.ok(p95 < 50, `p95 de processamento visual excedeu 50ms: ${p95.toFixed(2)}ms`);
    assert.ok(maxMs < PERFORMANCE_BUDGET_MS, `Latência máxima excedeu 300ms: ${maxMs.toFixed(2)}ms`);
  });

  test('Cenário 3: Contrato evaluateFeedbackLatency valida limite estrito < 300ms', () => {
    assert.strictEqual(PERFORMANCE_BUDGET_MS, 300);

    const fast = evaluateFeedbackLatency(100, 245.5);
    assert.strictEqual(fast.elapsedMs, 145.5);
    assert.strictEqual(fast.budgetMs, 300);
    assert.strictEqual(fast.withinBudget, true);

    // Estrito: 300ms exatos já viola (< 300ms)
    const boundary = evaluateFeedbackLatency(100, 400);
    assert.strictEqual(boundary.elapsedMs, 300);
    assert.strictEqual(boundary.withinBudget, false);

    const slow = evaluateFeedbackLatency(100, 450.25);
    assert.strictEqual(slow.elapsedMs, 350.25);
    assert.strictEqual(slow.withinBudget, false);
  });
});
