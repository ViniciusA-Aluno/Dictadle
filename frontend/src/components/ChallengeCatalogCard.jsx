import React from 'react';
import {
  CheckCircle2,
  Clock,
  Globe,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import ChallengeDifficultyBadges from './ChallengeDifficultyBadges';
import { getChallengeProgressBadge } from '../utils/studentCatalog';

/**
 * ChallengeCatalogCard (US-105 / SCRUM-227)
 *
 * Card responsivo e acessível de um desafio ativo no Catálogo do Estudante.
 * Exibe título, badge traduzida de nível (1 a 5), tags do checklist ponderado,
 * sotaque, duração em segundos, selo individual de progresso e botão direto para prática.
 */
export default function ChallengeCatalogCard({ challenge, onSelectChallenge }) {
  if (!challenge) return null;

  const progress = getChallengeProgressBadge(challenge);
  const attemptsCount = Number(challenge.user_attempts_count || 0);

  return (
    <article
      data-testid={`catalog-card-${challenge.id}`}
      className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-indigo-300 transition-all p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0"
    >
      <div className="space-y-3 min-w-0">
        {/* Topo: Selo de Status Individual e Duração */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span
            data-testid="catalog-status-badge"
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${progress.badgeClass}`}
          >
            {progress.status === 'completed' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : progress.status === 'in_progress' ? (
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{progress.label}</span>
          </span>

          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
            <Clock className="w-3 h-3 text-slate-500" aria-hidden="true" />
            <span>{challenge.duration}s</span>
          </span>
        </div>

        {/* Título do Desafio */}
        <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug break-words">
          {challenge.title}
        </h3>

        {/* Badges traduzidas de Nível (1 a 5) e Tags do Checklist Ponderado */}
        <ChallengeDifficultyBadges challenge={challenge} showCriteria={true} />

        {/* Metadados secundários: Sotaque e Tentativas */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-1">
          <span className="inline-flex items-center gap-1 font-medium">
            <Globe className="w-3.5 h-3.5 text-indigo-500 shrink-0" aria-hidden="true" />
            <span>{challenge.accent}</span>
          </span>
          {attemptsCount > 0 && (
            <span className="text-slate-500">
              {attemptsCount} {attemptsCount === 1 ? 'tentativa' : 'tentativas'}
            </span>
          )}
        </div>
      </div>

      {/* Rodapé: Ação direta para prática */}
      <div className="pt-3 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onSelectChallenge && onSelectChallenge(challenge.id)}
          aria-label={`${progress.actionLabel} desafio ${challenge.title}`}
          className={`w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
            progress.status === 'completed'
              ? 'bg-slate-100 hover:bg-indigo-50 text-slate-800 hover:text-indigo-700 border border-slate-200'
              : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
          }`}
        >
          {progress.status === 'completed' ? (
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4 shrink-0 fill-current" aria-hidden="true" />
          )}
          <span>{progress.actionLabel}</span>
        </button>
      </div>
    </article>
  );
}
