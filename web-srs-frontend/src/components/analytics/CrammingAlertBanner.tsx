import React from "react";
import { getCrammingAlertContent } from "../../domain/studyFeedback";
import type { CrammingAlertBannerProps } from "./CrammingAlertBanner.types";

export const CrammingAlertBanner: React.FC<CrammingAlertBannerProps> = ({
  reviewedToday,
  maxDailyReviews,
  isCrammingAlertActive,
  baseMultiplier,
}) => {
  const alert = getCrammingAlertContent({
    reviewedToday,
    maxDailyReviews,
    isCrammingAlertActive,
    baseMultiplier,
  });

  if (!alert) return null;

  return (
    // UI01 / RN11: Alerta comportamental suave anti-cramming em Flexbox puro
    <section
      data-testid="cramming-alert-banner"
      role="status"
      aria-live="polite"
      className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 w-full rounded-2xl border border-rose-500/40 bg-rose-950/35 p-5 shadow-sm animate-fadeIn"
    >
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <span className="text-2xl shrink-0 leading-none" aria-hidden="true">
          ⚖️
        </span>
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-100">
              {alert.title}
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-rose-500/35 bg-rose-500/15 text-rose-300">
              {alert.badgeLabel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {alert.description}
          </p>
          <p className="text-xs font-semibold text-rose-200">
            {alert.detailLine}
          </p>
        </div>
      </div>
    </section>
  );
};
