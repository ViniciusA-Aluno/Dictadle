import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  Settings,
  LogOut,
  Sparkles,
  Loader2,
  AlertCircle,
  RefreshCw,
  Compass,
  ChevronLeft,
  ChevronRight,
  Clock,
  RotateCcw,
  CheckCircle2,
  X,
  LayoutGrid,
} from 'lucide-react';
import DictadleLogo from '../components/DictadleLogo';
import AnswerInputBox from '../components/AnswerInputBox';
import CorrectionFeedbackPanel from '../components/CorrectionFeedbackPanel';
import ChallengeVideoPlayer from '../components/ChallengeVideoPlayer';
import ChallengeDifficultyBadges from '../components/ChallengeDifficultyBadges';
import { challengeService } from '../services/api';
import { evaluateFeedbackLatency } from '../utils/diffUtils.js';
import { formatChallengeDifficultyPresentation } from '../utils/difficultyChecklist';
import {
  createTelemetryTracker,
  formatTelemetryDuration,
} from '../utils/challengeTelemetry';
import { useMediaKeyboardShortcuts } from '../hooks/useMediaKeyboardShortcuts';
import { preloadYouTubeIframeApi } from '../utils/mediaPerformance';

// SCRUM-191: Cache em memória para transições instantâneas entre rotas (evita recarregamento ao voltar de Configurações)
let challengesMemoryCache = null;
let currentChallengeIndexCache = 0;

/**
 * Invalida e limpa o cache em memória de desafios (SCRUM-191).
 * Essencial para evitar a persistência de dados obsoletos ao realizar logout,
 * alternar contas ou após modificações de desafios no painel administrativo em navegação SPA.
 */
export function clearChallengesMemoryCache() {
  challengesMemoryCache = null;
  currentChallengeIndexCache = 0;
}

export function getChallengesMemoryCache() {
  return challengesMemoryCache;
}

export function getCurrentChallengeIndexCache() {
  return currentChallengeIndexCache;
}

export function setChallengesMemoryCacheForTest(cache, index = 0) {
  challengesMemoryCache = cache;
  currentChallengeIndexCache = index;
}

// Invalidação via evento customizado no browser para cenários desacoplados
if (typeof window !== 'undefined') {
  window.addEventListener('dictadle:clear-challenges-cache', clearChallengesMemoryCache);
}

/**
 * ChallengeResolutionPage (US-92 / US-107 / SCRUM-149 / SCRUM-150 / SCRUM-20)
 * 
 * Tela principal de prática do estudante com integração do YouTube Embed Player,
 * contenção estrita do recorte de áudio, controles customizados, navegação entre desafios e atalhos (Driver 003).
 */
