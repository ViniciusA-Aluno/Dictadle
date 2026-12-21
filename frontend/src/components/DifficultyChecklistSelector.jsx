import React from 'react';
import { Sparkles, CheckSquare, Square } from 'lucide-react';
import {
  DIFFICULTY_CRITERIA_CATALOG,
  calculateDifficultyFromCriteria,
} from '../utils/difficultyChecklist';

/**
 * Seletor interativo de Checklist Ponderado de Dificuldade (SCRUM-215 / SCRUM-224).
 * Exibe os 6 critérios pedagógicos com seus pesos e prévia em tempo real
 * da pontuação total e do nível calculado (Nível 1 a Nível 5).
 */
export default function DifficultyChecklistSelector({
  selectedCriteria = [],
  onChange,
  disabled = false,
  idPrefix = 'challenge',
}) {
  const preview = calculateDifficultyFromCriteria(selectedCriteria);

  const handleToggle = (code) => {
    if (disabled) return;
    const exists = selectedCriteria.includes(code);
    const next = exists
      ? selectedCriteria.filter((item) => item !== code)
      : [...selectedCriteria, code];
    onChange(next);
  };

  return (
    <div className="space-y-3" data-testid={`${idPrefix}-difficulty-checklist`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider">
          Checklist de Dificuldade <span className="text-rose-500">*</span>
        </span>
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${preview.badgeClass}`}
          aria-live="polite"
          data-testid={`${idPrefix}-difficulty-preview`}
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          Pontuação: {preview.difficulty_score} pts — Nível {preview.difficulty_level} ({preview.difficulty_label})
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {DIFFICULTY_CRITERIA_CATALOG.map((criterion) => {
          const checked = selectedCriteria.includes(criterion.code);
          const inputId = `${idPrefix}-criterion-${criterion.code}`;
          return (
            <label
              key={criterion.code}
              htmlFor={inputId}
              className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer select-none ${
                checked
                  ? 'bg-indigo-50/70 border-indigo-300 text-indigo-950 shadow-sm'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-white'
              } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                onChange={() => handleToggle(criterion.code)}
                disabled={disabled}
                className="sr-only"
              />
              <span className="mt-0.5 flex-shrink-0 text-indigo-600" aria-hidden="true">
                {checked ? (
                  <CheckSquare className="w-4 h-4" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold leading-tight">{criterion.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold flex-shrink-0 ${
                      checked
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    +{criterion.weight}
                  </span>
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">
                  {criterion.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      <p className="text-[11px] text-slate-500">
        Sem critérios marcados: <strong>Nível 1 (Iniciante)</strong>. O nível (1 a 5) e a faixa legada ({preview.difficulty}) são calculados automaticamente.
      </p>
    </div>
  );
}
