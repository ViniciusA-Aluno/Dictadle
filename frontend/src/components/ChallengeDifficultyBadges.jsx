import React from 'react';
import { formatChallengeDifficultyPresentation } from '../utils/difficultyChecklist';

/**
 * ChallengeDifficultyBadges (SCRUM-216 / SCRUM-233)
 *
 * Substitui rótulos crus em inglês (easy/medium/hard) pela badge traduzida de
 * Nível (1 a 5) com cor semântica e tags legíveis dos critérios do checklist
 * ponderado (SCRUM-215), sem elementos focáveis que roubem foco da transcrição.
 */
export default function ChallengeDifficultyBadges({
  challenge,
  showCriteria = true,
  className = '',
}) {
  if (!challenge) return null;

  const {
    badgeText,
    badgeClass,
    dotClass,
    criteriaLabels,
    accessibleSummary,
  } = formatChallengeDifficultyPresentation(challenge);

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${className}`.trim()}
      aria-label={accessibleSummary}
    >
      <span
        data-testid="challenge-level-badge"
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-bold tracking-tight ${badgeClass}`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dotClass}`}
          aria-hidden="true"
        />
        <span>{badgeText}</span>
      </span>

      {showCriteria &&
        criteriaLabels.map((criterionLabel) => (
          <span
            key={criterionLabel}
            data-testid="challenge-criteria-tag"
            className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-medium"
          >
            {criterionLabel}
          </span>
        ))}
    </div>
  );
}
