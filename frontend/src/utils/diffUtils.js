/**
 * Função utilitária para normalizar palavras (remover pontuação e caixa baixa)
 */
export const normalizeWord = (word) => {
  return word.replace(/[.,/#!$%^&*;:{}=\-_`~()?"']/g, '').trim().toLowerCase();
};

/**
 * Algoritmo de comparação (diff) palavra a palavra
 * Suporta o Cenário 5 do BDD da US-92:
 * Tentativa: "Hey boys how going"
 * Gabarito: "Hey guys, how is it going?"
 * Acertos: "Hey", "how", "going" (verde)
 * Erro: "boys" (vermelho)
 * Omissão: "guys", "is", "it" (amarelo)
 */
export const computeWordDiff = (attempt = '', solution = '') => {
  const attemptTokens = attempt.trim().split(/\s+/).filter(Boolean);
  const solutionTokens = solution.trim().split(/\s+/).filter(Boolean);

  const normalizedSolution = solutionTokens.map(w => normalizeWord(w));
  const normalizedAttempt = attemptTokens.map(w => normalizeWord(w));

  const items = [];
  let sIdx = 0;

  for (let aIdx = 0; aIdx < attemptTokens.length; aIdx++) {
    const rawWord = attemptTokens[aIdx];
    const normWord = normalizedAttempt[aIdx];

    // Procura se essa palavra da tentativa existe nas posições subsequentes da solução
    const foundIdx = normalizedSolution.indexOf(normWord, sIdx);

    if (foundIdx !== -1) {
      // Palavras da solução puladas entre sIdx e foundIdx são omissões
      while (sIdx < foundIdx) {
        items.push({
          text: solutionTokens[sIdx],
          status: 'omission', // Amarelo
        });
        sIdx++;
      }
      // Palavra atual é um acerto
      items.push({
        text: rawWord,
        status: 'correct', // Verde
      });
      sIdx++;
    } else {
      // Palavra não encontrada no gabarito
      items.push({
        text: rawWord,
        status: 'error', // Vermelho
      });
    }
  }

  // Qualquer palavra restante na solução não coberta na tentativa é omissão
  while (sIdx < solutionTokens.length) {
    items.push({
      text: solutionTokens[sIdx],
      status: 'omission',
    });
    sIdx++;
  }

  return items;
};

/**
 * Driver Arquitetural DA-USA-I1-002 (SCRUM-19):
 * Constrói metadados visuais e iconográficos (independentes apenas de cor,
 * atendendo usuários com daltonismo) além dos contadores rápidos de diagnóstico
 * para compreensão imediata (< 3s) na correção ortográfica.
 */
export const buildVisualFeedbackSummary = (tokens = []) => {
  const safeTokens = Array.isArray(tokens) ? tokens : [];

  let correctCount = 0;
  let incorrectCount = 0;
  let missingCount = 0;
  let extraCount = 0;

  const annotatedTokens = safeTokens.map((token) => {
    const rawStatus = token?.status || 'correct';
    const word = token?.word ?? token?.text ?? null;
    const expected = token?.expected ?? null;

    if (rawStatus === 'correct') {
      correctCount += 1;
      return {
        displayWord: word ?? expected ?? '',
        expectedWord: expected ?? word ?? '',
        status: 'correct',
        iconType: 'check',
        hasInlineSuggestion: false,
        suggestionText: null,
        isExtra: false,
      };
    }

    if (rawStatus === 'missing' || rawStatus === 'omission') {
      missingCount += 1;
      const missingWord = expected ?? word ?? '';
      return {
        displayWord: missingWord,
        expectedWord: missingWord,
        status: 'missing',
        iconType: 'alert',
        hasInlineSuggestion: false,
        suggestionText: null,
        isExtra: false,
      };
    }

    const isExtra = token?.is_extra ?? (expected === null || expected === undefined || expected === '');
    if (isExtra) {
      extraCount += 1;
    } else {
      incorrectCount += 1;
    }

    return {
      displayWord: word ?? '',
      expectedWord: isExtra ? null : expected,
      status: 'incorrect',
      iconType: 'x',
      hasInlineSuggestion: !isExtra && Boolean(expected),
      suggestionText: !isExtra && expected ? expected : null,
      isExtra,
    };
  });

  return {
    tokens: annotatedTokens,
    counts: {
      correct: correctCount,
      incorrect: incorrectCount,
      missing: missingCount,
      extra: extraCount,
      totalErrors: incorrectCount + missingCount + extraCount,
    },
  };
};

/**
 * Driver Arquitetural DA-DES-DEV-002 (SCRUM-26):
 * Orçamento estrito de latência ponta a ponta (< 300ms) para requisição,
 * processamento e pintura visual do feedback de correção na tela.
 */
export const PERFORMANCE_BUDGET_MS = 300;

export const evaluateFeedbackLatency = (
  startMs,
  endMs,
  budgetMs = PERFORMANCE_BUDGET_MS
) => {
  const safeStart = Number.isFinite(startMs) ? startMs : 0;
  const safeEnd = Number.isFinite(endMs) ? endMs : safeStart;
  const elapsedMs = Number(Math.max(0, safeEnd - safeStart).toFixed(2));
  return {
    elapsedMs,
    budgetMs,
    withinBudget: elapsedMs < budgetMs,
  };
};