export default function ChallengeResolutionPage({ currentUser, onNavigateToSettings, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const rawRequestedChallengeId =
    searchParams.get('challengeId') || location.state?.challengeId;
  const requestedChallengeId = rawRequestedChallengeId
    ? Number(rawRequestedChallengeId)
    : null;

  const [challengesList, setChallengesList] = useState(challengesMemoryCache || []);
  const [currentIndex, setCurrentIndex] = useState(currentChallengeIndexCache || 0);
  const [challenge, setChallenge] = useState(
    challengesMemoryCache ? challengesMemoryCache[currentChallengeIndexCache] || challengesMemoryCache[0] : null
  );
  const [isLoadingChallenge, setIsLoadingChallenge] = useState(!challengesMemoryCache);
  const [challengeError, setChallengeError] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedAnswer, setSubmittedAnswer] = useState(null);
  const [officialTranscript, setOfficialTranscript] = useState(null);
  const [correctionResult, setCorrectionResult] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccessNotice, setSubmitSuccessNotice] = useState(null);
  const [submissionSeq, setSubmissionSeq] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [replaysUsed, setReplaysUsed] = useState(0);

  const playerControlsRef = useRef(null);
  const answerTextareaRef = useRef(null);
  const feedbackSectionRef = useRef(null);
  const successNoticeTimerRef = useRef(null);
  const isSubmittingRef = useRef(false);
  const telemetryTrackerRef = useRef(createTelemetryTracker(Date.now()));

  const clearSubmitSuccessNotice = useCallback(() => {
    if (successNoticeTimerRef.current) {
      window.clearTimeout(successNoticeTimerRef.current);
      successNoticeTimerRef.current = null;
    }
    setSubmitSuccessNotice(null);
  }, []);

  const scrollToFeedbackPanel = useCallback(() => {
    const target = feedbackSectionRef.current;
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, []);

  useEffect(() => {
    // Risco 236: inicia carregamento da YouTube IFrame API em paralelo ao fetch dos desafios
    preloadYouTubeIframeApi();
    return () => {
      if (successNoticeTimerRef.current) {
        window.clearTimeout(successNoticeTimerRef.current);
        successNoticeTimerRef.current = null;
      }
    };
  }, []);

  // Scroll automático suave para o painel de correção após submissão bem-sucedida (Bug 222)
  useEffect(() => {
    if (submissionSeq <= 0 || !submittedAnswer) return undefined;

    if (typeof requestAnimationFrame === 'function') {
      const frameId = requestAnimationFrame(() => {
        scrollToFeedbackPanel();
      });
      return () => cancelAnimationFrame(frameId);
    }

    scrollToFeedbackPanel();
    return undefined;
  }, [submissionSeq, submittedAnswer, scrollToFeedbackPanel]);

  const resetAttemptTelemetry = useCallback(() => {
    telemetryTrackerRef.current.reset(Date.now());
    setElapsedSeconds(0);
    setReplaysUsed(0);
  }, []);

  const handleReplayTriggered = useCallback(() => {
    const nextReplays = telemetryTrackerRef.current.recordReplay();
    setReplaysUsed(nextReplays);
  }, []);

  // Cronômetro automático por desafio ativo (SCRUM-216 / SCRUM-232)
  useEffect(() => {
    if (!challenge?.id) return undefined;

    resetAttemptTelemetry();
    const intervalId = window.setInterval(() => {
      setElapsedSeconds(telemetryTrackerRef.current.getElapsedSeconds(Date.now()));
    }, 1000);

    const difficultyPresentation = challenge
    ? formatChallengeDifficultyPresentation(challenge)
    : null;

  return () => window.clearInterval(intervalId);
  }, [challenge?.id, resetAttemptTelemetry]);

  // Carrega lista de desafios ativos para permitir navegação fluida
  const loadChallengeData = async () => {
    if (!challengesMemoryCache) {
      setIsLoadingChallenge(true);
    }
    setChallengeError(null);
    try {
      let list = [];
      try {
        const activeRes = await challengeService.getActiveChallenges();
        list = activeRes.data?.challenges || [];
      } catch (e) {
        // Fallback
      }

      if (list.length > 0) {
        challengesMemoryCache = list;
        setChallengesList(list);
        if (Number.isInteger(requestedChallengeId) && requestedChallengeId > 0) {
          const targetIdx = list.findIndex(
            (item) => Number(item.id) === requestedChallengeId
          );
          if (targetIdx >= 0) {
            currentChallengeIndexCache = targetIdx;
            setCurrentIndex(targetIdx);
            setChallenge(list[targetIdx]);
            setSubmittedAnswer(null);
            setOfficialTranscript(null);
            setCorrectionResult(null);
            setSubmitError(null);
          } else {
            try {
              const specificRes = await challengeService.getPlayback(requestedChallengeId);
              if (specificRes.data) {
                const augmentedList = [specificRes.data, ...list];
                challengesMemoryCache = augmentedList;
                currentChallengeIndexCache = 0;
                setChallengesList(augmentedList);
                setCurrentIndex(0);
                setChallenge(specificRes.data);
                setSubmittedAnswer(null);
                setOfficialTranscript(null);
                setCorrectionResult(null);
                setSubmitError(null);
              }
            } catch (specificErr) {
              setChallenge((prev) => prev || list[0]);
            }
          }
        } else {
          setChallenge((prev) => prev || list[0]);
        }
      } else {
        const res = await challengeService.getDailyPlayback();
        const singleList = [res.data];
        challengesMemoryCache = singleList;
        setChallenge((prev) => prev || res.data);
        setChallengesList(singleList);
      }
    } catch (err) {
      if (!challengesMemoryCache) {
        try {
          const fallbackRes = await challengeService.getPlayback(20);
          const singleList = [fallbackRes.data];
          challengesMemoryCache = singleList;
          setChallenge(fallbackRes.data);
          setChallengesList(singleList);
        } catch (fallbackErr) {
          const msg = err.response?.data?.error || 'Não foi possível carregar o desafio no momento.';
          setChallengeError(msg);
        }
      }
    } finally {
      setIsLoadingChallenge(false);
    }
  };

  useEffect(() => {
    loadChallengeData();
  }, [requestedChallengeId]);

  const handleSelectChallenge = (index) => {
    if (index >= 0 && index < challengesList.length) {
      currentChallengeIndexCache = index;
      setCurrentIndex(index);
      setChallenge(challengesList[index]);
      setSubmittedAnswer(null);
      setOfficialTranscript(null);
      setCorrectionResult(null);
      setSubmitError(null);
      clearSubmitSuccessNotice();
      resetAttemptTelemetry();
    }
  };

  const handleNextChallenge = () => {
    if (challengesList.length > 0) {
      const nextIndex = (currentIndex + 1) % challengesList.length;
      handleSelectChallenge(nextIndex);
    }
  };

  const handlePrevChallenge = () => {
    if (challengesList.length > 0) {
      const prevIndex = (currentIndex - 1 + challengesList.length) % challengesList.length;
      handleSelectChallenge(prevIndex);
    }
  };

  // Driver DA-USA-I1-003 (SCRUM-20): Listener global de atalhos de teclado sem perda de foco
  useMediaKeyboardShortcuts({
    onTogglePlay: () => playerControlsRef.current?.togglePlay?.(),
    onRewind: (sec) => playerControlsRef.current?.rewind?.(sec),
    onReplay: () => playerControlsRef.current?.replay?.(),
    enabled: !!challenge,
    targetInputRef: answerTextareaRef,
  });

  const handleAnswerSubmit = async (answerText) => {
    const cleanText = (answerText || '').trim();
    if (!cleanText || !challenge || isSubmittingRef.current) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmitError(null);
    clearSubmitSuccessNotice();

    // Telemetria real da tentativa: pausa o cronômetro ao submeter (SCRUM-216 / SCRUM-232)
    const timeSpentSeconds = telemetryTrackerRef.current.pause(Date.now());
    const replaysCount = telemetryTrackerRef.current.getReplaysUsed();
    setElapsedSeconds(timeSpentSeconds);

    // Driver DA-DES-DEV-002 (SCRUM-26): medição ponta a ponta (requisição + processamento + pintura < 300ms)
    const submitStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (typeof performance !== 'undefined' && typeof performance.mark === 'function') {
      performance.mark('dictadle:submit-start');
    }

    try {
      const response = await challengeService.submitAttempt(challenge.id, {
        submitted_transcript: cleanText,
        time_spent_seconds: timeSpentSeconds,
        replays_used: replaysCount,
      });
      const data = response.data || {};
      const responseEndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const initialLatency = evaluateFeedbackLatency(submitStartMs, responseEndMs);

      setSubmittedAnswer(data.attempt?.submitted_transcript || cleanText);
      setOfficialTranscript(data.transcript_official || null);
      setCorrectionResult({
        accuracy_percentage: data.accuracy_percentage ?? null,
        words_total: data.words_total ?? null,
        words_correct: data.words_correct ?? null,
        edit_distance: data.edit_distance ?? null,
        execution_time_ms: data.execution_time_ms ?? null,
        total_processing_time_ms: data.total_processing_time_ms ?? null,
        feedback_latency_ms: initialLatency.elapsedMs,
        is_perfect: Boolean(data.is_perfect),
        diff: Array.isArray(data.diff) ? data.diff : null,
        comparison: Array.isArray(data.comparison) ? data.comparison : null,
        student_tokens: Array.isArray(data.student_tokens) ? data.student_tokens : null,
        official_tokens: Array.isArray(data.official_tokens) ? data.official_tokens : null,
      });

      const accuracyValue =
        typeof data.accuracy_percentage === 'number'
          ? Math.round(data.accuracy_percentage)
          : null;
      setSubmitSuccessNotice({
        title: 'Transcrição enviada com sucesso',
        detail:
          accuracyValue !== null
            ? `Correção concluída com ${accuracyValue}% de precisão.`
            : 'Correção disponível abaixo.',
      });
      if (successNoticeTimerRef.current) {
        window.clearTimeout(successNoticeTimerRef.current);
      }
      successNoticeTimerRef.current = window.setTimeout(() => {
        setSubmitSuccessNotice(null);
        successNoticeTimerRef.current = null;
      }, 5000);
      setSubmissionSeq((prev) => prev + 1);

      // Captura o instante real de pintura do frame no navegador (Chrome DevTools Performance)
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          const paintEndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const paintLatency = evaluateFeedbackLatency(submitStartMs, paintEndMs);
          if (typeof performance !== 'undefined' && typeof performance.mark === 'function') {
            performance.mark('dictadle:feedback-painted');
            try {
              performance.measure(
                'dictadle:correction-feedback',
                'dictadle:submit-start',
                'dictadle:feedback-painted'
              );
            } catch {
              // Ignora caso a marca inicial tenha sido limpa entre submissões
            }
          }
          setCorrectionResult((prev) =>
            prev ? { ...prev, feedback_latency_ms: paintLatency.elapsedMs } : prev
          );
        });
      }
    } catch (err) {
      telemetryTrackerRef.current.resume(Date.now());
      const msg =
        err.response?.data?.error ||
        'Não foi possível enviar sua transcrição. Verifique sua conexão e tente novamente.';
      setSubmitError(msg);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleReset = useCallback(() => {
    setSubmittedAnswer(null);
    setOfficialTranscript(null);
    setCorrectionResult(null);
    setSubmitError(null);
    clearSubmitSuccessNotice();
    resetAttemptTelemetry();
  }, [clearSubmitSuccessNotice, resetAttemptTelemetry]);

  const difficultyPresentation = challenge
    ? formatChallengeDifficultyPresentation(challenge)
    : null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Skip Link para navegação exclusiva por teclado e leitores de tela (SCRUM-195 Cenário 1) */}
      <a
        href="#main-challenge-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-xl focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Pular para o conteúdo do desafio
      </a>

      {/* Cabeçalho Superior */}
      <header
        role="banner"
        className="bg-white border-b border-slate-200 px-3.5 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between sticky top-0 z-10 shadow-xs"
      >
        <DictadleLogo size="md" subtitle="Desafio de Transcrição" />

        <nav aria-label="Navegação principal" className="flex items-center gap-2">
          {currentUser && (
            <span className="hidden md:inline-block text-xs text-slate-600 font-medium mr-2">
              Olá, <strong className="text-slate-800">{currentUser.username}</strong>
            </span>
          )}

          <button
            type="button"
            onClick={() => navigate('/catalog')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Explorar catálogo de desafios"
            aria-label="Explorar catálogo de desafios"
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Catálogo</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Ir para o Dashboard"
            aria-label="Ir para o Dashboard"
          >
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Dashboard</span>
          </button>

          <button
            type="button"
            onClick={onNavigateToSettings}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Ir para configurações"
            aria-label="Ir para configurações"
          >
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Configurações</span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearChallengesMemoryCache();
              if (onLogout) onLogout();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            title="Encerrar sessão"
            aria-label="Encerrar sessão"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </nav>
      </header>

      {/* Toast de confirmação visual imediata após submissão da transcrição (Bug 222) */}
      {submitSuccessNotice && (
        <div
          data-testid="submit-success-toast"
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 sm:top-20 sm:bottom-auto sm:right-6 z-30 max-w-sm w-[calc(100%-2rem)] sm:w-auto flex items-start gap-3 rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-emerald-950 shadow-lg"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <p className="text-xs sm:text-sm font-bold text-emerald-950">
              {submitSuccessNotice.title}
            </p>
            <p className="text-xs text-emerald-800 mt-0.5">
              {submitSuccessNotice.detail}
            </p>
          </div>
          <button
            type="button"
            onClick={clearSubmitSuccessNotice}
            aria-label="Fechar aviso de envio"
            className="p-1 rounded-lg text-emerald-700 hover:text-emerald-950 hover:bg-emerald-100 transition focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Conteúdo Principal: Layout em 2 colunas no desktop (Player ampliado à esquerda, Input à direita) */}
      <main
        id="main-challenge-content"
        role="main"
        className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-6 py-3 sm:py-5 space-y-4"
      >
        {/* Grid Principal: Vídeo/Player à esquerda e Input à direita com altura alinhada */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
          {/* Coluna Esquerda: Título, Metadados, Player de Vídeo e Controles */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col space-y-2.5">
            {/* Banner Informativo do Desafio com Metadados, Nível/Tags e Navegação (SCRUM-216 / SCRUM-233) */}
            <section
              aria-label="Informações do desafio"
              className="flex flex-col bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-600 gap-2 shadow-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-indigo-600 flex-shrink-0" aria-hidden="true" />
                  <span className="font-medium break-words">
                    {challenge ? challenge.title : 'Ouça com atenção e digite exatamente o que os falantes disserem.'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {challenge && (
                    <div
                      className="flex flex-wrap items-center gap-2 font-mono text-[11px]"
                      aria-label={`${difficultyPresentation?.accessibleSummary}, Sotaque ${challenge.accent}, Duração ${challenge.duration} segundos, Tempo decorrido ${elapsedSeconds} segundos, ${replaysUsed} replays`}
                    >
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold rounded-md">
                        {challenge.accent}
                      </span>
                      <span className="text-slate-400">
                        {challenge.duration}s
                      </span>
                      <span
                        data-testid="telemetry-timer"
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 font-semibold rounded-md"
                        title="Tempo decorrido nesta tentativa"
                        aria-label={`Tempo decorrido: ${elapsedSeconds} segundos`}
                      >
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>{formatTelemetryDuration(elapsedSeconds)}</span>
                      </span>
                      <span
                        data-testid="telemetry-replays"
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold rounded-md"
                        title="Replays utilizados nesta tentativa"
                        aria-label={`Replays utilizados: ${replaysUsed}`}
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>{replaysUsed}</span>
                      </span>
                    </div>
                  )}

                  {/* Navegador entre Desafios com Botões Touch Acessíveis (SCRUM-178/181) */}
                  {challengesList.length > 1 && (
                    <nav
                      aria-label="Navegação entre desafios"
                      className="flex items-center gap-1.5 border-l border-slate-200 pl-3"
                    >
                      <span
                        className="text-[11px] font-semibold text-slate-500"
                        aria-live="polite"
                        aria-atomic="true"
                      >
                        {currentIndex + 1} de {challengesList.length}
                      </span>
                      <button
                        type="button"
                        onClick={handlePrevChallenge}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition focus:outline-none focus:ring-2 focus:ring-indigo-500 active:scale-95"
                        title="Desafio anterior"
                        aria-label="Ir para o desafio anterior"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextChallenge}
                        className="min-h-[44px] flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition focus:outline-none focus:ring-2 focus:ring-indigo-500 active:scale-95"
                        title="Próximo desafio"
                        aria-label="Ir para o próximo desafio"
                      >
                        <span>Próximo</span>
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </nav>
                  )}
                </div>
              </div>

              {/* Badge traduzida de Nível (1 a 5) e tags legíveis do checklist pedagógico (SCRUM-216 / SCRUM-233) */}
              {challenge && (
                <div className="pt-1.5 border-t border-slate-100">
                  <ChallengeDifficultyBadges challenge={challenge} />
                </div>
              )}
            </section>

            {/* Zona 1: Player de Vídeo e Áudio Oficial (US-107 / SCRUM-149 / SCRUM-150) */}
            {isLoadingChallenge ? (
              <div
                role="status"
                aria-live="polite"
                className="aspect-video w-full bg-slate-900 rounded-3xl border border-slate-800 flex flex-col items-center justify-center text-slate-400 gap-3"
              >
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" aria-hidden="true" />
                <p className="text-xs font-medium">Buscando clipe do desafio...</p>
              </div>
            ) : challengeError ? (
              <div
                role="alert"
                className="aspect-video w-full bg-slate-900 rounded-3xl border border-slate-800 flex flex-col items-center justify-center text-center p-6 text-slate-300"
              >
                <AlertCircle className="w-10 h-10 text-rose-500 mb-3" aria-hidden="true" />
                <h3 className="text-white font-bold text-base">Falha ao carregar clipe</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">{challengeError}</p>
                <button
                  onClick={loadChallengeData}
                  aria-label="Tentar carregar o clipe novamente"
                  className="mt-4 flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tentar novamente</span>
                </button>
              </div>
            ) : challenge ? (
              <ChallengeVideoPlayer
                videoId={challenge.youtube_video_id}
                startTime={challenge.start_time_seconds}
                endTime={challenge.end_time_seconds}
                title={challenge.title}
                onReplayTriggered={handleReplayTriggered}
                playerControlsRef={playerControlsRef}
                onNavigateToCatalog={() => navigate('/catalog')}
              />
            ) : null}
          </div>

          {/* Coluna Direita: Campo de Input de Respostas (Comprido verticalmente para acompanhar a altura do player) */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col h-full min-w-0 min-h-[360px] lg:min-h-0">
            <AnswerInputBox
              onSubmit={handleAnswerSubmit}
              isSubmitting={isSubmitting}
              submitError={submitError}
              autoFocus={true}
              inputRef={answerTextareaRef}
              placeholder="Ouça o áudio e digite o que compreendeu... Pressione Ctrl+Enter para enviar."
            />
          </div>
        </div>

        {/* Zona 3: Feedback Visual Comparativo da Correção (SCRUM-94 / SCRUM-189 / Bug 222) */}
        {submittedAnswer && (
          <div
            ref={feedbackSectionRef}
            data-testid="correction-feedback-container"
            className="space-y-3 pt-2 scroll-mt-20"
          >
            <CorrectionFeedbackPanel
              tokens={correctionResult?.diff || null}
              studentTokens={correctionResult?.student_tokens || null}
              officialTokens={correctionResult?.official_tokens || null}
              transcriptOfficial={officialTranscript || ''}
              accuracyPercentage={correctionResult?.accuracy_percentage ?? null}
              wordsCorrect={correctionResult?.words_correct ?? null}
              wordsTotal={correctionResult?.words_total ?? null}
              isPerfect={Boolean(correctionResult?.is_perfect)}
              feedbackLatencyMs={correctionResult?.feedback_latency_ms ?? null}
              onReset={handleReset}
            />

            {challengesList.length > 1 && (
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleNextChallenge}
                  aria-label="Ir para o próximo desafio após ver o feedback"
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <span>Ir para o Próximo Desafio</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
