import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Compass,
  Headphones,
  LayoutGrid,
  LogOut,
  RefreshCw,
  RotateCcw,
  Settings,
} from 'lucide-react';
import DictadleLogo from '../components/DictadleLogo';
import ChallengeCatalogCard from '../components/ChallengeCatalogCard';
import CatalogFilterBar from '../components/CatalogFilterBar';
import { challengeService } from '../services/api';
import { preloadYouTubeIframeApi } from '../utils/mediaPerformance';
import {
  CATALOG_DEFAULT_FILTERS,
  CATALOG_DEFAULT_PER_PAGE,
  CATALOG_SEARCH_DEBOUNCE_MS,
  buildCatalogQueryParams,
  buildChallengePracticePath,
  computeCatalogPaginationRange,
  hasActiveCatalogFilters,
} from '../utils/studentCatalog';

/**
 * StudentCatalogPage (US-105 / SCRUM-227)
 *
 * Catálogo interativo e paginado de desafios ativos do estudante,
 * exibindo níveis (1 a 5), tags do checklist, sotaque, duração e status individual.
 */
export default function StudentCatalogPage({
  currentUser,
  onNavigateToSettings,
  onLogout,
}) {
  const navigate = useNavigate();

  const [challenges, setChallenges] = useState([]);
  const [page, setPage] = useState(1);
  const [levelFilter, setLevelFilter] = useState(CATALOG_DEFAULT_FILTERS.level);
  const [accentFilter, setAccentFilter] = useState(CATALOG_DEFAULT_FILTERS.accent);
  const [statusFilter, setStatusFilter] = useState(CATALOG_DEFAULT_FILTERS.status);
  const [searchInput, setSearchInput] = useState(CATALOG_DEFAULT_FILTERS.search);
  const [debouncedSearch, setDebouncedSearch] = useState(CATALOG_DEFAULT_FILTERS.search);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    per_page: CATALOG_DEFAULT_PER_PAGE,
    pages: 0,
    has_prev: false,
    has_next: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  const activeFilters = hasActiveCatalogFilters({
    level: levelFilter,
    accent: accentFilter,
    status: statusFilter,
    search: searchInput,
  });

  // Debounce de 300ms na busca textual resetando para página 1 (US-106 / SCRUM-230)
  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== searchInput) {
          setPage(1);
        }
        return searchInput;
      });
    }, CATALOG_SEARCH_DEBOUNCE_MS);

    return () => window.clearTimeout(timerId);
  }, [searchInput]);

  const fetchCatalog = useCallback(async (targetPage = page) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const params = buildCatalogQueryParams({
        page: targetPage,
        perPage: CATALOG_DEFAULT_PER_PAGE,
        level: levelFilter,
        accent: accentFilter,
        status: statusFilter,
        search: debouncedSearch,
      });
      const res = await challengeService.getActiveChallenges(params);
      const data = res.data || {};
      const items = Array.isArray(data.challenges) ? data.challenges : [];
      setChallenges(items);
      setPagination({
        total: Number(data.total ?? items.length),
        page: Number(data.page ?? targetPage),
        per_page: Number(data.per_page ?? CATALOG_DEFAULT_PER_PAGE),
        pages: Number(data.pages ?? (items.length > 0 ? 1 : 0)),
        has_prev: Boolean(data.has_prev),
        has_next: Boolean(data.has_next),
      });
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        'Não foi possível carregar o catálogo de desafios. Verifique sua conexão e tente novamente.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, [page, levelFilter, accentFilter, statusFilter, debouncedSearch]);

  useEffect(() => {
    preloadYouTubeIframeApi();
  }, []);

  useEffect(() => {
    fetchCatalog(page);
  }, [page, fetchCatalog]);

  const handleLevelChange = (nextLevel) => {
    setLevelFilter(nextLevel);
    setPage(1);
  };

  const handleAccentChange = (nextAccent) => {
    setAccentFilter(nextAccent);
    setPage(1);
  };

  const handleStatusChange = (nextStatus) => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handleClearFilters = () => {
    setLevelFilter(CATALOG_DEFAULT_FILTERS.level);
    setAccentFilter(CATALOG_DEFAULT_FILTERS.accent);
    setStatusFilter(CATALOG_DEFAULT_FILTERS.status);
    setSearchInput(CATALOG_DEFAULT_FILTERS.search);
    setDebouncedSearch(CATALOG_DEFAULT_FILTERS.search);
    setPage(1);
  };

  const handleSelectChallenge = (challengeId) => {
    navigate(buildChallengePracticePath(challengeId), {
      state: { challengeId },
    });
  };

  const range = computeCatalogPaginationRange(
    pagination.page,
    pagination.per_page,
    pagination.total
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <a
        href="#main-catalog-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-xl focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Pular para o catálogo de desafios
      </a>

      {/* Cabeçalho Superior */}
      <header
        role="banner"
        className="bg-white border-b border-slate-200 px-3.5 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between sticky top-0 z-10 shadow-xs"
      >
        <DictadleLogo size="md" subtitle="Catálogo de Desafios" />

        <nav aria-label="Navegação principal" className="flex items-center gap-2">
          {currentUser && (
            <span className="hidden md:inline-block text-xs text-slate-600 font-medium mr-2">
              Olá, <strong className="text-slate-800">{currentUser.username}</strong>
            </span>
          )}

          <button
            type="button"
            onClick={() => navigate('/challenge')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Ir para prática"
            aria-label="Ir para tela de prática"
          >
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Praticar</span>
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
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            title="Encerrar sessão"
            aria-label="Encerrar sessão"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </nav>
      </header>

      {/* Conteúdo Principal */}
      <main
        id="main-catalog-content"
        role="main"
        className="flex-1 max-w-6xl mx-auto w-full px-3 sm:px-6 py-5 sm:py-8 space-y-6"
      >
        {/* Título e Resumo */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-5 h-5 text-indigo-600 shrink-0" aria-hidden="true" />
              <h1 className="text-lg sm:text-2xl font-bold text-slate-900">
                Catálogo de Desafios
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-600">
              Escolha livremente qualquer desafio ativo por nível, sotaque e progresso individual.
            </p>
          </div>

          {!isLoading && !errorMessage && (
            <div className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl self-start sm:self-auto">
              {pagination.total === 0
                ? '0 desafios ativos'
                : `Exibindo ${range.start}-${range.end} de ${range.total} ${
                    range.total === 1 ? 'desafio' : 'desafios'
                  }`}
            </div>
          )}
        </section>

        {/* Barra de Filtros Combinados (US-106 / SCRUM-230) */}
        <CatalogFilterBar
          searchInput={searchInput}
          level={levelFilter}
          accent={accentFilter}
          status={statusFilter}
          hasActiveFilters={activeFilters}
          onSearchChange={setSearchInput}
          onLevelChange={handleLevelChange}
          onAccentChange={handleAccentChange}
          onStatusChange={handleStatusChange}
          onClearFilters={handleClearFilters}
        />

        {/* Estado de Carregamento (Skeleton) */}
        {isLoading ? (
          <section
            role="status"
            aria-live="polite"
            aria-label="Carregando catálogo de desafios"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <span className="sr-only">Carregando desafios disponíveis...</span>
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 animate-pulse"
              >
                <div className="flex justify-between">
                  <div className="h-5 w-24 bg-slate-200 rounded-full" />
                  <div className="h-5 w-12 bg-slate-200 rounded-md" />
                </div>
                <div className="h-5 w-3/4 bg-slate-200 rounded-md" />
                <div className="flex gap-2">
                  <div className="h-5 w-28 bg-slate-200 rounded-md" />
                  <div className="h-5 w-20 bg-slate-200 rounded-md" />
                </div>
                <div className="h-11 w-full bg-slate-200 rounded-xl mt-4" />
              </div>
            ))}
          </section>
        ) : errorMessage ? (
          /* Estado de Erro de Rede */
          <section
            role="alert"
            className="bg-white rounded-2xl border border-rose-200 p-8 text-center flex flex-col items-center gap-3 shadow-xs"
          >
            <AlertCircle className="w-10 h-10 text-rose-600" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Erro ao carregar o catálogo
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md">{errorMessage}</p>
            <button
              type="button"
              onClick={() => fetchCatalog(page)}
              className="mt-2 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Tentar novamente</span>
            </button>
          </section>
        ) : challenges.length === 0 ? (
          /* Estado Vazio (Contextual para filtros ativos ou catálogo sem desafios) */
          <section
            role="status"
            data-testid={activeFilters ? 'catalog-filtered-empty' : 'catalog-empty'}
            className="bg-white rounded-2xl border border-slate-200 p-8 text-center flex flex-col items-center gap-3 shadow-xs"
          >
            <LayoutGrid className="w-10 h-10 text-slate-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              {activeFilters
                ? 'Nenhum desafio encontrado para estes filtros'
                : 'Nenhum desafio ativo disponível no momento'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md">
              {activeFilters
                ? 'Tente ajustar os critérios selecionados ou limpe os filtros para visualizar todos os desafios ativos.'
                : 'Assim que novos desafios forem publicados, eles aparecerão aqui para prática.'}
            </p>
            {activeFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-2 inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Limpar filtros</span>
              </button>
            )}
          </section>
        ) : (
          /* Grade de Cards + Paginação */
          <>
            <section
              aria-label="Lista de desafios ativos"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {challenges.map((item) => (
                <ChallengeCatalogCard
                  key={item.id}
                  challenge={item}
                  onSelectChallenge={handleSelectChallenge}
                />
              ))}
            </section>

            {pagination.pages > 1 && (
              <nav
                aria-label="Paginação do catálogo"
                className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 px-4 py-3 shadow-xs"
              >
                <button
                  type="button"
                  disabled={!pagination.has_prev}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Anterior</span>
                </button>

                <span className="text-xs font-semibold text-slate-700">
                  Página {pagination.page} de {pagination.pages}
                </span>

                <button
                  type="button"
                  disabled={!pagination.has_next}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                >
                  <span>Próxima</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </nav>
            )}
          </>
        )}
      </main>
    </div>
  );
}
