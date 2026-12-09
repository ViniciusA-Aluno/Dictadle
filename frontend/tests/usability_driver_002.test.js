/**
 * Suíte de Testes de Verificação do Driver Arquitetural DA-USA-I1-002 (SCRUM-19).
 * Atributo de Qualidade: Usabilidade (Feedback visual claro e imediato na correção ortográfica)
 *
 * Cenário Arquitetural:
 *   Fonte: Usuário (estudante de inglês) realizando avaliação de escuta e digitação.
 *   Estímulo: Finaliza o ditado de um vídeo e submete sua resposta para validação.
 *   Artefato: CorrectionFeedbackPanel, DiffFeedbackDisplay e utilitário buildVisualFeedbackSummary.
 *   Resposta: Palavras corretas em verde com checkmark; palavras incorretas em vermelho com ícone 'X'
 *             e grafia correta exibida imediatamente ao lado; omissões com ícone de alerta e borda tracejada,
 *             garantindo independência apenas de cor (acessibilidade para daltonismo).
 *   Critério Gherkin:
 *     Dado que o usuário submeteu uma transcrição com erro ortográfico na palavra "Because"
 *     Quando o sistema retorna a tela de validação
 *     Então a palavra incorreta deve ser exibida em vermelho com um ícone de erro,
 *     exibindo a grafia correta imediatamente acima ou ao lado.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildVisualFeedbackSummary } from '../src/utils/diffUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const panelSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/CorrectionFeedbackPanel.jsx'),
  'utf-8'
);
const diffDisplaySource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/DiffFeedbackDisplay.jsx'),
  'utf-8'
);

describe('Driver Arquitetural DA-USA-I1-002 - Feedback Visual Claro na Correção Ortográfica (SCRUM-19)', () => {
  test('Cenário Gherkin (Because): Erro ortográfico gera ícone X e sugestão correta imediatamente ao lado', () => {
    const diff = [
      { word: 'i', expected: 'i', status: 'correct' },
      { word: 'stayed', expected: 'stayed', status: 'correct' },
      { word: 'becuse', expected: 'because', status: 'incorrect' },
      { word: 'of', expected: 'of', status: 'correct' },
      { word: null, expected: 'rain', status: 'missing' },
    ];

    const summary = buildVisualFeedbackSummary(diff);
    const becauseToken = summary.tokens[2];

    assert.strictEqual(becauseToken.displayWord, 'becuse');
    assert.strictEqual(becauseToken.expectedWord, 'because');
    assert.strictEqual(becauseToken.status, 'incorrect');
    assert.strictEqual(becauseToken.iconType, 'x');
    assert.strictEqual(becauseToken.hasInlineSuggestion, true);
    assert.strictEqual(becauseToken.suggestionText, 'because');
    assert.strictEqual(becauseToken.isExtra, false);

    // Verifica renderização visível imediata ao lado da palavra em vermelho + XCircle em ambos os componentes
    for (const src of [panelSource, diffDisplaySource]) {
      assert.ok(src.includes('<XCircle'));
      assert.ok(src.includes('data-testid="inline-correction-suggestion"'));
      assert.ok(src.includes('<ArrowRight'));
      assert.ok(src.includes('{token.expected}'));
      assert.ok(src.includes('Grafia correta: ${token.expected}'));
    }
  });

  test('Cenário 2 (Daltonismo / Independência de Cor): Iconografia distinta nos tokens e na legenda', () => {
    const diff = [
      { word: 'hello', expected: 'hello', status: 'correct' },
      { word: 'wrold', expected: 'world', status: 'incorrect' },
      { word: null, expected: 'today', status: 'missing' },
    ];

    const summary = buildVisualFeedbackSummary(diff);
    assert.strictEqual(summary.tokens[0].iconType, 'check');
    assert.strictEqual(summary.tokens[1].iconType, 'x');
    assert.strictEqual(summary.tokens[2].iconType, 'alert');

    // Ambos os componentes devem usar CheckCircle2, XCircle e AlertTriangle nos chips e na legenda
    for (const src of [panelSource, diffDisplaySource]) {
      assert.ok(src.includes('<CheckCircle2'));
      assert.ok(src.includes('<XCircle'));
      assert.ok(src.includes('<AlertTriangle'));
      assert.ok(src.includes('line-through'));
      assert.ok(src.includes('border-dashed'));
      assert.ok(src.includes('Legenda visual e iconográfica da correção'));
    }
  });

  test('Cenário 3: Contadores rápidos de compreensão (< 3s), palavras excedentes e submissão 100% perfeita', () => {
    const mixedDiff = [
      { word: 'open', expected: 'open', status: 'correct' },
      { word: 'the', expected: 'the', status: 'correct' },
      { word: 'big', expected: null, status: 'incorrect' },
      { word: 'dor', expected: 'door', status: 'incorrect' },
      { word: null, expected: 'now', status: 'missing' },
    ];

    const mixedSummary = buildVisualFeedbackSummary(mixedDiff);
    assert.deepStrictEqual(mixedSummary.counts, {
      correct: 2,
      incorrect: 1,
      missing: 1,
      extra: 1,
      totalErrors: 3,
    });

    // Palavra excedente (expected: null) não deve renderizar sugestão inline vazia
    const extraToken = mixedSummary.tokens[2];
    assert.strictEqual(extraToken.isExtra, true);
    assert.strictEqual(extraToken.hasInlineSuggestion, false);
    assert.strictEqual(extraToken.suggestionText, null);

    // Submissão 100% perfeita tem 0 erros
    const perfectSummary = buildVisualFeedbackSummary([
      { word: 'great', expected: 'great', status: 'correct' },
      { word: 'job', expected: 'job', status: 'correct' },
    ]);
    assert.strictEqual(perfectSummary.counts.correct, 2);
    assert.strictEqual(perfectSummary.counts.totalErrors, 0);

    // Entrada vazia não falha
    const emptySummary = buildVisualFeedbackSummary([]);
    assert.strictEqual(emptySummary.tokens.length, 0);
    assert.strictEqual(emptySummary.counts.totalErrors, 0);

    // Barra de resumo rápido iconográfico presente no CorrectionFeedbackPanel
    assert.ok(panelSource.includes('Resumo rápido de acertos, erros e omissões'));
    assert.ok(panelSource.includes('buildVisualFeedbackSummary'));
  });
});
