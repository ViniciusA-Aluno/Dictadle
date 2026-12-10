/**
 * Utilitários puros para formatação, badges e paginação do Histórico de Desafios
 * (SCRUM-100 / SCRUM-207 / SCRUM-208).
 */

export const HISTORY_DEFAULT_PER_PAGE = 10;

export const DIFFICULTY_FILTER_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Médio' },
  { value: 'hard', label: 'Difícil' },
];

const NAIVE_ISO_DATETIME_REGEX = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

export function parseUtcDate(isoString) {
  if (!isoString) return null;
  const raw = String(isoString).trim();
  if (!raw) return null;

  const normalized = NAIVE_ISO_DATETIME_REGEX.test(raw)
    ? `${raw.replace(' ', 'T')}Z`
    : raw;

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatHistoryDate(isoString) {
  const date = parseUtcDate(isoString);
  if (!date) return '—';

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function getAccuracyBadgeMeta(accuracy) {
  const numeric = Number(accuracy);
  const safeValue = Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
  const formatted = `${safeValue.toFixed(1).replace(/\.0$/, '')}%`;

  if (safeValue >= 80) {
    return {
      label: formatted,
      level: 'high',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  if (safeValue >= 50) {
    return {
      label: formatted,
      level: 'medium',
      className: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }

  return {
    label: formatted,
    level: 'low',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  };
}

export function getDifficultyBadgeMeta(difficulty) {
  const key = String(difficulty || '').trim().toLowerCase();

  if (key === 'easy') {
    return {
      label: 'Fácil',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }

  if (key === 'medium') {
    return {
      label: 'Médio',
      className: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }

  if (key === 'hard') {
    return {
      label: 'Difícil',
      className: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }

  return {
    label: key ? key.charAt(0).toUpperCase() + key.slice(1) : 'N/A',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  };
}

export function computePaginationRange(page, perPage, total) {
  const safeTotal = Math.max(0, Number(total) || 0);
  if (safeTotal === 0) {
    return { start: 0, end: 0, total: 0 };
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safePerPage = Math.max(1, Number(perPage) || HISTORY_DEFAULT_PER_PAGE);
  const start = (safePage - 1) * safePerPage + 1;
  const end = Math.min(safePage * safePerPage, safeTotal);

  return {
    start: Math.min(start, safeTotal),
    end,
    total: safeTotal,
  };
}
