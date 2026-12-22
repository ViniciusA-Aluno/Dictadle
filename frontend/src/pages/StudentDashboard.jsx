import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Settings,
  LogOut,
  Headphones,
  Sparkles,
  Play,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Trash2,
  History,
  CheckCircle2,
  Target,
  BarChart3,
  RefreshCw,
  ArrowRight,
  LayoutGrid,
} from 'lucide-react';
import DictadleLogo from '../components/DictadleLogo';
import DashboardKpiGrid from '../components/DashboardKpiGrid';
import DashboardChartsSection from '../components/DashboardChartsSection';
import ChallengeHistorySection from '../components/ChallengeHistorySection';
import WeakWordsCard from '../components/WeakWordsCard';
import ClearHistoryModal from '../components/ClearHistoryModal';
import ChallengeDifficultyBadges from '../components/ChallengeDifficultyBadges';
import { challengeService, dashboardService, attemptService } from '../services/api';
import { HISTORY_DEFAULT_PER_PAGE } from '../utils/attemptHistory';

const EMPTY_DASHBOARD_STATS = {
  total_attempts: 0,
  unique_challenges_completed: 0,
  average_accuracy: 0,
  best_accuracy: 0,
  total_words_correct: 0,
  total_words_attempted: 0,
  total_words_incorrect: 0,
  average_time_seconds: 0,
  total_replays_used: 0,
  current_streak_days: 0,
  by_difficulty: [],
  by_accent: [],
  recent_trend: [],
};

