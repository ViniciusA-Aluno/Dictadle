/**
 * Suíte de Testes — US-105 / SCRUM-227 / SCRUM-228
 * Catálogo Interativo de Desafios do Estudante com Níveis e Progresso.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATALOG_DEFAULT_PER_PAGE,
  getChallengeProgressBadge,
  buildChallengePracticePath,
  buildCatalogQueryParams,
  computeCatalogPaginationRange,
} from '../src/utils/studentCatalog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const catalogPageSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/StudentCatalogPage.jsx'),
  'utf-8'
);
const catalogCardSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/ChallengeCatalogCard.jsx'),
  'utf-8'
);
const appSource = fs.readFileSync(
  path.resolve(__dirname, '../src/App.jsx'),
  'utf-8'
);
const apiSource = fs.readFileSync(
  path.resolve(__dirname, '../src/services/api.js'),
  'utf-8'
);
const challengePageSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/ChallengeResolutionPage.jsx'),
  'utf-8'
);

describe('US-105 - Utilitários do Catálogo Interativo do Estudante', () => {
  test('getChallengeProgressBadge classifica Concluído (>= 80%), Em progresso (< 80%) e Novo', () => {
    const completed = getChallengeProgressBadge({
      is_completed: true,
      best_accuracy: 92.4,
      user_attempts_count: 2,
    });
    assert.strictEqual(completed.status, 'completed');
    assert.strictEqual(completed.label, 'Concluído • 92%');
    assert.strictEqual(completed.actionLabel, 'Refazer');

    const inProgress = getChallengeProgressBadge({
      is_completed: false,
      best_accuracy: 60.2,
      user_attempts_count: 1,
    });
    assert.strictEqual(inProgress.status, 'in_progress');
    assert.strictEqual(inProgress.label, 'Em progresso • 60%');
    assert.strictEqual(inProgress.actionLabel, 'Praticar');

    const fresh = getChallengeProgressBadge({
      is_completed: false,
      best_accuracy: null,
      user_attempts_count: 0,
    });
    assert.strictEqual(fresh.status, 'new');
    assert.strictEqual(fresh.label, 'Novo');
    assert.strictEqual(fresh.actionLabel, 'Praticar');
  });

  test('buildChallengePracticePath gera rota direta para ChallengeResolutionPage com challengeId', () => {
    assert.strictEqual(buildChallengePracticePath(2), '/challenge?challengeId=2');
    assert.strictEqual(buildChallengePracticePath('15'), '/challenge?challengeId=15');
    assert.strictEqual(buildChallengePracticePath(null), '/challenge');
  });

  test('buildCatalogQueryParams e computeCatalogPaginationRange sanitizam paginação', () => {
    assert.deepStrictEqual(buildCatalogQueryParams(), {
      page: 1,
      per_page: CATALOG_DEFAULT_PER_PAGE,
    });
    assert.deepStrictEqual(buildCatalogQueryParams({ page: 2, perPage: 6 }), {
      page: 2,
      per_page: 6,
    });
    assert.deepStrictEqual(computeCatalogPaginationRange(2, 12, 20), {
      start: 13,
      end: 20,
      total: 20,
    });
    assert.deepStrictEqual(computeCatalogPaginationRange(1, 12, 0), {
      start: 0,
      end: 0,
      total: 0,
    });
  });
});

describe('US-105 - Integração de UI, Rota, Acessibilidade e Navegação do Catálogo', () => {
  test('Rota /catalog registrada em App.jsx e api.js aceita params em getActiveChallenges', () => {
    assert.ok(appSource.includes('path="/catalog"'));
    assert.ok(appSource.includes('StudentCatalogPage'));
    assert.ok(apiSource.includes("getActiveChallenges: (params = {}) => api.get('/challenges/active', { params })"));
  });

  test('ChallengeCatalogCard exibe ChallengeDifficultyBadges, sotaque, duração, status e ação direta', () => {
    assert.ok(catalogCardSource.includes('ChallengeDifficultyBadges'));
    assert.ok(catalogCardSource.includes('data-testid="catalog-status-badge"'));
    assert.ok(catalogCardSource.includes('{challenge.accent}'));
    assert.ok(catalogCardSource.includes('{challenge.duration}s'));
    assert.ok(catalogCardSource.includes('min-h-[44px]'));
    assert.strictEqual(catalogCardSource.includes('transcript_official'), false);
  });

  test('StudentCatalogPage contempla skeleton, erro com Tentar novamente, estado vazio, paginação e acessibilidade', () => {
    assert.ok(catalogPageSource.includes('Pular para o catálogo de desafios'));
    assert.ok(catalogPageSource.includes('role="status"'));
    assert.ok(catalogPageSource.includes('role="alert"'));
    assert.ok(catalogPageSource.includes('Tentar novamente'));
    assert.ok(catalogPageSource.includes('Nenhum desafio ativo disponível no momento'));
    assert.ok(catalogPageSource.includes('Paginação do catálogo'));
    assert.ok(catalogPageSource.includes('buildChallengePracticePath'));
    assert.ok(challengePageSource.includes("navigate('/catalog')"));

    const emojiRegex = /\p{Extended_Pictographic}/u;
    assert.strictEqual(emojiRegex.test(catalogPageSource), false);
    assert.strictEqual(emojiRegex.test(catalogCardSource), false);
  });
});
