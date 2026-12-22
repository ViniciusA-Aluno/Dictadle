/**
 * Utilitários puros do Catálogo Interativo de Desafios do Estudante (US-105 / SCRUM-227).
 */

export const CATALOG_DEFAULT_PER_PAGE = 12;
export const COMPLETION_ACCURACY_THRESHOLD = 80;
export const CATALOG_SEARCH_DEBOUNCE_MS = 300;

export const CATALOG_DEFAULT_FILTERS = Object.freeze({
  level: 'all',
  accent: 'all',
  status: 'all',
  search: '',
});

export const CATALOG_LEVEL_OPTIONS = Object.freeze([
  { value: 'all', label: 'Todos os níveis' },
  { value: '1', label: 'Nível 1 – Iniciante' },
  { value: '2', label: 'Nível 2 – Básico' },
  { value: '3', label: 'Nível 3 – Intermediário' },
  { value: '4', label: 'Nível 4 – Avançado' },
  { value: '5', label: 'Nível 5 – Fluente' },
]);

export const CATALOG_ACCENT_OPTIONS = Object.freeze([
  { value: 'all', label: 'Todos os sotaques' },
  { value: 'American', label: 'American' },
  { value: 'British', label: 'British' },
  { value: 'Australian', label: 'Australian' },
  { value: 'Canadian', label: 'Canadian' },
  { value: 'Irish', label: 'Irish' },
  { value: 'Scottish', label: 'Scottish' },
  { value: 'Indian', label: 'Indian' },
]);

export const CATALOG_STATUS_OPTIONS = Object.freeze([
  { value: 'all', label: 'Todos os status' },
  { value: 'pending', label: 'Pendentes' },
  { value: 'completed', label: 'Concluídos' },
]);

/**
 * Indica se há ao menos um filtro ativo no catálogo (US-106 / SCRUM-230).
 */
export function hasActiveCatalogFilters(filters = {}) {
  const level = String(filters.level ?? 'all').trim();
  const accent = String(filters.accent ?? 'all').trim();
  const status = String(filters.status ?? 'all').trim();
  const search = String(filters.search ?? '').trim();

  return (
    (level !== '' && level !== 'all') ||
    (accent !== '' && accent !== 'all') ||
    (status !== '' && status !== 'all') ||
    search.length > 0
  );
}

/**
 * Calcula metadados visuais e textuais do selo de status individual do desafio.
 * Regras:
 * - Concluído: is_completed === true (ou best_accuracy >= 80%)
 * - Em progresso: user_attempts_count > 0 e ainda não concluído
 * - Novo: nenhuma tentativa registrada
 */
export function getChallengeProgressBadge(challenge) {
  const attemptsCount = Number(challenge?.user_attempts_count || 0);
  const rawBest = challenge?.best_accuracy;
  const bestAccuracy =
    typeof rawBest === 'number' && Number.isFinite(rawBest)
      ? Math.round(rawBest)
      : null;

  const isCompleted =
    Boolean(challenge?.is_completed) ||
    (bestAccuracy !== null && bestAccuracy >= COMPLETION_ACCURACY_THRESHOLD);

  if (isCompleted) {
    return {
      status: 'completed',
      label: bestAccuracy !== null ? `Concluído • ${bestAccuracy}%` : 'Concluído',
      actionLabel: 'Refazer',
      badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-600',
    };
  }

  if (attemptsCount > 0) {
    return {
      status: 'in_progress',
      label: bestAccuracy !== null ? `Em progresso • ${bestAccuracy}%` : 'Em progresso',
      actionLabel: 'Praticar',
      badgeClass: 'bg-amber-100 text-amber-950 border-amber-600',
    };
  }

  return {
    status: 'new',
    label: 'Novo',
    actionLabel: 'Praticar',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
  };
}

/**
 * Constrói a rota direta de prática para o desafio escolhido no catálogo.
 */
export function buildChallengePracticePath(challengeId) {
  const numericId = Number(challengeId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return '/challenge';
  }
  return `/challenge?challengeId=${numericId}`;
}

/**
 * Monta parâmetros sanitizados de consulta para GET /api/challenges/active
 * incluindo filtros combinados da US-106 (level, difficulty, accent, status, search).
 */
export function buildCatalogQueryParams({
  page = 1,
  perPage = CATALOG_DEFAULT_PER_PAGE,
  level = 'all',
  difficulty = 'all',
  accent = 'all',
  status = 'all',
  search = '',
} = {}) {
  const safePage = Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  const safePerPage =
    Number.isInteger(Number(perPage)) && Number(perPage) > 0
      ? Math.min(50, Number(perPage))
      : CATALOG_DEFAULT_PER_PAGE;

  const params = {
    page: safePage,
    per_page: safePerPage,
  };

  const cleanLevel = String(level ?? 'all').trim();
  if (cleanLevel && cleanLevel !== 'all') {
    params.level = Number(cleanLevel);
  }

  const cleanDifficulty = String(difficulty ?? 'all').trim().toLowerCase();
  if (cleanDifficulty && cleanDifficulty !== 'all') {
    params.difficulty = cleanDifficulty;
  }

  const cleanAccent = String(accent ?? 'all').trim();
  if (cleanAccent && cleanAccent.toLowerCase() !== 'all') {
    params.accent = cleanAccent;
  }

  const cleanStatus = String(status ?? 'all').trim().toLowerCase();
  if (cleanStatus && cleanStatus !== 'all') {
    params.status = cleanStatus;
  }

  const cleanSearch = String(search ?? '').trim();
  if (cleanSearch) {
    params.search = cleanSearch;
  }

  return params;
}

/**
 * Calcula intervalo de itens exibidos na paginação do catálogo.
 */
export function computeCatalogPaginationRange(page, perPage, total) {
  const safeTotal = Math.max(0, Number(total) || 0);
  if (safeTotal === 0) {
    return { start: 0, end: 0, total: 0 };
  }
  const safePage = Math.max(1, Number(page) || 1);
  const safePerPage = Math.max(1, Number(perPage) || CATALOG_DEFAULT_PER_PAGE);
  const start = (safePage - 1) * safePerPage + 1;
  const end = Math.min(safeTotal, safePage * safePerPage);
  return { start, end, total: safeTotal };
}