export default function StudentDashboard({ currentUser, onNavigateToSettings, onLogout }) {
  const navigate = useNavigate();
  const challengeHistoryRef = useRef(null);

  const [dashboardStats, setDashboardStats] = useState(EMPTY_DASHBOARD_STATS);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState(null);

  const [playbackData, setPlaybackData] = useState(null);
  const [isLoadingPlayback, setIsLoadingPlayback] = useState(false);
  const [playbackError, setPlaybackError] = useState(null);

  const [weakWords, setWeakWords] = useState([]);
  const [isLoadingWeakWords, setIsLoadingWeakWords] = useState(true);
  const [weakWordsError, setWeakWordsError] = useState(null);

  const [attemptsSummary, setAttemptsSummary] = useState({
    total_attempts: 0,
    average_accuracy: 0,
    words_correct: 0,
    words_total: 0,
    archived_attempts_count: 0,
    attempts: [],
  });
  const [isLoadingSummary, setIsLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState(null);

  const [historyData, setHistoryData] = useState({
    attempts: [],
    page: 1,
    per_page: HISTORY_DEFAULT_PER_PAGE,
    total: 0,
    pages: 0,
    has_next: false,
    has_prev: false,
  });
  const [historyPage, setHistoryPage] = useState(1);
  const [historyDifficulty, setHistoryDifficulty] = useState('all');
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState(null);

  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [clearHistoryError, setClearHistoryError] = useState(null);
  const [historyNotice, setHistoryNotice] = useState(null);

  const fetchDashboardStats = useCallback(async () => {
    setIsLoadingStats(true);
    setStatsError(null);
    try {
      const res = await dashboardService.getStats();
      setDashboardStats({
        ...EMPTY_DASHBOARD_STATS,
        ...(res.data || {}),
      });
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Não foi possível carregar suas métricas de desempenho no momento.';
      setStatsError(msg);
    } finally {
      setIsLoadingStats(false);
    }
  }, []);

  const fetchWeakWords = useCallback(async () => {
    setIsLoadingWeakWords(true);
    setWeakWordsError(null);
    try {
      const res = await dashboardService.getWeakWords(10);
      setWeakWords(res.data?.weak_words || []);
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Não foi possível carregar o ranking de palavras para revisar.';
      setWeakWordsError(msg);
    } finally {
      setIsLoadingWeakWords(false);
    }
  }, []);

  const fetchAttemptsSummary = useCallback(async () => {
    setIsLoadingSummary(true);
    setSummaryError(null);
    try {
      const res = await attemptService.getMyAttemptsSummary();
      setAttemptsSummary({
        total_attempts: res.data?.total_attempts ?? 0,
        average_accuracy: res.data?.average_accuracy ?? 0,
        words_correct: res.data?.words_correct ?? 0,
        words_total: res.data?.words_total ?? 0,
        archived_attempts_count: res.data?.archived_attempts_count ?? 0,
        attempts: res.data?.attempts || [],
      });
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Não foi possível carregar suas métricas pessoais de estudo.';
      setSummaryError(msg);
    } finally {
      setIsLoadingSummary(false);
    }
  }, []);

  const fetchChallengeHistory = useCallback(async (pageToLoad, difficultyFilter) => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const params = {
        page: pageToLoad,
        per_page: HISTORY_DEFAULT_PER_PAGE,
      };
      if (difficultyFilter && difficultyFilter !== 'all') {
        params.difficulty = difficultyFilter;
      }
      const res = await attemptService.getMyAttempts(params);
      const data = res.data || {};
      setHistoryData({
        attempts: data.attempts || [],
        page: data.page ?? pageToLoad,
        per_page: data.per_page ?? HISTORY_DEFAULT_PER_PAGE,
        total: data.total ?? 0,
        pages: data.pages ?? 0,
        has_next: Boolean(data.has_next),
        has_prev: Boolean(data.has_prev),
      });
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Não foi possível carregar o histórico de desafios no momento.';
      setHistoryError(msg);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardStats();
    fetchWeakWords();
    fetchAttemptsSummary();
  }, [fetchDashboardStats, fetchWeakWords, fetchAttemptsSummary]);

  useEffect(() => {
    fetchChallengeHistory(historyPage, historyDifficulty);
  }, [fetchChallengeHistory, historyPage, historyDifficulty]);

  const handleHistoryPageChange = (newPage) => {
    if (newPage < 1 || isLoadingHistory) return;
    setHistoryPage(newPage);
  };

  const handleHistoryDifficultyChange = (newDifficulty) => {
    setHistoryDifficulty(newDifficulty);
    setHistoryPage(1);
  };

  const handleRedoChallenge = (challengeId) => {
    if (challengeId) {
      navigate(`/challenge?challengeId=${challengeId}`, {
        state: { challengeId },
      });
    } else {
      navigate('/challenge');
    }
  };

  const handleScrollToHistory = () => {
    challengeHistoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenClearModal = () => {
    setClearHistoryError(null);
    setIsClearModalOpen(true);
  };

  const handleCloseClearModal = () => {
    if (isClearingHistory) return;
    setClearHistoryError(null);
    setIsClearModalOpen(false);
  };

  const handleConfirmClearHistory = async () => {
    setIsClearingHistory(true);
    setClearHistoryError(null);
    try {
      const res = await attemptService.clearMyHistory();
      setIsClearModalOpen(false);
      setHistoryNotice(
        res.data?.message ||
          'Histórico pessoal e métricas de estudo redefinidos com sucesso. Seu ranking e desafios diários permanecem intactos.'
      );
      await Promise.all([fetchAttemptsSummary(), fetchWeakWords()]);
      await fetchDashboardStats();
      setHistoryPage(1);
      await fetchChallengeHistory(1, historyDifficulty);
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Não foi possível limpar seu histórico pessoal no momento.';
      setClearHistoryError(msg);
    } finally {
      setIsClearingHistory(false);
    }
  };

  const handleLoadPlayback = async () => {
    setIsLoadingPlayback(true);
    setPlaybackError(null);
    try {
      // Tenta buscar o desafio diário ou recorre ao desafio padrão (id 20)
      let res;
      try {
        res = await challengeService.getDailyPlayback();
      } catch (err) {
        res = await challengeService.getPlayback(20);
      }
      setPlaybackData(res.data);
    } catch (err) {
      const msg = err.response?.data?.error || 'Não foi possível carregar a sessão de reprodução.';
      setPlaybackError(msg);
    } finally {
      setIsLoadingPlayback(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Cabeçalho */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between">
        <DictadleLogo size="md" subtitle="Área do Estudante" />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/catalog')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg transition"
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Catálogo</span>
          </button>

          <button
            onClick={onNavigateToSettings}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Configurações</span>
          </button>

          <button
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Conteúdo Principal */}
      <main className="max-w-6xl mx-auto w-full px-3 sm:px-6 py-4 sm:py-8 space-y-5 sm:space-y-6">
        {/* Card de Boas-Vindas */}
        <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-bold text-slate-800">Olá, {currentUser.username}!</h2>
              <span className="px-2.5 py-0.5 bg-indigo-50 text-indigo-700 font-bold text-[10px] rounded-full uppercase tracking-wider">
                {currentUser.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">{currentUser.email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => navigate('/challenge')}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>Ir para Desafios</span>
            </button>

            <button
              type="button"
              onClick={handleScrollToHistory}
              className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-xl transition flex items-center gap-2 cursor-pointer"
            >
              <History className="w-4 h-4" aria-hidden="true" />
              <span>Ver Histórico</span>
            </button>

            <button
              type="button"
              onClick={onNavigateToSettings}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition flex items-center gap-2 cursor-pointer"
            >
              <Settings className="w-4 h-4" aria-hidden="true" />
              <span>Configurar Conta</span>
            </button>
          </div>
        </div>

        {/* Métricas Reais de Desempenho e Gráficos (SCRUM-99 / SCRUM-203 / SCRUM-204) */}
        {statsError && !isLoadingStats ? (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold">Erro ao carregar métricas do dashboard</p>
                <p className="text-xs text-rose-700 mt-0.5">{statsError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={fetchDashboardStats}
              className="self-start sm:self-auto flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition cursor-pointer flex-shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tentar novamente</span>
            </button>
          </div>
        ) : (
          <>
            <DashboardKpiGrid stats={dashboardStats} isLoading={isLoadingStats} />

            {!isLoadingStats && dashboardStats.total_attempts === 0 ? (
              <section
                aria-labelledby="empty-dashboard-heading"
                className="bg-gradient-to-br from-indigo-50 via-white to-sky-50 border border-indigo-100 rounded-3xl p-6 sm:p-8 text-center space-y-4 shadow-sm"
              >
                <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <Sparkles className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <h3 id="empty-dashboard-heading" className="text-lg font-bold text-slate-800">
                    Seu painel de evolução começa no primeiro desafio!
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Complete sua primeira transcrição para desbloquear gráficos de acurácia, desempenho por dificuldade, sotaque e sua sequência diária.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/challenge')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold rounded-xl transition shadow-sm cursor-pointer"
                >
                  <span>Praticar primeiro desafio</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </section>
            ) : (
              <DashboardChartsSection stats={dashboardStats} isLoading={isLoadingStats} />
            )}
          </>
        )}

        {/* Indicadores Pessoais de Estudo e Histórico (SCRUM-103 / SCRUM-213) */}
        <section
          aria-labelledby="personal-history-heading"
          className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                <History className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="personal-history-heading"
                  className="text-lg font-bold text-slate-800"
                >
                  Indicadores Pessoais de Estudo
                </h3>
                <p className="text-xs text-slate-500">
                  Acompanhe seu ciclo atual de treino ou limpe o histórico pessoal preservando seu ranking.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenClearModal}
              aria-label="Limpar Histórico"
              className="self-start sm:self-auto flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Limpar Histórico</span>
            </button>
          </div>

          {historyNotice && (
            <div
              role="status"
              aria-live="polite"
              className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{historyNotice}</span>
            </div>
          )}

          {summaryError && (
            <div
              role="alert"
              className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
              <span>{summaryError}</span>
            </div>
          )}

          {isLoadingSummary ? (
            <div
              role="status"
              className="py-6 flex items-center justify-center gap-2 text-slate-500 text-xs"
            >
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" aria-hidden="true" />
              <span>Carregando indicadores pessoais...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center gap-3">
                  <div className="p-2.5 bg-indigo-100 text-indigo-700 rounded-xl">
                    <BarChart3 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 font-medium">Tentativas Ativas</p>
                    <p className="text-lg font-black text-slate-800">
                      {attemptsSummary.total_attempts}
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-xl">
                    <Target className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 font-medium">Precisão Média</p>
                    <p className="text-lg font-black text-slate-800">
                      {attemptsSummary.average_accuracy}%
                    </p>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center gap-3">
                  <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 font-medium">Palavras Acertadas</p>
                    <p className="text-lg font-black text-slate-800">
                      {attemptsSummary.words_correct} / {attemptsSummary.words_total}
                    </p>
                  </div>
                </div>
              </div>
          )}
        </section>

        {/* Histórico Paginado de Desafios (SCRUM-100 / SCRUM-207) */}
        <div ref={challengeHistoryRef} id="challenge-history-section" className="scroll-mt-6">
          <ChallengeHistorySection
            attempts={historyData.attempts}
            page={historyData.page}
            perPage={historyData.per_page}
            total={historyData.total}
            pages={historyData.pages}
            hasNext={historyData.has_next}
            hasPrev={historyData.has_prev}
            difficulty={historyDifficulty}
            isLoading={isLoadingHistory}
            error={historyError}
            onPageChange={handleHistoryPageChange}
            onDifficultyChange={handleHistoryDifficultyChange}
            onRetry={() => fetchChallengeHistory(historyPage, historyDifficulty)}
            onRedoChallenge={handleRedoChallenge}
          />
        </div>

        {/* Card Palavras para Revisar (SCRUM-119 / SCRUM-210) */}
        <WeakWordsCard
          weakWords={weakWords}
          isLoading={isLoadingWeakWords}
          error={weakWordsError}
          onRetry={fetchWeakWords}
        />

        {/* Card dos Desafios de Transcrição e Player Embed (US-91 / Release 2) */}
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                <Headphones className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">Desafio de Transcrição Diário</h3>
                <p className="text-xs text-slate-500">
                  Pratique listening reproduzindo o clipe de 10 a 15 segundos sem expor o gabarito.
                </p>
              </div>
            </div>

            <button
              onClick={handleLoadPlayback}
              disabled={isLoadingPlayback}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs font-bold rounded-xl transition flex items-center gap-2 shadow-sm self-start sm:self-auto cursor-pointer"
            >
              {isLoadingPlayback ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Carregando mídia...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>{playbackData ? 'Recarregar Clipe' : 'Iniciar Sessão de Reprodução'}</span>
                </>
              )}
            </button>
          </div>

          {playbackError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{playbackError}</span>
            </div>
          )}

          {playbackData && (
            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">{playbackData.title}</h4>
                  <p className="text-xs text-slate-500">
                    Recorte de vídeo: <span className="font-semibold text-slate-700">{playbackData.start_time_seconds}s</span> a <span className="font-semibold text-slate-700">{playbackData.end_time_seconds}s</span> ({playbackData.duration}s de áudio)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <ChallengeDifficultyBadges challenge={playbackData} />
                  <span className="px-2.5 py-1 bg-slate-100 text-slate-700 text-[11px] font-semibold rounded-lg">
                    {playbackData.accent}
                  </span>
                </div>
              </div>

              {/* Player IFrame Oficial com parâmetros seguros */}
              <div className="relative w-full aspect-video bg-black rounded-2xl overflow-hidden shadow-sm">
                <iframe
                  src={playbackData.embed_url}
                  title={playbackData.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>

              <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 p-3 rounded-xl text-xs font-medium border border-emerald-100">
                <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                <span>
                  <strong>Anti-Cheat Ativo:</strong> Metadados de reprodução entregues via API oficial do YouTube. O gabarito oficial permanece protegido no servidor.
                </span>
              </div>
            </div>
          )}
        </div>
      </main>

      <ClearHistoryModal
        isOpen={isClearModalOpen}
        isSubmitting={isClearingHistory}
        error={clearHistoryError}
        onCancel={handleCloseClearModal}
        onConfirm={handleConfirmClearHistory}
      />
    </div>
  );
}
