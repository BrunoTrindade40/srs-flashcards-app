import React from "react";
import { formatShortDatePtBr } from "../../domain/studyFeedback";
import type { RetentionChartProps } from "./RetentionChart.types";

const SVG_WIDTH = 600;
const SVG_HEIGHT = 180;
const PAD_LEFT = 36;
const PAD_RIGHT = 12;
const PAD_TOP = 16;
const PAD_BOTTOM = 26;

export const RetentionChart: React.FC<RetentionChartProps> = ({
  retention,
}) => {
  const days = retention.dailyRetention;
  const plotWidth = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const stepX = days.length > 0 ? plotWidth / days.length : plotWidth;
  const barWidth = Math.max(3, Math.min(18, stepX * 0.65));

  const firstDate = days[0]?.date ?? "";
  const lastDate = days[days.length - 1]?.date ?? "";

  return (
    <section
      data-testid="retention-chart"
      className="flex flex-col flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-2xl p-5 gap-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-bold text-slate-100">
            Taxa de Retenção ({retention.windowDays} dias)
          </h2>
          <p className="text-xs text-slate-400">
            Proporção de respostas positivas (Difícil, Bom ou Fácil) por dia
            lógico.
          </p>
        </div>
        <div className="flex items-baseline gap-2 bg-slate-950/70 border border-slate-800 px-3 py-1.5 rounded-xl">
          <span className="text-xl font-black text-emerald-400">
            {retention.overallRetentionRatePercent}%
          </span>
          <span className="text-[11px] text-slate-400">
            ({retention.passedReviews}/{retention.totalReviews})
          </span>
        </div>
      </div>

      {retention.totalReviews === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[160px] rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-4 text-center gap-1">
          <span className="text-sm font-semibold text-slate-300">
            Ainda sem revisões neste período
          </span>
          <span className="text-xs text-slate-500">
            Conclua suas primeiras revisões para acompanhar a curva diária de
            acerto.
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-2 w-full">
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            role="img"
            aria-label={`Gráfico de taxa de retenção dos últimos ${retention.windowDays} dias`}
            className="w-full h-44 overflow-visible"
          >
            {[0, 50, 80, 100].map((tick) => {
              const y = PAD_TOP + plotHeight - (tick / 100) * plotHeight;
              return (
                <g key={tick}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={SVG_WIDTH - PAD_RIGHT}
                    y2={y}
                    stroke={tick === 80 ? "#10b981" : "#334155"}
                    strokeOpacity={tick === 80 ? 0.35 : 0.6}
                    strokeDasharray={tick === 0 ? undefined : "4 4"}
                    strokeWidth={1}
                  />
                  <text
                    x={PAD_LEFT - 6}
                    y={y + 3}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize={10}
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {days.map((point, index) => {
              const x = PAD_LEFT + index * stepX + (stepX - barWidth) / 2;
              const rate =
                point.reviewCount > 0 ? point.retentionRatePercent : 0;
              const barHeight = Math.max(
                point.reviewCount > 0 ? 4 : 0,
                (rate / 100) * plotHeight,
              );
              const y = PAD_TOP + plotHeight - barHeight;
              const fill =
                point.reviewCount === 0
                  ? "#1e293b"
                  : rate >= 80
                    ? "#34d399"
                    : rate >= 60
                      ? "#fbbf24"
                      : "#fb7185";

              return (
                <rect
                  key={point.date}
                  x={x}
                  y={point.reviewCount > 0 ? y : PAD_TOP + plotHeight - 2}
                  width={barWidth}
                  height={point.reviewCount > 0 ? barHeight : 2}
                  rx={2}
                  fill={fill}
                >
                  <title>
                    {`${formatShortDatePtBr(point.date)}: ${point.reviewCount > 0 ? `${rate}% (${point.passedCount}/${point.reviewCount})` : "Sem revisões"}`}
                  </title>
                </rect>
              );
            })}
          </svg>

          <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
            <span>{firstDate ? formatShortDatePtBr(firstDate) : ""}</span>
            <span className="text-emerald-400/80 font-medium">
              Meta saudável de referência: ≥ 80%
            </span>
            <span>{lastDate ? formatShortDatePtBr(lastDate) : ""}</span>
          </div>
        </div>
      )}
    </section>
  );
};
