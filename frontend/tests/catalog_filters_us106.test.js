/**
 * Suíte de Testes — US-106 / SCRUM-230 / SCRUM-231
 * Filtros Combinados de Nível, Sotaque, Status e Busca no Catálogo do Estudante.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATALOG_DEFAULT_FILTERS,
  CATALOG_SEARCH_DEBOUNCE_MS,
  CATALOG_LEVEL_OPTIONS,
  CATALOG_STATUS_OPTIONS,
  hasActiveCatalogFilters,
  buildCatalogQueryParams,
} from '../src/utils/studentCatalog.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const filterBarSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/CatalogFilterBar.jsx'),
  'utf-8'
);
const catalogPageSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/StudentCatalogPage.jsx'),
  'utf-8'
);

describe('US-106 - Lógica de Filtros Combinados do Catálogo', () => {
  test('hasActiveCatalogFilters detecta corretamente estado padrão vs filtros ativos', () => {
    assert.strictEqual(hasActiveCatalogFilters(CATALOG_DEFAULT_FILTERS), false);
    assert.strictEqual(hasActiveCatalogFilters({ level: '2', accent: 'all', status: 'all', search: '' }), true);
    assert.strictEqual(hasActiveCatalogFilters({ level: 'all', accent: 'British', status: 'all', search: '' }), true);
    assert.strictEqual(hasActiveCatalogFilters({ level: 'all', accent: 'all', status: 'pending', search: '' }), true);
    assert.strictEqual(hasActiveCatalogFilters({ level: 'all', accent: 'all', status: 'all', search: 'travel' }), true);
    assert.strictEqual(hasActiveCatalogFilters({ level: 'all', accent: 'all', status: 'all', search: '   ' }), false);
  });

  test('buildCatalogQueryParams combina filtros ativos e omite valores padrão (all / vazio)', () => {
    const combined = buildCatalogQueryParams({
      page: 1,
      perPage: 12,
      level: '2',
      accent: 'British',
      status: 'pending',
      search: '  london  ',
    });
    assert.deepStrictEqual(combined, {
      page: 1,
      per_page: 12,
      level: 2,
      accent: 'British',
      status: 'pending',
      search: 'london',
    });

    const defaults = buildCatalogQueryParams({
      page: 1,
      perPage: 12,
      ...CATALOG_DEFAULT_FILTERS,
    });
    assert.deepStrictEqual(defaults, { page: 1, per_page: 12 });
  });

  test('Opções de Nível (1 a 5), Status e debounce de 300ms estão configurados corretamente', () => {
    assert.strictEqual(CATALOG_SEARCH_DEBOUNCE_MS, 300);
    assert.strictEqual(CATALOG_LEVEL_OPTIONS.length, 6); // Todos + Níveis 1..5
    assert.deepStrictEqual(
      CATALOG_STATUS_OPTIONS.map((o) => o.value),
      ['all', 'pending', 'completed']
    );
  });
});

describe('US-106 - UI de Filtros, Debounce, Limpar Filtros e Estado Vazio Contextual', () => {
  test('CatalogFilterBar expõe seletores acessíveis de Nível, Sotaque, Status, Busca e botão Limpar filtros', () => {
    assert.ok(filterBarSource.includes('id="catalog-search-input"'));
    assert.ok(filterBarSource.includes('id="catalog-level-select"'));
    assert.ok(filterBarSource.includes('id="catalog-accent-select"'));
    assert.ok(filterBarSource.includes('id="catalog-status-select"'));
    assert.ok(filterBarSource.includes('data-testid="clear-catalog-filters-btn"'));
    assert.ok(filterBarSource.includes('Limpar filtros'));

    const emojiRegex = /\p{Extended_Pictographic}/u;
    assert.strictEqual(emojiRegex.test(filterBarSource), false);
  });

  test('StudentCatalogPage integra debounce de 300ms, reset de página para 1 e estado vazio contextual', () => {
    assert.ok(catalogPageSource.includes('CatalogFilterBar'));
    assert.ok(catalogPageSource.includes('CATALOG_SEARCH_DEBOUNCE_MS'));
    assert.ok(catalogPageSource.includes('handleClearFilters'));
    assert.ok(catalogPageSource.includes('setPage(1)'));
    assert.ok(catalogPageSource.includes('Nenhum desafio encontrado para estes filtros'));
    assert.ok(catalogPageSource.includes('data-testid={activeFilters ? \'catalog-filtered-empty\' : \'catalog-empty\'}'));
  });
});
