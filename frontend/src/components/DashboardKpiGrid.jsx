import React from 'react';
import { Target, Trophy, Clock, Flame } from 'lucide-react';
import {
  formatAccuracy,
  formatDuration,
  computeDerivedMetrics,
} from '../utils/dashboardMetrics';

export default function DashboardKpiGrid({ stats, isLoading }) {
  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Carregando indicadores de desempenho"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm animate-pulse flex items-center gap-3.5"
          >
            <div className="w-11 h-11 rounded-xl bg-slate-200 flex-shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-5 w-16 bg-slate-200 rounded" />
              <div className="h-2.5 w-28 bg-slate-100 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const derived = computeDerivedMetrics(stats);
  const totalAttempts = stats?.total_attempts ?? 0;
  const uniqueChallenges = stats?.unique_challenges_completed ?? 0;
  const streakDays = stats?.current_streak_days ?? 0;

  const cards = [
    {
      id: 'kpi-accuracy',
      label: 'Acurácia Média',
      value: formatAccuracy(stats?.average_accuracy ?? 0),
      subtitle: `Melhor marca: ${formatAccuracy(stats?.best_accuracy ?? 0)}`,
      icon: Target,
      iconBg: 'bg-emerald-50 text-emerald-600',
    },
    {
      id: 'kpi-challenges',
      label: 'Desafios Concluídos',
      value: String(uniqueChallenges),
      subtitle: `${totalAttempts} ${totalAttempts === 1 ? 'tentativa' : 'tentativas'} no total`,
      icon: Trophy,
      iconBg: 'bg-indigo-50 text-indigo-600',
    },
    {
      id: 'kpi-time',
      label: 'Tempo Médio',
      value: formatDuration(stats?.average_time_seconds ?? 0),
      subtitle: `${derived.averageReplaysPerAttempt} replays/tentativa`,
      icon: Clock,
      iconBg: 'bg-amber-50 text-amber-600',
    },
    {
      id: 'kpi-streak',
      label: 'Sequência de Dias',
      value: `${streakDays} ${streakDays === 1 ? 'dia' : 'dias'}`,
      subtitle:
        streakDays > 0
          ? 'Ofensiva ativa — continue assim!'
          : 'Pratique hoje para iniciar sua ofensiva',
      icon: Flame,
      iconBg: 'bg-rose-50 text-rose-600',
    },
  ];

  return (
    <section
      aria-label="Indicadores principais de desempenho"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <article
            key={card.id}
            data-testid={card.id}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-3.5 hover:border-indigo-200 transition"
          >
            <div className={`p-3 rounded-xl flex-shrink-0 ${card.iconBg}`}>
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 font-medium">{card.label}</p>
              <p className="text-xl font-black text-slate-800 mt-0.5 truncate">
                {card.value}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                {card.subtitle}
              </p>
            </div>
          </article>
        );
      })}
    </section>
  );
}
