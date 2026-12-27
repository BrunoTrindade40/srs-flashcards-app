import React from "react";
import {
  getPostSessionFeedback,
  type PostSessionFeedbackTone,
} from "../domain/studyFeedback";
import type { PostSessionFeedbackProps } from "./PostSessionFeedback.types";

const TONE_BOX_CLASSES: Record<PostSessionFeedbackTone, string> = {
  slate: "bg-slate-900/80 border-slate-800",
  emerald: "bg-emerald-950/35 border-emerald-500/35",
  sky: "bg-sky-950/35 border-sky-500/35",
  amber: "bg-amber-950/35 border-amber-500/35",
  rose: "bg-rose-950/40 border-rose-500/45",
};

const TONE_BADGE_CLASSES: Record<PostSessionFeedbackTone, string> = {
  slate: "bg-slate-800 text-slate-300 border-slate-700",
  emerald: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  sky: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  rose: "bg-rose-500/15 text-rose-300 border-rose-500/35",
};

const TONE_BAR_CLASSES: Record<PostSessionFeedbackTone, string> = {
  slate: "bg-slate-500",
  emerald: "bg-emerald-400",
  sky: "bg-sky-400",
  amber: "bg-amber-400",
  rose: "bg-rose-400",
};

export const PostSessionFeedback: React.FC<PostSessionFeedbackProps> = ({
  progress,
  mode,
}) => {
  const feedback = getPostSessionFeedback(progress, mode);
  const clampedBarWidth = Math.min(100, Math.max(0, feedback.goalPercent));

  return (
    // UI01 / UI06: Feedback afetivo em Flexbox puro adaptado ao percentual da meta diária
    <section
      data-testid="post-session-feedback"
      role="status"
      aria-live="polite"
      className={`flex flex-col gap-3 w-full max-w-lg rounded-2xl border p-5 text-left shadow-lg ${TONE_BOX_CLASSES[feedback.tone]}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-100">
          {feedback.headline}
        </span>
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${TONE_BADGE_CLASSES[feedback.tone]}`}
        >
          {feedback.badgeLabel}
        </span>
      </div>

      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
        {feedback.message}
      </p>

      {feedback.tier !== "IDLE" && (
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span>{feedback.progressSummary}</span>
            <span>{feedback.goalPercent}%</span>
          </div>
          <div className="flex w-full h-2 rounded-full bg-slate-950/70 overflow-hidden border border-slate-800">
            <div
              className={`h-full transition-all ${TONE_BAR_CLASSES[feedback.tone]}`}
              style={{ width: `${clampedBarWidth}%` }}
            />
          </div>
        </div>
      )}

      <span className="text-xs font-medium text-slate-400">
        {feedback.multiplierNote}
      </span>
    </section>
  );
};
