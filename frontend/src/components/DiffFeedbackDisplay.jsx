import React from 'react';
import { CheckCircle2, XCircle, AlertTriangle, ArrowRight, RotateCcw } from 'lucide-react';
import { normalizeWord, computeWordDiff } from '../utils/diffUtils.js';

export { normalizeWord, computeWordDiff };

/**
 * DiffFeedbackDisplay Component (US-92 / SCRUM-148)
 */
export default function DiffFeedbackDisplay({
  tokens = null,
  attempt = '',
  expected = '',
  accuracyPercentage = null,
  wordsCorrect = null,
  wordsTotal = null,
  onReset,
}) {
  // Se os tokens não forem fornecidos prontos pelo backend, calculamos localmente
  const diffTokens = tokens || (attempt && expected ? computeWordDiff(attempt, expected) : []);

  const computedTotal = diffTokens.length;
  const computedCorrect = diffTokens.filter(t => t.status === 'correct').length;
  const finalTotal = wordsTotal !== null ? wordsTotal : computedTotal;
  const finalCorrect = wordsCorrect !== null ? wordsCorrect : computedCorrect;
  const accuracy =
    accuracyPercentage !== null
      ? accuracyPercentage
      : finalTotal > 0
      ? Math.round((finalCorrect / finalTotal) * 100)
      : 0;

  return (
    <div
      className="w-full bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4 animate-fadeIn"
      role="region"
      aria-label="Resultado da avaliação da transcrição"
      aria-live="polite"
      aria-atomic="true"
    >
      {/* Cabeçalho do Feedback */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-2 flex-wrap">
            <span>Resultado da Transcrição</span>
            <span
              className="text-xs px-2 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700"
              aria-label={`Precisão: ${accuracy} por cento`}
            >
              {accuracy}% de precisão
            </span>
            {wordsTotal !== null && wordsCorrect !== null && (
              <span className="text-xs text-slate-500 font-medium">
                ({finalCorrect}/{finalTotal} palavras)
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Compare o que você digitou com o gabarito do áudio
          </p>
        </div>

        {onReset && (
          <button
            type="button"
            onClick={onReset}
            aria-label="Tentar resolver o desafio novamente"
            className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tentar Novamente</span>
          </button>
        )}
      </div>

      {/* Container de Tokens Destacados */}
      <div
        className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap gap-2 items-center min-h-[60px]"
        role="group"
        aria-label="Detalhamento palavra por palavra"
      >
        {diffTokens.map((token, index) => {
          const displayWord = token.word ?? token.text ?? token.expected ?? '';
          const expectedWord = token.expected ?? token.text ?? '';

          if (token.status === 'correct') {
            return (
              <span
                key={index}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-bold bg-emerald-100 text-emerald-950 border-2 border-emerald-700 shadow-xs"
                title="Palavra correta"
                aria-label={`${displayWord} (palavra correta)`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-800" aria-hidden="true" />
                <span>{displayWord}</span>
              </span>
            );
          }

          if (token.status === 'incorrect' || token.status === 'error') {
            const titleText = token.expected
              ? `Palavra incorreta (esperado: "${token.expected}")`
              : 'Palavra incorreta ou excedente';
            const ariaText = token.expected
              ? `${displayWord} (palavra incorreta, esperado: ${token.expected})`
              : `${displayWord} (palavra incorreta)`;
            return (
              <span key={index} className="inline-flex flex-wrap items-center gap-1">
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-bold bg-rose-100 text-rose-950 border-2 border-rose-700 line-through decoration-rose-700 decoration-2 shadow-xs"
                  title={titleText}
                  aria-label={ariaText}
                >
                  <XCircle className="w-3.5 h-3.5 shrink-0 text-rose-800" aria-hidden="true" />
                  <span>{displayWord}</span>
                </span>
                {token.expected && (
                  <span
                    data-testid="inline-correction-suggestion"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs sm:text-sm font-bold bg-emerald-800 text-white border border-emerald-900 shadow-xs"
                    aria-label={`Grafia correta: ${token.expected}`}
                  >
                    <ArrowRight className="w-3 h-3 shrink-0 text-emerald-100" aria-hidden="true" />
                    <span>{token.expected}</span>
                  </span>
                )}
              </span>
            );
          }

          if (token.status === 'missing' || token.status === 'omission') {
            return (
              <span
                key={index}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-bold bg-amber-100 text-amber-950 border-2 border-amber-700 border-dashed shadow-xs"
                title={`Palavra omitida: "${expectedWord}"`}
                aria-label={`${expectedWord} (palavra omitida)`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-800" aria-hidden="true" />
                <span>+{expectedWord}</span>
              </span>
            );
          }

          return (
            <span
              key={index}
              className="text-xs sm:text-sm text-slate-700"
              aria-label={displayWord}
            >
              {displayWord}
            </span>
          );
        })}
      </div>

      {/* Legenda Visual e Iconográfica (DA-USA-I1-002 / Risco 235 - alto contraste e independência de cor) */}
      <div
        className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-slate-800 pt-1"
        aria-label="Legenda visual e iconográfica da correção"
      >
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800 shrink-0" aria-hidden="true" />
          <span>Acerto</span>
        </div>
        <div className="flex items-center gap-1.5">
          <XCircle className="w-3.5 h-3.5 text-rose-800 shrink-0" aria-hidden="true" />
          <span>Erro (grafia correta ao lado)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-800 shrink-0" aria-hidden="true" />
          <span>Omissão</span>
        </div>
      </div>
    </div>
  );
}
