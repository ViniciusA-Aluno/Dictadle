import React from 'react';
import {
  History,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  RefreshCw,
  Filter,
  Calendar,
  Play,
} from 'lucide-react';
import {
  DIFFICULTY_FILTER_OPTIONS,
  formatHistoryDate,
  getAccuracyBadgeMeta,
  getDifficultyBadgeMeta,
  computePaginationRange,
} from '../utils/attemptHistory';

/**
 * Seção responsiva de Histórico de Desafios do Estudante (SCRUM-100 / SCRUM-207).
 *
 * - Desktop (>= 768px): tabela estruturada com data, título, dificuldade, acurácia e ação "Refazer Desafio".
 * - Mobile (< 768px): cards empilhados sem quebra lateral ou rolagem horizontal.
 * - Paginação sincronizada com GET /api/attempts/me e filtro opcional por dificuldade.
 */
export default function ChallengeHistorySection({
  attempts = [],
  page = 1,
  perPage = 10,
  total = 0,
  pages = 0,
  hasNext = false,
  hasPrev = false,
  difficulty = 'all',
  isLoading = false,
  error = null,
  onPageChange,
  onDifficultyChange,
  onRetry,
  onRedoChallenge,
}) {
  const range = computePaginationRange(page, perPage, total);
  const isFiltered = Boolean(difficulty && difficulty !== 'all');

  return (
    <section
      aria-labelledby="challenge-history-heading"
      className="bg-white p-4 sm:p-6 lg:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5 overflow-hidden"
    >
      {/* Cabeçalho e filtro de dificuldade */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl flex-shrink-0">
            <History className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3
              id="challenge-history-heading"
              className="text-lg font-bold text-slate-800"
            >
              Histórico de Desafios
            </h3>
            <p className="text-xs text-slate-500">
              Consulte suas tentativas anteriores por data, dificuldade e acurácia ou pratique novamente.
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtrar histórico por dificuldade"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-1">
            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Dificuldade:</span>
          </span>
          {DIFFICULTY_FILTER_OPTIONS.map((option) => {
            const isSelected = (difficulty || 'all') === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onDifficultyChange?.(option.value)}
                disabled={isLoading}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition border cursor-pointer disabled:opacity-60 ${
                  isSelected
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Estado de erro */}
      {error && !isLoading && (
        <div
          role="alert"
          className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
            <span className="text-xs font-medium">{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition cursor-pointer flex-shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tentar novamente</span>
            </button>
          )}
        </div>
      )}

      {/* Estado de carregamento */}
      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs"
        >
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" aria-hidden="true" />
          <span>Carregando histórico de desafios...</span>
        </div>
      ) : !error && attempts.length === 0 ? (
        /* Estado vazio */
        <div className="py-8 px-4 bg-slate-50 border border-slate-200/80 rounded-2xl text-center space-y-3">
          <p className="text-sm font-bold text-slate-700">
            {isFiltered
              ? 'Nenhuma tentativa encontrada para esta dificuldade.'
              : 'Você ainda não possui desafios no histórico.'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isFiltered
              ? 'Experimente selecionar outra dificuldade ou visualizar todas as suas tentativas.'
              : 'Complete sua primeira transcrição para acompanhar sua evolução e revisitar desafios anteriores.'}
          </p>
          <div className="pt-1">
            {isFiltered ? (
              <button
                type="button"
                onClick={() => onDifficultyChange?.('all')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <span>Ver todas as dificuldades</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRedoChallenge?.(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-xs"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Praticar agora</span>
              </button>
            )}
          </div>
        </div>
      ) : !error ? (
        <>
          {/* Visão Desktop (>= 768px): Tabela */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th scope="col" className="py-3 px-4">Data</th>
                  <th scope="col" className="py-3 px-4">Desafio</th>
                  <th scope="col" className="py-3 px-4">Dificuldade</th>
                  <th scope="col" className="py-3 px-4">Acurácia</th>
                  <th scope="col" className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {attempts.map((attempt) => {
                  const accuracyMeta = getAccuracyBadgeMeta(attempt.accuracy_percentage);
                  const difficultyMeta = getDifficultyBadgeMeta(attempt.challenge_difficulty);
                  const title = attempt.challenge_title || `Desafio #${attempt.challenge_id}`;

                  return (
                    <tr
                      key={attempt.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap font-medium">
                        {formatHistoryDate(attempt.created_at)}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-bold text-slate-800 truncate" title={title}>
                          {title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {attempt.words_correct ?? 0}/{attempt.words_total ?? 0} palavras corretas
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${difficultyMeta.className}`}
                        >
                          {difficultyMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${accuracyMeta.className}`}
                        >
                          {accuracyMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onRedoChallenge?.(attempt.challenge_id)}
                          aria-label={`Refazer Desafio ${title}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-xl transition cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Refazer Desafio</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Visão Mobile (< 768px): Cards empilhados sem quebra lateral */}
          <ul
            className="md:hidden space-y-3"
            aria-label="Lista de histórico de desafios"
          >
            {attempts.map((attempt) => {
              const accuracyMeta = getAccuracyBadgeMeta(attempt.accuracy_percentage);
              const difficultyMeta = getDifficultyBadgeMeta(attempt.challenge_difficulty);
              const title = attempt.challenge_title || `Desafio #${attempt.challenge_id}`;

              return (
                <li
                  key={attempt.id}
                  className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3 min-w-0"
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-800 break-words">
                        {title}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Calendar className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                        <span>{formatHistoryDate(attempt.created_at)}</span>
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border flex-shrink-0 ${accuracyMeta.className}`}
                    >
                      {accuracyMeta.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${difficultyMeta.className}`}
                    >
                      {difficultyMeta.label}
                    </span>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {attempt.words_correct ?? 0}/{attempt.words_total ?? 0} palavras corretas
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRedoChallenge?.(attempt.challenge_id)}
                    aria-label={`Refazer Desafio ${title}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Refazer Desafio</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Rodapé de Paginação */}
          <nav
            aria-label="Paginação do histórico de desafios"
            className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100"
          >
            <p className="text-xs text-slate-500">
              Exibindo{' '}
              <span className="font-bold text-slate-700">
                {range.start}–{range.end}
              </span>{' '}
              de <span className="font-bold text-slate-700">{range.total}</span>{' '}
              {range.total === 1 ? 'tentativa' : 'tentativas'}
            </p>

            <div className="flex items-center justify-between sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => onPageChange?.(page - 1)}
                disabled={!hasPrev || isLoading}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Anterior</span>
              </button>

              <span className="text-xs font-semibold text-slate-600 px-2 whitespace-nowrap">
                Página {page} de {Math.max(pages, 1)}
              </span>

              <button
                type="button"
                onClick={() => onPageChange?.(page + 1)}
                disabled={!hasNext || isLoading}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <span>Próxima</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </nav>
        </>
      ) : null}
    </section>
  );
}
