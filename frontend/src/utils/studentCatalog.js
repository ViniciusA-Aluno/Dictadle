/**
 * Utilitários puros do Catálogo Interativo de Desafios do Estudante (US-105 / SCRUM-227).
 */

export const CATALOG_DEFAULT_PER_PAGE = 12;
export const COMPLETION_ACCURACY_THRESHOLD = 80;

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
 * Monta parâmetros sanitizados de consulta para GET /api/challenges/active.
 */
export function buildCatalogQueryParams({
  page = 1,
  perPage = CATALOG_DEFAULT_PER_PAGE,
} = {}) {
  const safePage = Number.isInteger(Number(page)) && Number(page) > 0 ? Number(page) : 1;
  const safePerPage =
    Number.isInteger(Number(perPage)) && Number(perPage) > 0
      ? Math.min(50, Number(perPage))
      : CATALOG_DEFAULT_PER_PAGE;

  return {
    page: safePage,
    per_page: safePerPage,
  };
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
