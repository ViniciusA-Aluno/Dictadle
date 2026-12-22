/**
 * Catálogo oficial e motor determinístico de cálculo de dificuldade por checklist ponderado
 * (SCRUM-215 / SCRUM-224).
 *
 * Mantém paridade 1:1 com backend/app/services/difficulty_calculator.py.
 */

export const DIFFICULTY_CRITERIA_CATALOG = [
  {
    code: 'fast_speech',
    label: 'Fala rápida',
    description: 'Velocidade da fala acima do normal (fala rápida)',
    weight: 3,
  },
  {
    code: 'strong_accent',
    label: 'Sotaque forte',
    description: 'Sotaque forte ou regionalismo acentuado',
    weight: 3,
  },
  {
    code: 'low_audibility',
    label: 'Baixa audibilidade',
    description: 'Ruído de fundo, música ou baixa audibilidade',
    weight: 2,
  },
  {
    code: 'slang_connected',
    label: 'Gírias / Connected speech',
    description: 'Uso de gírias, contrações ou connected speech',
    weight: 2,
  },
  {
    code: 'advanced_vocab',
    label: 'Vocabulário avançado',
    description: 'Vocabulário técnico, idiomático ou avançado',
    weight: 2,
  },
  {
    code: 'multiple_speakers',
    label: 'Múltiplos falantes',
    description: 'Múltiplos falantes ou sobreposição de vozes',
    weight: 2,
  },
];

export const CRITERIA_MAP = Object.fromEntries(
  DIFFICULTY_CRITERIA_CATALOG.map((item) => [item.code, item])
);

export const LEVEL_META = {
  1: {
    level: 1,
    label: 'Iniciante',
    legacyDifficulty: 'easy',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  2: {
    level: 2,
    label: 'Básico',
    legacyDifficulty: 'easy',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    dotClass: 'bg-teal-500',
  },
  3: {
    level: 3,
    label: 'Intermediário',
    legacyDifficulty: 'medium',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  4: {
    level: 4,
    label: 'Avançado',
    legacyDifficulty: 'hard',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    dotClass: 'bg-orange-500',
  },
  5: {
    level: 5,
    label: 'Fluente',
    legacyDifficulty: 'hard',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
  },
};

export function scoreToLevel(score) {
  if (score <= 2) return 1;
  if (score <= 5) return 2;
  if (score <= 8) return 3;
  if (score <= 11) return 4;
  return 5;
}

export function calculateDifficultyFromCriteria(selectedCodes = []) {
  const normalizedSet = new Set(
    (Array.isArray(selectedCodes) ? selectedCodes : [])
      .map((c) => (typeof c === 'string' ? c.trim().toLowerCase() : ''))
      .filter((c) => Boolean(CRITERIA_MAP[c]))
  );

  const orderedCriteria = DIFFICULTY_CRITERIA_CATALOG
    .filter((item) => normalizedSet.has(item.code))
    .map((item) => item.code);

  const score = orderedCriteria.reduce(
    (sum, code) => sum + CRITERIA_MAP[code].weight,
    0
  );

  const level = scoreToLevel(score);
  const meta = LEVEL_META[level];

  return {
    difficulty_criteria: orderedCriteria,
    difficulty_score: score,
    difficulty_level: level,
    difficulty_label: meta.label,
    difficulty: meta.legacyDifficulty,
    badgeClass: meta.badgeClass,
    dotClass: meta.dotClass,
  };
}

export function getLevelMeta(level, legacyDifficulty = 'medium') {
  if (level && LEVEL_META[level]) {
    return LEVEL_META[level];
  }
  if (legacyDifficulty === 'easy') return LEVEL_META[1];
  if (legacyDifficulty === 'hard') return LEVEL_META[4];
  return LEVEL_META[3];
}

export function getCriteriaLabels(criteriaCodes = []) {
  if (!Array.isArray(criteriaCodes)) return [];
  return criteriaCodes
    .map((code) => CRITERIA_MAP[code]?.label)
    .filter(Boolean);
}

/**
 * Monta os dados traduzidos e acessíveis de nível (1 a 5) e tags do checklist
 * pedagógico para exibição na tela de desafio e no Dashboard (SCRUM-216 / SCRUM-233).
 */
export function formatChallengeDifficultyPresentation(challenge = {}) {
  const safeChallenge = challenge || {};
  const meta = getLevelMeta(safeChallenge.difficulty_level, safeChallenge.difficulty);
  const label = safeChallenge.difficulty_label || meta.label;
  const badgeText = `Nível ${meta.level} • ${label}`;
  const criteriaLabels = getCriteriaLabels(safeChallenge.difficulty_criteria);
  const accessibleSummary =
    criteriaLabels.length > 0
      ? `Nível ${meta.level} ${label}, critérios: ${criteriaLabels.join(', ')}`
      : `Nível ${meta.level} ${label}`;

  return {
    level: meta.level,
    label,
    badgeText,
    badgeClass: meta.badgeClass,
    dotClass: meta.dotClass,
    criteriaLabels,
    accessibleSummary,
  };
}
