/**
 * Suíte de Testes da US SCRUM-100 / SCRUM-207 / SCRUM-208 — Histórico de Desafios.
 * Valida contrato de API (attemptService.getMyAttempts), funções puras de formatação,
 * badges de acurácia/dificuldade e paginação (attemptHistory.js), responsividade
 * desktop/mobile (< 768px) sem quebra lateral, estado vazio e ação "Refazer Desafio".
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  HISTORY_DEFAULT_PER_PAGE,
  DIFFICULTY_FILTER_OPTIONS,
  parseUtcDate,
  formatHistoryDate,
  getAccuracyBadgeMeta,
  getDifficultyBadgeMeta,
  computePaginationRange,
} from '../src/utils/attemptHistory.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const apiSource = fs.readFileSync(
  path.resolve(__dirname, '../src/services/api.js'),
  'utf-8'
);
const historyComponentSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/ChallengeHistorySection.jsx'),
  'utf-8'
);
const dashboardSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/StudentDashboard.jsx'),
  'utf-8'
);
const resolutionSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/ChallengeResolutionPage.jsx'),
  'utf-8'
);

describe('SCRUM-100 / SCRUM-207 / SCRUM-208 - Histórico de Desafios no Dashboard', () => {
  test('Serviço API expõe attemptService.getMyAttempts com params preservando getMyAttemptsSummary', () => {
    assert.ok(apiSource.includes("getMyAttemptsSummary: () => api.get('/attempts/me')"));
    assert.ok(apiSource.includes("getMyAttempts: (params = {}) => api.get('/attempts/me', { params })"));
  });

  test('Cenário 3: ChallengeHistorySection renderiza tabela desktop e cards mobile (< 768px) sem quebra lateral', () => {
    assert.ok(historyComponentSource.includes('Histórico de Desafios'));
    assert.ok(historyComponentSource.includes('hidden md:block'));
    assert.ok(historyComponentSource.includes('md:hidden space-y-3'));
    assert.ok(historyComponentSource.includes('break-words'));
    assert.ok(historyComponentSource.includes('min-w-0'));
    assert.ok(historyComponentSource.includes('overflow-hidden'));
  });

  test('ChallengeHistorySection oferece filtro por dificuldade, badges de acurácia, paginação e botão Refazer Desafio', () => {
    assert.ok(historyComponentSource.includes('Filtrar histórico por dificuldade'));
    assert.ok(historyComponentSource.includes('DIFFICULTY_FILTER_OPTIONS'));
    assert.ok(historyComponentSource.includes('getAccuracyBadgeMeta'));
    assert.ok(historyComponentSource.includes('getDifficultyBadgeMeta'));
    assert.ok(historyComponentSource.includes('Refazer Desafio'));
    assert.ok(historyComponentSource.includes('Anterior'));
    assert.ok(historyComponentSource.includes('Próxima'));
    assert.ok(historyComponentSource.includes('Página {page} de {Math.max(pages, 1)}'));
  });

  test('ChallengeHistorySection trata estado vazio (geral e filtrado), carregamento e erro com retry', () => {
    assert.ok(historyComponentSource.includes('Você ainda não possui desafios no histórico.'));
    assert.ok(historyComponentSource.includes('Nenhuma tentativa encontrada para esta dificuldade.'));
    assert.ok(historyComponentSource.includes('role="status"'));
    assert.ok(historyComponentSource.includes('role="alert"'));
    assert.ok(historyComponentSource.includes('Tentar novamente'));
  });

  test('StudentDashboard integra ChallengeHistorySection com paginação, filtro, Refazer Desafio e sync com Limpar Histórico', () => {
    assert.ok(dashboardSource.includes("import ChallengeHistorySection from '../components/ChallengeHistorySection'"));
    assert.ok(dashboardSource.includes('<ChallengeHistorySection'));
    assert.ok(dashboardSource.includes('attemptService.getMyAttempts(params)'));
    assert.ok(dashboardSource.includes('handleHistoryPageChange'));
    assert.ok(dashboardSource.includes('handleHistoryDifficultyChange'));
    assert.ok(dashboardSource.includes('handleRedoChallenge'));
    assert.ok(dashboardSource.includes('/challenge?challengeId='));
    assert.ok(dashboardSource.includes('await fetchChallengeHistory(1, historyDifficulty)'));
    assert.ok(dashboardSource.includes('handleScrollToHistory'));
    assert.ok(dashboardSource.includes('Ver Histórico'));
    assert.strictEqual(dashboardSource.includes('Histórico recente de tentativas'), false);
  });

  test('ChallengeResolutionPage suporta abrir diretamente o desafio escolhido via query param ou state', () => {
    assert.ok(resolutionSource.includes('useSearchParams'));
    assert.ok(resolutionSource.includes("searchParams.get('challengeId')"));
    assert.ok(resolutionSource.includes('location.state?.challengeId'));
    assert.ok(resolutionSource.includes('challengeService.getPlayback(requestedChallengeId)'));
  });
});

describe('Utilitários puros de Histórico de Desafios (attemptHistory.js)', () => {
  test('Constantes padrão e opções de filtro estão configuradas corretamente', () => {
    assert.equal(HISTORY_DEFAULT_PER_PAGE, 10);
    assert.deepEqual(
      DIFFICULTY_FILTER_OPTIONS.map((o) => o.value),
      ['all', 'easy', 'medium', 'hard']
    );
  });

  test('formatHistoryDate interpreta ISO naive como UTC e trata entradas inválidas/vazias', () => {
    const naiveUtc = parseUtcDate('2026-12-10T00:52:00');
    const explicitUtc = parseUtcDate('2026-12-10T00:52:00+00:00');
    assert.ok(naiveUtc);
    assert.equal(naiveUtc.getTime(), explicitUtc.getTime());
    assert.equal(
      formatHistoryDate('2026-12-10T00:52:00'),
      formatHistoryDate('2026-12-10T00:52:00Z')
    );
    assert.match(formatHistoryDate('2026-12-10T00:52:00Z'), /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
    assert.equal(formatHistoryDate(null), '—');
    assert.equal(formatHistoryDate('data-invalida'), '—');
  });

  test('getAccuracyBadgeMeta classifica faixas alta (>=80%), média (50-79%) e baixa (<50%)', () => {
    const high = getAccuracyBadgeMeta(92.5);
    assert.equal(high.level, 'high');
    assert.equal(high.label, '92.5%');
    assert.ok(high.className.includes('emerald'));

    const exactHigh = getAccuracyBadgeMeta(80);
    assert.equal(exactHigh.level, 'high');
    assert.equal(exactHigh.label, '80%');

    const medium = getAccuracyBadgeMeta(64);
    assert.equal(medium.level, 'medium');
    assert.ok(medium.className.includes('amber'));

    const low = getAccuracyBadgeMeta(35);
    assert.equal(low.level, 'low');
    assert.ok(low.className.includes('rose'));

    const invalid = getAccuracyBadgeMeta(null);
    assert.equal(invalid.level, 'low');
    assert.equal(invalid.label, '0%');
  });

  test('getDifficultyBadgeMeta mapeia easy, medium, hard e fallback', () => {
    assert.equal(getDifficultyBadgeMeta('easy').label, 'Fácil');
    assert.equal(getDifficultyBadgeMeta('MEDIUM').label, 'Médio');
    assert.equal(getDifficultyBadgeMeta('hard').label, 'Difícil');
    assert.equal(getDifficultyBadgeMeta('').label, 'N/A');
  });

  test('computePaginationRange calcula corretamente início, fim e total', () => {
    assert.deepEqual(computePaginationRange(1, 10, 15), { start: 1, end: 10, total: 15 });
    assert.deepEqual(computePaginationRange(2, 10, 15), { start: 11, end: 15, total: 15 });
    assert.deepEqual(computePaginationRange(1, 10, 0), { start: 0, end: 0, total: 0 });
  });
});
