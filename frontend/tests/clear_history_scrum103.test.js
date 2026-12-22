/**
 * Suíte de Testes da US SCRUM-103 / SCRUM-213 / SCRUM-214 — Exclusão de Métricas de Histórico.
 * Valida serviço attemptService, modal acessível ClearHistoryModal (confirmação explícita,
 * aviso de Fair Play, fechamento via Cancelar/X/Backdrop/Esc sem disparo de DELETE)
 * e atualização automática dos KPIs e WeakWordsCard no StudentDashboard.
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
const modalSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/ClearHistoryModal.jsx'),
  'utf-8'
);
const dashboardSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/StudentDashboard.jsx'),
  'utf-8'
);

describe('SCRUM-103 / SCRUM-213 / SCRUM-214 - Limpar Histórico e Modal de Confirmação Acessível', () => {
  test('Serviço API expõe attemptService com GET/DELETE /attempts/me e DELETE /attempts/:id', () => {
    assert.ok(apiSource.includes('export const attemptService'));
    assert.ok(apiSource.includes("api.get('/attempts/me')"));
    assert.ok(apiSource.includes("api.delete('/attempts/me')"));
    assert.ok(apiSource.includes('api.delete(`/attempts/${attemptId}`)'));
  });

  test('Cenário 1 (CT-28): ClearHistoryModal informa redefinição pessoal e preservação de ranking e desafios diários', () => {
    assert.ok(modalSource.includes('Limpar Histórico de Métricas'));
    assert.ok(modalSource.includes('indicadores pessoais de estudo serão zerados'));
    assert.ok(modalSource.includes('posição e pontuação no ranking'));
    assert.ok(modalSource.includes('desafios diários já concluídos'));
    assert.ok(modalSource.includes('permanecerão intactos'));
    assert.ok(modalSource.includes('Confirmar Limpeza'));
  });

  test('Cenário 3 (CT-29): ClearHistoryModal suporta WAI-ARIA, Cancelar, botão fechar, clique fora e tecla Escape sem disparar DELETE', () => {
    assert.ok(modalSource.includes('role="dialog"'));
    assert.ok(modalSource.includes('aria-modal="true"'));
    assert.ok(modalSource.includes('aria-labelledby="clear-history-modal-title"'));
    assert.ok(modalSource.includes('aria-describedby="clear-history-modal-description"'));
    assert.ok(modalSource.includes("event.key === 'Escape'"));
    assert.ok(modalSource.includes('Cancelar'));
    assert.ok(modalSource.includes('handleBackdropClick'));
    assert.strictEqual(modalSource.includes('api.delete'), false);
    assert.strictEqual(modalSource.includes('clearMyHistory'), false);
  });

  test('StudentDashboard integra botão Limpar Histórico, modal de confirmação e recarregamento automático de KPIs e WeakWordsCard', () => {
    assert.ok(dashboardSource.includes("import ClearHistoryModal from '../components/ClearHistoryModal'"));
    assert.ok(dashboardSource.includes('Limpar Histórico'));
    assert.ok(dashboardSource.includes('attemptService.clearMyHistory()'));
    assert.ok(dashboardSource.includes('Promise.all([fetchAttemptsSummary(), fetchWeakWords()])'));
    assert.ok(dashboardSource.includes('<ClearHistoryModal'));
  });
});
