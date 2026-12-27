import React from "react";
import {
  formatLatencySeconds,
  getFocusWindowBandMeta,
} from "../../domain/studyFeedback";
import type { FocusWindowChartProps } from "./FocusWindowChart.types";

export const FocusWindowChart: React.FC<FocusWindowChartProps> = ({
  focusWindow,
}) => {
  const bestMeta = focusWindow.bestBand
    ? getFocusWindowBandMeta(focusWindow.bestBand)
    : null;

  return (
    // UI01 / RN12: Comparativo das 4 faixas circadianas da Janela de Foco em Flexbox puro
    <section
      data-testid="focus-window-chart"
      className="flex flex-col flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-2xl p-5 gap-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-bold text-slate-100">
            Janela de Foco Temporal (RN12)
          </h2>
          <p className="text-xs text-slate-400">
            Faixa horária local com maior eficiência cognitiva (retenção + menor
            latência).
          </p>
        </div>

        {bestMeta ? (
          <span
            className={`px-3 py-1 rounded-full border text-xs font-bold ${
              focusWindow.isCurrentlyInFocusWindow
                ? "bg-amber-500/20 text-amber-300 border-amber-500/45"
                : "bg-slate-950/70 text-slate-200 border-slate-700"
            }`}
          >
            {bestMeta.icon} Melhor faixa: {bestMeta.label} (+0.25x)
          </span>
        ) : (
          <span className="px-3 py-1 rounded-full border border-slate-800 bg-slate-950/70 text-xs font-semibold text-slate-400">
            Calibrando ({focusWindow.minReviewsRequired}+ revisões)
          </span>
        )}
      </div>

      {!focusWindow.hasEnoughData && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5 text-xs text-slate-300">
          <span aria-hidden="true">🧭</span>
          <span>
            Registre pelo menos {focusWindow.minReviewsRequired} revisões nos
            últimos 30 dias (mínimo de 5 na faixa) para eleger sua Janela de
            Foco.
          </span>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {focusWindow.bands.map((bandStat) => {
          const meta = getFocusWindowBandMeta(bandStat.band);
          const isCurrent = bandStat.band === focusWindow.currentBand;

          return (
            <div
              key={bandStat.band}
              className={`flex flex-col gap-1.5 rounded-xl border p-3 ${
                bandStat.isBest
                  ? "bg-amber-950/25 border-amber-500/45"
                  : "bg-slate-950/45 border-slate-800"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span aria-hidden="true">{meta.icon}</span>
                  <span className="font-bold text-slate-100">{meta.label}</span>
                  <span className="text-slate-500">{meta.hoursLabel}</span>
                  {bandStat.isBest && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                      Janela Ideal
                    </span>
                  )}
                  {isCurrent && (
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px] font-semibold">
                      Agora
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-slate-300 font-medium">
                  <span>{bandStat.retentionRatePercent}% acerto</span>
                  <span className="text-slate-500">·</span>
                  <span>{formatLatencySeconds(bandStat.avgLatencyMs)}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">
                    {bandStat.reviewCount} rev.
                  </span>
                </div>
              </div>

              <div className="flex w-full h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                <div
                  className={`h-full transition-all ${
                    bandStat.isBest
                      ? "bg-amber-400"
                      : bandStat.isEligible
                        ? "bg-emerald-400/80"
                        : "bg-slate-600"
                  }`}
                  style={{
                    width: `${bandStat.reviewCount > 0 ? Math.min(100, Math.max(4, bandStat.retentionRatePercent)) : 0}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
