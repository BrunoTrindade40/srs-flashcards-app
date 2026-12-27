import React from "react";
import { formatShortDatePtBr } from "../../domain/studyFeedback";
import type { ReviewForecastChartProps } from "./ReviewForecastChart.types";

const SVG_WIDTH = 600;
const SVG_HEIGHT = 190;
const PAD_LEFT = 36;
const PAD_RIGHT = 12;
const PAD_TOP = 18;
const PAD_BOTTOM = 28;

export const ReviewForecastChart: React.FC<ReviewForecastChartProps> = ({
  forecast,
}) => {
  const days = forecast.days;
  const maxDue = Math.max(1, ...days.map((d) => d.dueCount));
  const plotWidth = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const stepX = days.length > 0 ? plotWidth / days.length : plotWidth;
  const barWidth = Math.max(8, Math.min(28, stepX * 0.62));

  return (
    <section
      data-testid="forecast-chart"
      className="flex flex-col flex-1 min-w-0 bg-slate-900 border border-slate-800 rounded-2xl p-5 gap-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-bold text-slate-100">
            Carga Futura de Revisões ({forecast.windowDays} dias)
          </h2>
          <p className="text-xs text-slate-400">
            Cartões ativos agendados pelo FSRS-6 nos próximos ciclos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${
              forecast.overdueCount > 0
                ? "bg-amber-500/15 text-amber-300 border-amber-500/35"
                : "bg-slate-950/70 text-slate-300 border-slate-800"
            }`}
          >
            Atrasados: {forecast.overdueCount}
          </span>
          <span className="px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-950/70 text-xs font-bold text-sky-300">
            Próximos {forecast.windowDays} dias: {forecast.totalNextDays}
          </span>
        </div>
      </div>

      {forecast.totalNextDays === 0 && forecast.overdueCount === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[160px] rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-4 text-center gap-1">
          <span className="text-sm font-semibold text-slate-300">
            Nenhum vencimento previsto nos próximos {forecast.windowDays} dias
          </span>
          <span className="text-xs text-slate-500">
            Novos vencimentos aparecerão aqui conforme você iniciar ou revisar
            flashcards.
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-2 w-full">
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            role="img"
            aria-label={`Gráfico de previsão de carga dos próximos ${forecast.windowDays} dias`}
            className="w-full h-44 overflow-visible"
          >
            {[0, Math.ceil(maxDue / 2), maxDue].map((tick, idx) => {
              const y = PAD_TOP + plotHeight - (tick / maxDue) * plotHeight;
              return (
                <g key={`${tick}-${idx}`}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={SVG_WIDTH - PAD_RIGHT}
                    y2={y}
                    stroke="#334155"
                    strokeOpacity={0.55}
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
                    {tick}
                  </text>
                </g>
              );
            })}

            {days.map((point, index) => {
              const x = PAD_LEFT + index * stepX + (stepX - barWidth) / 2;
              const barHeight =
                point.dueCount > 0
                  ? Math.max(6, (point.dueCount / maxDue) * plotHeight)
                  : 2;
              const y = PAD_TOP + plotHeight - barHeight;
              const isToday = index === 0;
              const fill =
                point.dueCount === 0
                  ? "#1e293b"
                  : isToday
                    ? "#f59e0b"
                    : "#38bdf8";

              return (
                <g key={point.date}>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={3}
                    fill={fill}
                  >
                    <title>
                      {`${isToday ? "Hoje" : formatShortDatePtBr(point.date)}: ${point.dueCount} cartões`}
                    </title>
                  </rect>
                  {(index === 0 ||
                    index === days.length - 1 ||
                    index % 3 === 0) && (
                    <text
                      x={x + barWidth / 2}
                      y={SVG_HEIGHT - 6}
                      textAnchor="middle"
                      fill={isToday ? "#fbbf24" : "#94a3b8"}
                      fontSize={10}
                    >
                      {isToday ? "Hoje" : formatShortDatePtBr(point.date)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
};
