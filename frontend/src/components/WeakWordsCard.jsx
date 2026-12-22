import React from 'react';
import {
  BookOpen,
  Award,
  AlertCircle,
  Loader2,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';

/**
 * WeakWordsCard (SCRUM-119 / SCRUM-210)
 *
 * Exibe o ranking das palavras em inglês mais erradas ou omitidas pelo estudante
 * no Dashboard, com badge de quantidade de erros, detalhamento por tipo de falha
 * e mensagem positiva de vocabulário dominado quando não há erros registrados.
 */
export default function WeakWordsCard({
  weakWords = [],
  isLoading = false,
  error = null,
  onRetry = null,
}) {
  const maxErrors = weakWords.reduce(
    (max, item) => Math.max(max, Number(item.error_count) || 0),
    0
  );

  return (
    <section
      aria-labelledby="weak-words-heading"
      className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5"
    >
      {/* Cabeçalho do Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl">
            <BookOpen className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h3
              id="weak-words-heading"
              className="text-lg font-bold text-slate-800"
            >
              Palavras para Revisar
            </h3>
            <p className="text-xs text-slate-500">
              Ranking das palavras em inglês que você mais errou ou omitiu nos desafios.
            </p>
          </div>
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={isLoading}
            aria-label="Atualizar palavras para revisar"
            className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-semibold rounded-xl transition cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Atualizar</span>
          </button>
        )}
      </div>

      {/* Estado de Carregamento */}
      {isLoading && (
        <div
          role="status"
          className="py-8 flex flex-col items-center justify-center gap-2 text-slate-500"
        >
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" aria-hidden="true" />
          <p className="text-xs font-medium">Carregando ranking de palavras...</p>
        </div>
      )}

      {/* Estado de Erro */}
      {!isLoading && error && (
        <div
          role="alert"
          className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="self-start sm:self-auto px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
            >
              Tentar novamente
            </button>
          )}
        </div>
      )}

      {/* Estado Vazio Positivo (Cenário 2 - Vocabulário Dominado) */}
      {!isLoading && !error && weakWords.length === 0 && (
        <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="p-3 bg-emerald-100 text-emerald-700 rounded-2xl flex-shrink-0">
            <Award className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-emerald-900">
              Vocabulário dominado!
            </h4>
            <p className="text-xs text-emerald-700 mt-0.5">
              Nenhum erro ou omissão registrado até o momento. Continue praticando para manter sua precisão em alta.
            </p>
          </div>
        </div>
      )}

      {/* Ranking de Palavras (Cenário 1) */}
      {!isLoading && !error && weakWords.length > 0 && (
        <ol className="space-y-2.5" aria-label="Ranking de palavras mais erradas ou omitidas">
          {weakWords.map((item, index) => {
            const word = item.word || item.expected_word;
            const errorCount = Number(item.error_count) || 0;
            const incorrectCount = Number(item.incorrect_count) || 0;
            const missingCount = Number(item.missing_count) || 0;
            const widthPercent =
              maxErrors > 0 ? Math.max(12, Math.round((errorCount / maxErrors) * 100)) : 100;
            const isTopThree = index < 3;

            return (
              <li
                key={`${word}-${index}`}
                className="p-3.5 bg-slate-50 hover:bg-slate-100/80 border border-slate-200/80 rounded-2xl transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center flex-shrink-0 ${
                        isTopThree
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      #{index + 1}
                    </span>

                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-800 break-words">
                        {word}
                      </p>
                      {(incorrectCount > 0 || missingCount > 0) && (
                        <p className="text-[11px] text-slate-500">
                          {incorrectCount > 0 && (
                            <span>
                              {incorrectCount}{' '}
                              {incorrectCount === 1 ? 'incorreta' : 'incorretas'}
                            </span>
                          )}
                          {incorrectCount > 0 && missingCount > 0 && <span> · </span>}
                          {missingCount > 0 && (
                            <span>
                              {missingCount}{' '}
                              {missingCount === 1 ? 'omitida' : 'omitidas'}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold flex-shrink-0 ${
                      isTopThree
                        ? 'bg-rose-100 text-rose-700 border border-rose-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {errorCount} {errorCount === 1 ? 'erro' : 'erros'}
                    </span>
                  </span>
                </div>

                {/* Barra de proporção visual */}
                <div
                  className="mt-2.5 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className={`h-full rounded-full transition-all ${
                      isTopThree ? 'bg-rose-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${widthPercent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
