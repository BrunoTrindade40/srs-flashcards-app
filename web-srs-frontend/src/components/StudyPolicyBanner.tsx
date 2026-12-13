import React from "react";
import {
  getStudyPolicyBannerContent,
  type StudyPolicyBannerTone,
} from "../domain/studyPolicy";
import type { StudyPolicyBannerProps } from "./StudyPolicyBanner.types";

const TONE_CONTAINER_CLASSES: Record<StudyPolicyBannerTone, string> = {
  amber: "bg-amber-950/35 border-amber-500/40",
  indigo: "bg-indigo-950/40 border-indigo-500/40",
  violet: "bg-violet-950/40 border-violet-500/40",
};

const TONE_BADGE_CLASSES: Record<StudyPolicyBannerTone, string> = {
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  indigo: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  violet: "bg-violet-500/15 text-violet-300 border-violet-500/30",
};

const TONE_ICON: Record<StudyPolicyBannerTone, string> = {
  amber: "🛡️",
  indigo: "🧭",
  violet: "🛡️",
};

export const StudyPolicyBanner: React.FC<StudyPolicyBannerProps> = ({
  policy,
}) => {
  const banner = getStudyPolicyBannerContent(policy);
  if (!banner) return null;

  return (
    // UI01: Layout estritamente Flexbox sem CSS Grid, mantendo alto contraste no tema escuro
    <section
      role="status"
      aria-live="polite"
      className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 w-full rounded-2xl border p-5 shadow-sm animate-fadeIn ${TONE_CONTAINER_CLASSES[banner.tone]}`}
    >
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <span className="text-2xl shrink-0 leading-none" aria-hidden="true">
          {TONE_ICON[banner.tone]}
        </span>
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-100">
              {banner.title}
            </h2>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${TONE_BADGE_CLASSES[banner.tone]}`}
            >
              {banner.badgeLabel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {banner.description}
          </p>
          <p className="text-xs font-semibold text-slate-200">
            {banner.detailLine}
          </p>
        </div>
      </div>
    </section>
  );
};
