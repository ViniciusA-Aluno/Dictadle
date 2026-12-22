/**
 * Suíte de Testes da US SCRUM-119 / SCRUM-210 / SCRUM-211 — Mapeamento de Palavras Erradas.
 * Valida serviço dashboardService, componente WeakWordsCard (ranking com badge de erros,
 * estado vazio positivo de vocabulário dominado, carregamento/erro) e integração no Dashboard.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const apiSource = fs.readFileSync(
  path.resolve(__dirname, '../src/services/api.js'),
  'utf-8'
);
const weakWordsCardSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/WeakWordsCard.jsx'),
  'utf-8'
);
const dashboardSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/StudentDashboard.jsx'),
  'utf-8'
);

describe('SCRUM-119 / SCRUM-210 / SCRUM-211 - Card Palavras para Revisar no Dashboard', () => {
  test('Serviço API expõe dashboardService.getWeakWords apontando para /dashboard/weak-words', () => {
    assert.ok(apiSource.includes('export const dashboardService'));
    assert.ok(apiSource.includes('getWeakWords'));
    assert.ok(apiSource.includes("'/dashboard/weak-words'"));
  });

  test('Cenário 1: WeakWordsCard exibe título "Palavras para Revisar", ranking ordenado e badge de erros', () => {
    assert.ok(weakWordsCardSource.includes('Palavras para Revisar'));
    assert.ok(weakWordsCardSource.includes('<ol'));
    assert.ok(weakWordsCardSource.includes('item.error_count'));
    assert.ok(weakWordsCardSource.includes('incorrect_count'));
    assert.ok(weakWordsCardSource.includes('missing_count'));
    assert.ok(weakWordsCardSource.includes("'erro' : 'erros'"));
  });

  test('Cenário 2: WeakWordsCard exibe mensagem positiva de vocabulário dominado quando lista está vazia', () => {
    assert.ok(weakWordsCardSource.includes('weakWords.length === 0'));
    assert.ok(weakWordsCardSource.includes('Vocabulário dominado!'));
  });

  test('Estados de acessibilidade (carregamento, erro e atualização) presentes em WeakWordsCard', () => {
    assert.ok(weakWordsCardSource.includes('role="status"'));
    assert.ok(weakWordsCardSource.includes('role="alert"'));
    assert.ok(weakWordsCardSource.includes('aria-labelledby="weak-words-heading"'));
    assert.ok(weakWordsCardSource.includes('Tentar novamente'));
  });

  test('StudentDashboard consome dashboardService.getWeakWords e renderiza WeakWordsCard', () => {
    assert.ok(dashboardSource.includes("import WeakWordsCard from '../components/WeakWordsCard'"));
    assert.ok(dashboardSource.includes('dashboardService.getWeakWords'));
    assert.ok(dashboardSource.includes('<WeakWordsCard'));
  });
});
