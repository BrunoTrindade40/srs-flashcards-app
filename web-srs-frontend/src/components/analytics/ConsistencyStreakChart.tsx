import React from "react";
import { formatShortDatePtBr } from "../../domain/studyFeedback";
import type { ConsistencyStreakChartProps } from "./ConsistencyStreakChart.types";

export const ConsistencyStreakChart: React.FC<ConsistencyStreakChartProps> = ({
  consistency,
}) => {
  const days = consistency.dailyActivity;
  const firstDate = days[0]?.date ?? "";
  const lastDate = days[days.length - 1]?.date ?? "";

  return (
    // UI01: Trilha de consistência dos últimos 28 dias construída 100% em Flexbox
    <section
      data-testid="consistency-chart"
      className="flex flex-col flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-2xl p-5 gap-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-bold text-slate-100">
            Consistência Diária (Últimos 28 dias)
          </h2>
          <p className="text-xs text-slate-400">
            Cada bloco representa um ciclo lógico de estudo (`RN06`).
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-950/70 border border-slate-800 px-3 py-1.5 rounded-xl">
          <span className="text-sm font-extrabold text-amber-400">
            🔥 {consistency.currentStreak}d
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-xs text-slate-300 font-semibold">
            Recorde: {consistency.longestStreak}d
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {days.map((day) => {
          const isFatigued = day.fatiguedCount > 0;
          const boxClasses = !day.metDailyGoal
            ? "bg-slate-800/80 border-slate-700/70 text-slate-500"
            : isFatigued
              ? "bg-rose-500/25 border-rose-500/60 text-rose-200"
              : day.reviewCount >= 10
                ? "bg-emerald-500/35 border-emerald-400/70 text-emerald-100"
                : "bg-emerald-500/15 border-emerald-500/40 text-emerald-200";

          return (
            <div
              key={day.date}
              title={`${formatShortDatePtBr(day.date)}: ${day.reviewCount} revisões${isFatigued ? ` (${day.fatiguedCount} sob fadiga)` : ""}`}
              className={`flex flex-col items-center justify-center w-10 h-10 rounded-lg border text-[10px] font-bold transition-colors ${boxClasses}`}
            >
              <span>{formatShortDatePtBr(day.date)}</span>
              <span className="font-mono text-[10px] opacity-90">
                {day.reviewCount}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-800 border border-slate-700 inline-block" />
            Sem estudo
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/35 border border-emerald-400/70 inline-block" />
            Hábito saudável
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/25 border border-rose-500/60 inline-block" />
            Sobrecarga (RN08)
          </span>
        </div>
        <span className="font-semibold text-slate-300">
          {consistency.activeDaysLast28}/28 dias ativos (
          {firstDate ? formatShortDatePtBr(firstDate) : ""} –{" "}
          {lastDate ? formatShortDatePtBr(lastDate) : ""})
        </span>
      </div>
    </section>
  );
};
