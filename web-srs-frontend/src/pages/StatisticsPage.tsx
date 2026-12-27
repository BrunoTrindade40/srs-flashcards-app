import React from "react";
import { Link } from "react-router-dom";
import { ConsistencyStreakChart } from "../components/analytics/ConsistencyStreakChart";
import { CrammingAlertBanner } from "../components/analytics/CrammingAlertBanner";
import { FocusWindowChart } from "../components/analytics/FocusWindowChart";
import { RetentionChart } from "../components/analytics/RetentionChart";
import { ReviewForecastChart } from "../components/analytics/ReviewForecastChart";
import { getFocusWindowBandMeta } from "../domain/studyFeedback";
import {
  useStudyAnalytics,
  type RetentionWindowDays,
} from "../hooks/useStudyAnalytics";

const WINDOW_OPTIONS: readonly RetentionWindowDays[] = [14, 30, 60];

export const StatisticsPage: React.FC = () => {
  const {
    analytics,
    loading,
    error,
    retentionDays,
    setRetentionDays,
    forecastDays,
  } = useStudyAnalytics();

  if (loading && !analytics) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] w-full gap-4">
        <div className="text-sky-400 text-4xl animate-pulse">📊</div>
        <div className="text-slate-400 font-medium text-sm animate-pulse tracking-wider uppercase">
          Consolidando métricas de retenção e consistência...
        </div>
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] w-full gap-4 p-6 text-center">
        <span className="text-5xl">⚠️</span>
        <h1 className="text-xl font-bold text-rose-500">
          Erro ao carregar Estatísticas.
        </h1>
        <p className="text-sm text-slate-400 max-w-md">
          {error.message ||
            "Não foi possível sincronizar seu painel de telemetria cognitiva."}
        </p>
        <Link
          to="/dashboard"
          className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl text-xs font-bold transition-colors"
        >
          Voltar ao Painel
        </Link>
      </div>
    );
  }

  if (!analytics) return null;

  const { todayProgress, consistency, retention, forecast, focusWindow } =
    analytics;
  const bestBandMeta = focusWindow.bestBand
    ? getFocusWindowBandMeta(focusWindow.bestBand)
    : null;

  return (
    // UI01 / RF06: Layout integralmente Flexbox sem CSS Grid
    <div className="flex flex-col w-full max-w-6xl mx-auto gap-6 p-6 animate-fadeIn">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-800 pb-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Link
              to="/dashboard"
              className="hover:text-amber-400 transition-colors font-semibold"
            >
              ← Painel Principal
            </Link>
            <span>/</span>
            <span className="text-slate-300">Estatísticas (RF06)</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-100">
            Estatísticas e Retenção
          </h1>
          <p className="text-slate-400 text-sm">
            Acompanhe sua retenção FSRS-6, consistência diária, carga dos
            próximos {forecastDays} dias e Janela de Foco.
          </p>
        </div>

        <div
          role="group"
          aria-label="Janela de retenção"
          className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1 rounded-xl"
        >
          {WINDOW_OPTIONS.map((windowOption) => {
            const active = retentionDays === windowOption;
            return (
              <button
                key={windowOption}
                type="button"
                aria-pressed={active}
                onClick={() => setRetentionDays(windowOption)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                {windowOption}d
              </button>
            );
          })}
        </div>
      </div>

      <CrammingAlertBanner
        reviewedToday={todayProgress.reviewedToday}
        maxDailyReviews={todayProgress.maxDailyReviews}
        isCrammingAlertActive={consistency.isCrammingAlertActive}
        baseMultiplier={consistency.baseMultiplier}
      />

      <div className="flex flex-col md:flex-row flex-wrap gap-4 w-full">
        <div className="flex flex-col flex-1 min-w-[200px] bg-slate-900 border border-slate-800 p-5 rounded-2xl gap-1.5">
          <span className="text-xs font-bold text-sky-400 uppercase tracking-wider">
            Progresso de Hoje
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-100">
              {todayProgress.reviewedToday}
            </span>
            <span className="text-xs text-slate-400">
              de {todayProgress.maxDailyReviews} (
              {todayProgress.goalCompletionPercent}%)
            </span>
          </div>
        </div>

        <div className="flex flex-col flex-1 min-w-[200px] bg-slate-900 border border-slate-800 p-5 rounded-2xl gap-1.5">
          <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
            Retenção no Período
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-100">
              {retention.overallRetentionRatePercent}%
            </span>
            <span className="text-xs text-slate-400">
              {retention.passedReviews}/{retention.totalReviews} acertos
            </span>
          </div>
        </div>

        <div className="flex flex-col flex-1 min-w-[200px] bg-slate-900 border border-slate-800 p-5 rounded-2xl gap-1.5">
          <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
            Multiplicador (RN11)
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-100">
              {consistency.totalMultiplier}x
            </span>
            <span className="text-xs text-slate-400">
              {consistency.isCrammingAlertActive
                ? "Freio anti-cramming ativo"
                : `Base ${consistency.baseMultiplier}x${consistency.focusWindowBonus > 0 ? ` + ${consistency.focusWindowBonus}x foco` : ""}`}
            </span>
          </div>
        </div>

        <div className="flex flex-col flex-1 min-w-[200px] bg-slate-900 border border-slate-800 p-5 rounded-2xl gap-1.5">
          <span className="text-xs font-bold text-violet-400 uppercase tracking-wider">
            Janela de Foco (RN12)
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-extrabold text-slate-100">
              {bestBandMeta
                ? `${bestBandMeta.icon} ${bestBandMeta.label}`
                : "Em calibração"}
            </span>
            <span className="text-xs text-slate-400">
              {bestBandMeta
                ? focusWindow.isCurrentlyInFocusWindow
                  ? "Ativa agora (+0.25x)"
                  : bestBandMeta.hoursLabel
                : `Mín. ${focusWindow.minReviewsRequired} rev.`}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 w-full">
        <RetentionChart retention={retention} />
        <ReviewForecastChart forecast={forecast} />
      </div>

      <div className="flex flex-col lg:flex-row gap-6 w-full">
        <ConsistencyStreakChart consistency={consistency} />
        <FocusWindowChart focusWindow={focusWindow} />
      </div>
    </div>
  );
};
