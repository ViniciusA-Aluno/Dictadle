/**
 * Suíte de Testes da US SCRUM-99 / SCRUM-203 / SCRUM-204 / SCRUM-205 — Dashboard de Métricas.
 * Valida contrato da API, substituição dos cards estáticos por KPIs reais,
 * integração com ApexCharts (evolução, palavras, dificuldade e sotaque),
 * estados de carregamento/vazio/erro e funções puras de processamento de métricas.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  formatDuration,
  formatAccuracy,
  formatDifficultyLabel,
  getDifficultyColor,
  formatTrendDate,
  computeDerivedMetrics,
  buildBaseChartOptions,
} from '../src/utils/dashboardMetrics.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const packageJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf-8')
);
const apiSource = fs.readFileSync(
  path.resolve(__dirname, '../src/services/api.js'),
  'utf-8'
);
const dashboardSource = fs.readFileSync(
  path.resolve(__dirname, '../src/pages/StudentDashboard.jsx'),
  'utf-8'
);
const kpiGridSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/DashboardKpiGrid.jsx'),
  'utf-8'
);
const chartsSource = fs.readFileSync(
  path.resolve(__dirname, '../src/components/DashboardChartsSection.jsx'),
  'utf-8'
);

describe('SCRUM-99 / SCRUM-203 / SCRUM-204 / SCRUM-205 - Dashboard de Métricas com ApexCharts', () => {
  test('Dependências ApexCharts estão declaradas no package.json', () => {
    assert.ok(packageJson.dependencies.apexcharts);
    assert.ok(packageJson.dependencies['react-apexcharts']);
  });

  test('Serviço API expõe dashboardService.getStats apontando para /dashboard/stats', () => {
    assert.ok(apiSource.includes('export const dashboardService'));
    assert.ok(apiSource.includes("getStats: () => api.get('/dashboard/stats')"));
  });

  test('Cenário 1 (SCRUM-203): StudentDashboard substitui cards estáticos por KPIs reais de /api/dashboard/stats', () => {
    assert.strictEqual(dashboardSource.includes('Nível 1'), false);
    assert.strictEqual(dashboardSource.includes('0 XP'), false);
    assert.ok(dashboardSource.includes('dashboardService.getStats()'));
    assert.ok(dashboardSource.includes('<DashboardKpiGrid'));
    assert.ok(kpiGridSource.includes('Acurácia Média'));
    assert.ok(kpiGridSource.includes('Desafios Concluídos'));
    assert.ok(kpiGridSource.includes('Tempo Médio'));
    assert.ok(kpiGridSource.includes('Sequência de Dias'));
    assert.ok(kpiGridSource.includes('average_accuracy'));
    assert.ok(kpiGridSource.includes('unique_challenges_completed'));
    assert.ok(kpiGridSource.includes('average_time_seconds'));
    assert.ok(kpiGridSource.includes('current_streak_days'));
  });

  test('Cenário 1 (SCRUM-204): DashboardChartsSection renderiza gráficos ApexCharts responsivos para tendência, palavras, dificuldade e sotaque', () => {
    assert.ok(dashboardSource.includes('<DashboardChartsSection'));
    assert.ok(chartsSource.includes("import Chart from 'react-apexcharts'"));
    assert.ok(chartsSource.includes('Evolução da Acurácia'));
    assert.ok(chartsSource.includes('Proporção de Palavras'));
    assert.ok(chartsSource.includes('Desempenho por Dificuldade'));
    assert.ok(chartsSource.includes('Desempenho por Sotaque'));
    assert.ok(chartsSource.includes('recent_trend'));
    assert.ok(chartsSource.includes('by_difficulty'));
    assert.ok(chartsSource.includes('by_accent'));
    assert.ok(chartsSource.includes('type="area"'));
    assert.ok(chartsSource.includes('type="donut"'));
    assert.ok(chartsSource.includes('type="bar"'));
  });

  test('Cenário 2: Estado vazio amigável exibe CTA "Praticar primeiro desafio" redirecionando para /challenge', () => {
    assert.ok(dashboardSource.includes('dashboardStats.total_attempts === 0'));
    assert.ok(dashboardSource.includes('Praticar primeiro desafio'));
    assert.ok(dashboardSource.includes("navigate('/challenge')"));
  });

  test('Cenário 3: Tratamento de erro exibe alerta acessível com botão "Tentar novamente" e skeleton de carregamento', () => {
    assert.ok(dashboardSource.includes('role="alert"'));
    assert.ok(dashboardSource.includes('Tentar novamente'));
    assert.ok(dashboardSource.includes('onClick={fetchDashboardStats}'));
    assert.ok(kpiGridSource.includes('role="status"'));
    assert.ok(chartsSource.includes('role="status"'));
  });

  test('Limpar Histórico sincroniza e recarrega também as estatísticas de /api/dashboard/stats', () => {
    assert.ok(dashboardSource.includes('await fetchDashboardStats()'));
  });
});

describe('Utilitários de processamento de métricas (dashboardMetrics.js)', () => {
  test('formatDuration formata segundos, minutos e entradas nulas/negativas corretamente', () => {
    assert.equal(formatDuration(0), '0s');
    assert.equal(formatDuration(null), '0s');
    assert.equal(formatDuration(-5), '0s');
    assert.equal(formatDuration(45.4), '45s');
    assert.equal(formatDuration(60), '1m');
    assert.equal(formatDuration(95), '1m 35s');
  });

  test('formatAccuracy formata percentuais removendo .0 desnecessário', () => {
    assert.equal(formatAccuracy(100), '100%');
    assert.equal(formatAccuracy(87.5), '87.5%');
    assert.equal(formatAccuracy(null), '0%');
    assert.equal(formatAccuracy(-2), '0%');
  });

  test('formatDifficultyLabel e getDifficultyColor mapeiam níveis pedagógicos', () => {
    assert.equal(formatDifficultyLabel('easy'), 'Fácil');
    assert.equal(formatDifficultyLabel('medium'), 'Médio');
    assert.equal(formatDifficultyLabel('hard'), 'Difícil');
    assert.equal(formatDifficultyLabel('custom'), 'Custom');
    assert.equal(getDifficultyColor('easy'), '#10b981');
    assert.equal(getDifficultyColor('medium'), '#f59e0b');
    assert.equal(getDifficultyColor('hard'), '#f43f5e');
  });

  test('formatTrendDate formata datas ISO e trata valores inválidos', () => {
    assert.equal(formatTrendDate(null), '—');
    assert.equal(formatTrendDate('data-invalida'), '—');
    assert.match(formatTrendDate('2026-12-07T15:30:00Z'), /^\d{2}\/\d{2}$/);
    assert.match(
      formatTrendDate('2026-12-07T15:30:00Z', true),
      /^\d{2}\/\d{2} \d{2}:\d{2}$/
    );
  });

  test('computeDerivedMetrics calcula média de replays e taxa global de palavras sem divisão por zero', () => {
    assert.deepEqual(computeDerivedMetrics({}), {
      averageReplaysPerAttempt: 0,
      wordAccuracyRate: 0,
      hasData: false,
    });

    assert.deepEqual(
      computeDerivedMetrics({
        total_attempts: 4,
        total_replays_used: 10,
        total_words_correct: 30,
        total_words_attempted: 40,
      }),
      {
        averageReplaysPerAttempt: 2.5,
        wordAccuracyRate: 75,
        hasData: true,
      }
    );
  });

  test('buildBaseChartOptions mescla configurações base com overrides do gráfico', () => {
    const opts = buildBaseChartOptions({
      chart: { id: 'test-chart', type: 'bar' },
      colors: ['#4f46e5'],
    });
    assert.equal(opts.chart.id, 'test-chart');
    assert.equal(opts.chart.type, 'bar');
    assert.equal(opts.chart.toolbar.tools.download, true);
    assert.deepEqual(opts.colors, ['#4f46e5']);
  });
});
