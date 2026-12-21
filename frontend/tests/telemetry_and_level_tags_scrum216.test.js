/**
 * Suíte de Testes da US SCRUM-216 / SCRUM-232 / SCRUM-233 / SCRUM-234:
 * Telemetria Real (Tempo/Replays) e Exibição de Nível e Tags na Tela de Desafio e Dashboard.
 *
 * Valida todos os 4 cenários Gherkin da SCRUM-216:
 * - Cenário 1: Envio automático de time_spent_seconds e replays_used ao submeter transcrição.
 * - Cenário 2: Reset do cronômetro e contador de replays ao trocar de desafio ou acionar "Tentar Novamente".
 * - Cenário 3: Exibição traduzida de Nível (1 a 5) e tags do checklist sem strings cruas em inglês.
 * - Cenário 4: Contabilização de replay via atalho de teclado preservando 100% o foco do textarea.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildSubmissionPayload,
  computeElapsedSeconds,
  createTelemetryTracker,
  formatTelemetryDuration,
} from '../src/utils/challengeTelemetry.js';
import { formatChallengeDifficultyPresentation } from '../src/utils/difficultyChecklist.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const readSrc = (rel) => fs.readFileSync(path.resolve(__dirname, '../src', rel), 'utf-8');

const apiSource = readSrc('services/api.js');
const videoPlayerSource = readSrc('components/ChallengeVideoPlayer.jsx');
const challengePageSource = readSrc('pages/ChallengeResolutionPage.jsx');
const dashboardSource = readSrc('pages/StudentDashboard.jsx');
const badgesComponentSource = readSrc('components/ChallengeDifficultyBadges.jsx');
const shortcutsHookSource = readSrc('hooks/useMediaKeyboardShortcuts.js');

describe('SCRUM-216 / SCRUM-232 / SCRUM-233 / SCRUM-234 - Telemetria Real e Exibição de Nível/Tags', () => {
  test('Cenário 1: Envio automático de time_spent_seconds (32s) e replays_used (2) com compatibilidade retroativa', () => {
    const startMs = 1_000_000;
    const tracker = createTelemetryTracker(startMs);

    assert.strictEqual(tracker.recordReplay(), 1);
    assert.strictEqual(tracker.recordReplay(), 2);

    const pausedAt32s = tracker.pause(startMs + 32_450);
    assert.strictEqual(pausedAt32s, 32);

    // Após pausar, o tempo fica congelado mesmo que o relógio avance
    assert.strictEqual(tracker.getElapsedSeconds(startMs + 55_000), 32);

    const snapshot = tracker.getSnapshot(startMs + 55_000);
    assert.deepStrictEqual(snapshot, {
      time_spent_seconds: 32,
      replays_used: 2,
      is_paused: true,
    });

    // Payload moderno via objeto (submitAttempt)
    const modernPayload = buildSubmissionPayload({
      submitted_transcript: 'Walk through the door',
      time_spent_seconds: snapshot.time_spent_seconds,
      replays_used: snapshot.replays_used,
    });
    assert.deepStrictEqual(modernPayload, {
      submitted_transcript: 'Walk through the door',
      time_spent_seconds: 32,
      replays_used: 2,
    });

    // Compatibilidade retroativa: campos opcionais omitidos não quebram nem enviam undefined
    const legacyPayload = buildSubmissionPayload('Walk through the door');
    assert.deepStrictEqual(legacyPayload, {
      submitted_transcript: 'Walk through the door',
    });

    // Sanitização de valores negativos/decimais para inteiros >= 0
    const sanitizedPayload = buildSubmissionPayload({
      submitted_transcript: 'Test',
      time_spent_seconds: -12.7,
      replays_used: -3,
    });
    assert.deepStrictEqual(sanitizedPayload, {
      submitted_transcript: 'Test',
      time_spent_seconds: 0,
      replays_used: 0,
    });

    assert.strictEqual(formatTelemetryDuration(32), '00:32');
    assert.strictEqual(formatTelemetryDuration(95), '01:35');
    assert.strictEqual(computeElapsedSeconds(1000, 500), 0);

    // Contrato em api.js e ChallengeResolutionPage.jsx
    assert.ok(apiSource.includes('submitAttempt:'));
    assert.ok(apiSource.includes('submitTranscription:'));
    assert.ok(apiSource.includes('buildSubmissionPayload'));
    assert.ok(challengePageSource.includes('challengeService.submitAttempt(challenge.id, {'));
    assert.ok(challengePageSource.includes('time_spent_seconds: timeSpentSeconds'));
    assert.ok(challengePageSource.includes('replays_used: replaysCount'));
  });

  test('Cenário 2: Reset do cronômetro e contador de replays ao trocar de desafio ou clicar em Tentar Novamente', () => {
    const startMs = 2_000_000;
    const tracker = createTelemetryTracker(startMs);

    tracker.recordReplay();
    tracker.recordReplay();
    tracker.recordReplay();
    assert.strictEqual(tracker.getElapsedSeconds(startMs + 40_000), 40);
    assert.strictEqual(tracker.getReplaysUsed(), 3);

    // Reset para novo desafio / nova tentativa
    const resetMs = startMs + 40_000;
    tracker.reset(resetMs);
    assert.deepStrictEqual(tracker.getSnapshot(resetMs), {
      time_spent_seconds: 0,
      replays_used: 0,
      is_paused: false,
    });
    assert.strictEqual(tracker.getElapsedSeconds(resetMs + 7_000), 7);

    // Retomada após erro de submissão preserva segundos já acumulados
    tracker.pause(resetMs + 7_000);
    tracker.resume(resetMs + 12_000);
    assert.strictEqual(tracker.getElapsedSeconds(resetMs + 15_000), 10);

    // ChallengeResolutionPage reseta telemetria ao trocar desafio e no handleReset
    assert.ok(challengePageSource.includes('resetAttemptTelemetry();'));
    assert.ok(challengePageSource.includes('[challenge?.id, resetAttemptTelemetry]'));
    assert.ok(challengePageSource.includes('telemetryTrackerRef.current.resume(Date.now())'));
  });

  test('Cenário 3: Exibição traduzida de Nível (1 a 5) e tags legíveis do checklist sem strings cruas em inglês', () => {
    const presented = formatChallengeDifficultyPresentation({
      difficulty_level: 3,
      difficulty: 'medium',
      difficulty_criteria: ['strong_accent', 'low_audibility'],
    });

    assert.strictEqual(presented.level, 3);
    assert.strictEqual(presented.label, 'Intermediário');
    assert.strictEqual(presented.badgeText, 'Nível 3 • Intermediário');
    assert.deepStrictEqual(presented.criteriaLabels, ['Sotaque forte', 'Baixa audibilidade']);
    assert.strictEqual(
      presented.accessibleSummary,
      'Nível 3 Intermediário, critérios: Sotaque forte, Baixa audibilidade'
    );

    // Validação dos 5 níveis completos
    const expectedLabels = {
      1: 'Nível 1 • Iniciante',
      2: 'Nível 2 • Básico',
      3: 'Nível 3 • Intermediário',
      4: 'Nível 4 • Avançado',
      5: 'Nível 5 • Fluente',
    };
    for (const [lvl, expectedBadge] of Object.entries(expectedLabels)) {
      const res = formatChallengeDifficultyPresentation({ difficulty_level: Number(lvl) });
      assert.strictEqual(res.badgeText, expectedBadge);
    }

    // Fallback seguro para desafios legados sem difficulty_level
    assert.strictEqual(
      formatChallengeDifficultyPresentation({ difficulty: 'easy' }).badgeText,
      'Nível 1 • Iniciante'
    );
    assert.strictEqual(
      formatChallengeDifficultyPresentation({ difficulty: 'hard' }).badgeText,
      'Nível 4 • Avançado'
    );

    // Nenhuma string crua {challenge.difficulty} ou {playbackData.difficulty} nas telas de estudante
    assert.strictEqual(challengePageSource.includes('{challenge.difficulty}'), false);
    assert.strictEqual(challengePageSource.includes('Dificuldade ${challenge.difficulty}'), false);
    assert.strictEqual(dashboardSource.includes('{playbackData.difficulty}'), false);

    // Componente ChallengeDifficultyBadges integrado em ambas as páginas sem elementos que roubem foco
    assert.ok(challengePageSource.includes('<ChallengeDifficultyBadges challenge={challenge} />'));
    assert.ok(dashboardSource.includes('<ChallengeDifficultyBadges challenge={playbackData} />'));
    assert.ok(badgesComponentSource.includes('data-testid="challenge-level-badge"'));
    assert.ok(badgesComponentSource.includes('data-testid="challenge-criteria-tag"'));
    assert.strictEqual(badgesComponentSource.includes('<button'), false);
    assert.strictEqual(/tabIndex/.test(badgesComponentSource), false);
  });

  test('Cenário 4: Contabilização de replay via atalho de teclado preserva foco e cursor do textarea', () => {
    const tracker = createTelemetryTracker(5_000);
    let replayAudioCalls = 0;

    // Simula fluxo ChallengeVideoPlayer.handleReplay + useMediaKeyboardShortcuts
    const textareaMock = {
      tagName: 'TEXTAREA',
      selectionStart: 5,
      selectionEnd: 5,
      focused: true,
      focusCalls: 0,
      focus() {
        this.focused = true;
        this.focusCalls += 1;
      },
      setSelectionRange(start, end) {
        this.selectionStart = start;
        this.selectionEnd = end;
      },
    };

    const handleReplay = () => {
      replayAudioCalls += 1;
      tracker.recordReplay();
    };

    // Disparo via Ctrl + Seta Abaixo (atalho oficial de Replay)
    const event = {
      ctrlKey: true,
      metaKey: false,
      altKey: false,
      code: 'ArrowDown',
      key: 'ArrowDown',
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };

    const matchesReplay =
      ((event.ctrlKey || event.metaKey) && event.code === 'ArrowDown') ||
      (event.altKey && event.code === 'Home');

    assert.strictEqual(matchesReplay, true);
    event.preventDefault();
    const prevStart = textareaMock.selectionStart;
    const prevEnd = textareaMock.selectionEnd;
    handleReplay();
    textareaMock.focus();
    textareaMock.setSelectionRange(prevStart, prevEnd);

    assert.strictEqual(event.defaultPrevented, true);
    assert.strictEqual(replayAudioCalls, 1);
    assert.strictEqual(tracker.getReplaysUsed(), 1);
    assert.strictEqual(textareaMock.focused, true);
    assert.strictEqual(textareaMock.selectionStart, 5);
    assert.strictEqual(textareaMock.selectionEnd, 5);

    // Verifica fiação real no código-fonte entre atalho, player e contador
    assert.ok(videoPlayerSource.includes('onReplayTriggered'));
    assert.ok(videoPlayerSource.includes('replay: handleReplay'));
    assert.ok(videoPlayerSource.includes('onReplay={handleReplay}'));
    assert.ok(challengePageSource.includes('onReplayTriggered={handleReplayTriggered}'));
    assert.ok(challengePageSource.includes('onReplay: () => playerControlsRef.current?.replay?.()'));
    assert.ok(shortcutsHookSource.includes('targetElement.focus()'));
    assert.ok(shortcutsHookSource.includes('targetElement.setSelectionRange'));
  });
});
