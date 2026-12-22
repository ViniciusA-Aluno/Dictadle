import React from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import {
  CATALOG_ACCENT_OPTIONS,
  CATALOG_LEVEL_OPTIONS,
  CATALOG_STATUS_OPTIONS,
} from '../utils/studentCatalog';

/**
 * CatalogFilterBar (US-106 / SCRUM-230)
 *
 * Barra de filtros combinados responsiva e acessível para o Catálogo do Estudante:
 * - Busca textual por título (com debounce gerenciado pela página)
 * - Seletor de Nível (1 a 5)
 * - Seletor de Sotaque
 * - Seletor de Status individual (Todos, Pendentes, Concluídos)
 * - Botão "Limpar filtros" exibido sempre que houver ao menos um filtro ativo
 */
export default function CatalogFilterBar({
  searchInput = '',
  level = 'all',
  accent = 'all',
  status = 'all',
  hasActiveFilters = false,
  onSearchChange,
  onLevelChange,
  onAccentChange,
  onStatusChange,
  onClearFilters,
}) {
  return (
    <section
      aria-label="Filtros do catálogo de desafios"
      data-testid="catalog-filter-bar"
      className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
          <Filter className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
          <span>Filtrar desafios</span>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            data-testid="clear-catalog-filters-btn"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Limpar filtros</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Busca textual */}
        <div className="min-w-0">
          <label
            htmlFor="catalog-search-input"
            className="block text-[11px] font-semibold text-slate-600 mb-1"
          >
            Buscar por título
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="catalog-search-input"
              type="search"
              value={searchInput}
              onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
              placeholder="Ex.: Travel, Interview..."
              aria-label="Buscar desafio por título"
              className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-800 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
            />
          </div>
        </div>

        {/* Seletor de Nível (1 a 5) */}
        <div className="min-w-0">
          <label
            htmlFor="catalog-level-select"
            className="block text-[11px] font-semibold text-slate-600 mb-1"
          >
            Nível
          </label>
          <select
            id="catalog-level-select"
            value={level}
            onChange={(e) => onLevelChange && onLevelChange(e.target.value)}
            aria-label="Filtrar por nível de dificuldade"
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
          >
            {CATALOG_LEVEL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Seletor de Sotaque */}
        <div className="min-w-0">
          <label
            htmlFor="catalog-accent-select"
            className="block text-[11px] font-semibold text-slate-600 mb-1"
          >
            Sotaque
          </label>
          <select
            id="catalog-accent-select"
            value={accent}
            onChange={(e) => onAccentChange && onAccentChange(e.target.value)}
            aria-label="Filtrar por sotaque"
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
          >
            {CATALOG_ACCENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Seletor de Status */}
        <div className="min-w-0">
          <label
            htmlFor="catalog-status-select"
            className="block text-[11px] font-semibold text-slate-600 mb-1"
          >
            Status
          </label>
          <select
            id="catalog-status-select"
            value={status}
            onChange={(e) => onStatusChange && onStatusChange(e.target.value)}
            aria-label="Filtrar por status de conclusão"
            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition"
          >
            {CATALOG_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
