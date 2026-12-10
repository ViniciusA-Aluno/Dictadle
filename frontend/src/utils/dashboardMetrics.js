/**
 * Utilitários de processamento, formatação e tema ApexCharts para o Dashboard
 * de Métricas do Estudante (SCRUM-99 / SCRUM-203 / SCRUM-204).
 */

export const DIFFICULTY_META = {
  easy: { label: 'Fácil', color: '#10b981' },
  medium: { label: 'Médio', color: '#f59e0b' },
  hard: { label: 'Difícil', color: '#f43f5e' },
};

export const CHART_COLORS = {
  indigo: '#4f46e5',
  indigoLight: '#818cf8',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  sky: '#0ea5e9',
  violet: '#8b5cf6',
  slateText: '#64748b',
  slateGrid: '#e2e8f0',
};

export function formatDifficultyLabel(difficulty) {
  const key = String(difficulty || '').trim().toLowerCase();
  if (DIFFICULTY_META[key]) {
    return DIFFICULTY_META[key].label;
  }
  return key ? key.charAt(0).toUpperCase() + key.slice(1) : 'N/A';
}

export function getDifficultyColor(difficulty) {
  const key = String(difficulty || '').trim().toLowerCase();
  return DIFFICULTY_META[key]?.color || CHART_COLORS.indigo;
}

export function formatDuration(seconds) {
  const numeric = Number(seconds);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return '0s';
  }
  const rounded = Math.round(numeric);
  if (rounded < 60) {
    return `${rounded}s`;
  }
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function formatAccuracy(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return '0%';
  }
  const formatted = numeric.toFixed(1).replace(/\.0$/, '');
  return `${formatted}%`;
}

const NAIVE_ISO_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

export function formatTrendDate(isoString, includeTime = false) {
  if (!isoString) return '—';
  const raw = String(isoString).trim();
  const normalized = NAIVE_ISO_DATETIME_REGEX.test(raw)
    ? `${raw.replace(' ', 'T')}Z`
    : raw;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '—';

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  if (!includeTime) {
    return `${day}/${month}`;
  }
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${day}/${month} ${hours}:${minutes}`;
}

export function computeDerivedMetrics(stats) {
  const totalAttempts = Number(stats?.total_attempts ?? 0);
  const totalReplays = Number(stats?.total_replays_used ?? 0);
  const wordsCorrect = Number(stats?.total_words_correct ?? 0);
  const wordsAttempted = Number(stats?.total_words_attempted ?? 0);

  const averageReplaysPerAttempt =
    totalAttempts > 0 ? Number((totalReplays / totalAttempts).toFixed(1)) : 0;

  const wordAccuracyRate =
    wordsAttempted > 0
      ? Number(((wordsCorrect / wordsAttempted) * 100).toFixed(1))
      : 0;

  return {
    averageReplaysPerAttempt,
    wordAccuracyRate,
    hasData: totalAttempts > 0,
  };
}

export function buildBaseChartOptions(overrides = {}) {
  const {
    chart: chartOverride = {},
    grid: gridOverride = {},
    noData: noDataOverride = {},
    ...restOverrides
  } = overrides;

  return {
    ...restOverrides,
    chart: {
      fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, sans-serif',
      toolbar: {
        show: true,
        tools: {
          download: true,
          selection: false,
          zoom: false,
          zoomin: false,
          zoomout: false,
          pan: false,
          reset: false,
        },
      },
      animations: {
        enabled: true,
        speed: 450,
      },
      ...chartOverride,
    },
    grid: {
      borderColor: CHART_COLORS.slateGrid,
      strokeDashArray: 4,
      ...gridOverride,
    },
    noData: {
      text: 'Sem dados suficientes para exibir o gráfico.',
      align: 'center',
      verticalAlign: 'middle',
      style: {
        color: CHART_COLORS.slateText,
        fontSize: '12px',
      },
      ...noDataOverride,
    },
  };
}
