import React, { useState, useEffect, useCallback } from 'react';
import {
  Settings,
  LogOut,
  Headphones,
  Flame,
  Trophy,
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
} from 'lucide-react';
import DictadleLogo from '../components/DictadleLogo';
import WeakWordsCard from '../components/WeakWordsCard';
import ClearHistoryModal from '../components/ClearHistoryModal';
import { challengeService, dashboardService, attemptService } from '../services/api';

export default function StudentDashboard({ currentUser, onNavigateToSettings, onLogout }) {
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

  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isClearingHistory, setIsClearingHistory] = useState(false);
  const [clearHistoryError, setClearHistoryError] = useState(null);
  const [historyNotice, setHistoryNotice] = useState(null);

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

  useEffect(() => {
    fetchWeakWords();
    fetchAttemptsSummary();
  }, [fetchWeakWords, fetchAttemptsSummary]);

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
      <main className="max-w-4xl mx-auto w-full px-3 sm:px-4 py-4 sm:py-8 space-y-4 sm:space-y-6">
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

          <button
            onClick={onNavigateToSettings}
            className="self-start sm:self-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition flex items-center gap-2 shadow-sm"
          >
            <Settings className="w-4 h-4" />
            <span>Configurar Conta</span>
          </button>
        </div>

        {/* Métricas de Gamificação (Preview) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Nível Atual</p>
              <p className="text-lg font-black text-slate-800">Nível 1</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Experiência (XP)</p>
              <p className="text-lg font-black text-slate-800">0 XP</p>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
            <div className="p-3 bg-rose-50 text-rose-600 rounded-xl">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-medium">Ofensiva</p>
              <p className="text-lg font-black text-slate-800">0 dias</p>
            </div>
          </div>
        </div>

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
            <>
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

              {attemptsSummary.attempts.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200/70 rounded-2xl p-4 text-center">
                  Nenhuma tentativa ativa no histórico pessoal. Complete um desafio para iniciar seu novo ciclo de estudo.
                </p>
              ) : (
                <ul className="space-y-2" aria-label="Histórico recente de tentativas">
                  {attemptsSummary.attempts.slice(0, 5).map((attempt) => (
                    <li
                      key={attempt.id}
                      className="p-3 bg-slate-50 border border-slate-200/70 rounded-xl flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">
                          {attempt.challenge_title || `Desafio #${attempt.challenge_id}`}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {attempt.words_correct}/{attempt.words_total} palavras corretas
                        </p>
                      </div>
                      <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 font-bold rounded-full flex-shrink-0">
                        {attempt.accuracy_percentage ?? 0}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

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

                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 bg-amber-50 text-amber-700 text-[11px] font-bold rounded-lg uppercase">
                    {playbackData.difficulty}
                  </span>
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
