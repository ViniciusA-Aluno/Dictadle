import React, { useMemo } from 'react';
import Chart from 'react-apexcharts';
import { TrendingUp, PieChart, BarChart3, Globe } from 'lucide-react';
import {
  CHART_COLORS,
  buildBaseChartOptions,
  formatAccuracy,
  formatDifficultyLabel,
  formatDuration,
  formatTrendDate,
  getDifficultyColor,
} from '../utils/dashboardMetrics';

export default function DashboardChartsSection({ stats, isLoading }) {
  const recentTrend = stats?.recent_trend || [];
  const byDifficulty = stats?.by_difficulty || [];
  const byAccent = stats?.by_accent || [];
  const wordsCorrect = Number(stats?.total_words_correct ?? 0);
  const wordsIncorrect = Number(stats?.total_words_incorrect ?? 0);
  const wordsAttempted = Number(stats?.total_words_attempted ?? 0);

  // 1. Evolução da Acurácia (Area Chart)
  const trendConfig = useMemo(() => {
    const categories = recentTrend.map((item) => formatTrendDate(item.created_at));
    const data = recentTrend.map((item) => Number(item.accuracy_percentage ?? 0));

    const options = buildBaseChartOptions({
      chart: {
        id: 'recent-accuracy-trend',
        type: 'area',
      },
      colors: [CHART_COLORS.indigo],
      stroke: {
        curve: 'smooth',
        width: 3,
      },
      fill: {
        type: 'gradient',
        gradient: {
          shadeIntensity: 1,
          opacityFrom: 0.35,
          opacityTo: 0.04,
          stops: [0, 95, 100],
        },
      },
      markers: {
        size: recentTrend.length <= 2 ? 6 : 4,
        strokeColors: '#ffffff',
        strokeWidth: 2,
        hover: { size: 7 },
      },
      dataLabels: { enabled: false },
      xaxis: {
        categories,
        labels: {
          style: { colors: CHART_COLORS.slateText, fontSize: '11px' },
        },
      },
      yaxis: {
        min: 0,
        max: 100,
        tickAmount: 5,
        labels: {
          formatter: (val) => `${Math.round(val)}%`,
          style: { colors: CHART_COLORS.slateText, fontSize: '11px' },
        },
      },
      tooltip: {
        custom: ({ dataPointIndex }) => {
          const item = recentTrend[dataPointIndex];
          if (!item) return '';
          const title = item.challenge_title || `Desafio #${item.challenge_id}`;
          const dateLabel = formatTrendDate(item.created_at, true);
          const acc = formatAccuracy(item.accuracy_percentage);
          return `
            <div style="padding:8px 12px;font-size:12px;">
              <div style="font-weight:700;color:#1e293b;margin-bottom:2px;">${title}</div>
              <div style="color:#64748b;font-size:11px;margin-bottom:4px;">${dateLabel}</div>
              <div style="color:#4f46e5;font-weight:700;">Acurácia: ${acc}</div>
            </div>
          `;
        },
      },
    });

    return {
      options,
      series: [{ name: 'Acurácia (%)', data }],
    };
  }, [recentTrend]);

  // 2. Proporção de Palavras (Donut Chart)
  const wordsConfig = useMemo(() => {
    const options = buildBaseChartOptions({
      chart: {
        id: 'words-accuracy-donut',
        type: 'donut',
        toolbar: { show: false },
      },
      labels: ['Acertadas', 'Erradas / Omitidas'],
      colors: [CHART_COLORS.emerald, CHART_COLORS.rose],
      legend: {
        position: 'bottom',
        fontSize: '12px',
        labels: { colors: CHART_COLORS.slateText },
      },
      dataLabels: {
        enabled: true,
        formatter: (val) => `${Math.round(val)}%`,
      },
      plotOptions: {
        pie: {
          donut: {
            size: '68%',
            labels: {
              show: true,
              name: { show: true, fontSize: '11px', color: CHART_COLORS.slateText },
              value: {
                show: true,
                fontSize: '18px',
                fontWeight: 800,
                color: '#1e293b',
              },
              total: {
                show: true,
                label: 'Palavras',
                fontSize: '11px',
                color: CHART_COLORS.slateText,
                formatter: () => String(wordsAttempted),
              },
            },
          },
        },
      },
      stroke: { width: 2, colors: ['#ffffff'] },
    });

    return {
      options,
      series: [wordsCorrect, wordsIncorrect],
    };
  }, [wordsCorrect, wordsIncorrect, wordsAttempted]);

  // 3. Desempenho por Dificuldade (Vertical Bar Chart)
  const difficultyConfig = useMemo(() => {
    const categories = byDifficulty.map((item) => formatDifficultyLabel(item.difficulty));
    const colors = byDifficulty.map((item) => getDifficultyColor(item.difficulty));
    const data = byDifficulty.map((item) => Number(item.average_accuracy ?? 0));

    const options = buildBaseChartOptions({
      chart: {
        id: 'accuracy-by-difficulty',
        type: 'bar',
      },
      colors,
      plotOptions: {
        bar: {
          distributed: true,
          borderRadius: 8,
          columnWidth: '48%',
        },
      },
      legend: { show: false },
      dataLabels: {
        enabled: true,
        formatter: (val) => `${Math.round(val)}%`,
        style: { fontSize: '11px', fontWeight: 700 },
      },
      xaxis: {
        categories,
        labels: {
          style: { colors: CHART_COLORS.slateText, fontSize: '12px', fontWeight: 600 },
        },
      },
      yaxis: {
        min: 0,
        max: 100,
        tickAmount: 5,
        labels: {
          formatter: (val) => `${Math.round(val)}%`,
          style: { colors: CHART_COLORS.slateText, fontSize: '11px' },
        },
      },
      tooltip: {
        custom: ({ dataPointIndex }) => {
          const item = byDifficulty[dataPointIndex];
          if (!item) return '';
          return `
            <div style="padding:8px 12px;font-size:12px;">
              <div style="font-weight:700;color:#1e293b;margin-bottom:4px;">
                Dificuldade: ${formatDifficultyLabel(item.difficulty)}
              </div>
              <div style="color:#4f46e5;font-weight:700;">
                Acurácia média: ${formatAccuracy(item.average_accuracy)}
              </div>
              <div style="color:#64748b;font-size:11px;">
                Tentativas: ${item.attempts_count} · Tempo médio: ${formatDuration(item.average_time_seconds)}
              </div>
            </div>
          `;
        },
      },
    });

    return {
      options,
      series: [{ name: 'Acurácia Média (%)', data }],
    };
  }, [byDifficulty]);

  // 4. Desempenho por Sotaque (Horizontal Bar Chart)
  const accentConfig = useMemo(() => {
    const categories = byAccent.map((item) => item.accent);
    const data = byAccent.map((item) => Number(item.average_accuracy ?? 0));

    const options = buildBaseChartOptions({
      chart: {
        id: 'accuracy-by-accent',
        type: 'bar',
      },
      colors: [CHART_COLORS.sky],
      plotOptions: {
        bar: {
          horizontal: true,
          borderRadius: 8,
          barHeight: '55%',
        },
      },
      dataLabels: {
        enabled: true,
        formatter: (val) => `${Math.round(val)}%`,
        style: { fontSize: '11px', fontWeight: 700 },
      },
      xaxis: {
        categories,
        min: 0,
        max: 100,
        labels: {
          formatter: (val) => `${Math.round(val)}%`,
          style: { colors: CHART_COLORS.slateText, fontSize: '11px' },
        },
      },
      yaxis: {
        labels: {
          style: { colors: '#334155', fontSize: '12px', fontWeight: 600 },
        },
      },
      tooltip: {
        custom: ({ dataPointIndex }) => {
          const item = byAccent[dataPointIndex];
          if (!item) return '';
          return `
            <div style="padding:8px 12px;font-size:12px;">
              <div style="font-weight:700;color:#1e293b;margin-bottom:4px;">
                Sotaque: ${item.accent}
              </div>
              <div style="color:#0284c7;font-weight:700;">
                Acurácia média: ${formatAccuracy(item.average_accuracy)}
              </div>
              <div style="color:#64748b;font-size:11px;">
                Tentativas: ${item.attempts_count} · Tempo médio: ${formatDuration(item.average_time_seconds)}
              </div>
            </div>
          `;
        },
      },
    });

    return {
      options,
      series: [{ name: 'Acurácia Média (%)', data }],
    };
  }, [byAccent]);

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Carregando gráficos de desempenho"
        className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm animate-pulse space-y-4"
          >
            <div className="h-4 w-44 bg-slate-200 rounded" />
            <div className="h-56 w-full bg-slate-100 rounded-2xl" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Linha 1: Evolução da Acurácia + Proporção de Palavras */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <section
          aria-labelledby="chart-trend-heading"
          className="lg:col-span-2 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="chart-trend-heading" className="text-sm sm:text-base font-bold text-slate-800">
                Evolução da Acurácia
              </h3>
              <p className="text-xs text-slate-500">
                Tendência das últimas {recentTrend.length} tentativas registradas
              </p>
            </div>
          </div>

          <div className="w-full overflow-hidden">
            <Chart
              options={trendConfig.options}
              series={trendConfig.series}
              type="area"
              height={260}
            />
          </div>
        </section>

        <section
          aria-labelledby="chart-words-heading"
          className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3 flex flex-col justify-between"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <PieChart className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="chart-words-heading" className="text-sm sm:text-base font-bold text-slate-800">
                Proporção de Palavras
              </h3>
              <p className="text-xs text-slate-500">
                Acertos vs. erros e omissões
              </p>
            </div>
          </div>

          <div className="w-full flex-1 flex items-center justify-center">
            {wordsAttempted > 0 ? (
              <div className="w-full">
                <Chart
                  options={wordsConfig.options}
                  series={wordsConfig.series}
                  type="donut"
                  height={250}
                />
              </div>
            ) : (
              <p className="text-xs text-slate-500 text-center py-10">
                Nenhuma palavra contabilizada ainda.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Linha 2: Desempenho por Dificuldade + Desempenho por Sotaque */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <section
          aria-labelledby="chart-difficulty-heading"
          className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <BarChart3 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="chart-difficulty-heading" className="text-sm sm:text-base font-bold text-slate-800">
                Desempenho por Dificuldade
              </h3>
              <p className="text-xs text-slate-500">
                Acurácia média por nível (Fácil, Médio, Difícil)
              </p>
            </div>
          </div>

          <div className="w-full overflow-hidden">
            {byDifficulty.length > 0 ? (
              <Chart
                options={difficultyConfig.options}
                series={difficultyConfig.series}
                type="bar"
                height={250}
              />
            ) : (
              <p className="text-xs text-slate-500 text-center py-10">
                Complete desafios para comparar sua acurácia por dificuldade.
              </p>
            )}
          </div>
        </section>

        <section
          aria-labelledby="chart-accent-heading"
          className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-sky-50 text-sky-600 rounded-xl">
              <Globe className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 id="chart-accent-heading" className="text-sm sm:text-base font-bold text-slate-800">
                Desempenho por Sotaque
              </h3>
              <p className="text-xs text-slate-500">
                Compreensão auditiva comparada entre sotaques
              </p>
            </div>
          </div>

          <div className="w-full overflow-hidden">
            {byAccent.length > 0 ? (
              <Chart
                options={accentConfig.options}
                series={accentConfig.series}
                type="bar"
                height={250}
              />
            ) : (
              <p className="text-xs text-slate-500 text-center py-10">
                Complete desafios para comparar seu desempenho por sotaque.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
