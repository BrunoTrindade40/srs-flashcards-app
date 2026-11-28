import React from "react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import type { GeneratedDraftCardProps } from "./GeneratedDraftCard.types";

export const GeneratedDraftCard: React.FC<GeneratedDraftCardProps> = React.memo(
  ({ index, draft, isPreviewMode, onToggleSelect, onUpdateField }) => {
    const isEdited =
      draft.frontContent.trim() !== draft.originalFrontContent.trim() ||
      draft.backContent.trim() !== draft.originalBackContent.trim();

    return (
      <div
        className={`flex flex-col gap-4 rounded-xl border p-4 transition-all ${
          draft.selected
            ? "bg-slate-950/90 border-amber-500/40 shadow-sm"
            : "bg-slate-950/40 border-slate-800/70 opacity-60"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-3">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={draft.selected}
              onChange={() => onToggleSelect(draft.localId)}
              className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-amber-500 cursor-pointer"
            />
            <span className="text-xs font-bold text-slate-200">
              Cartão #{index + 1}
            </span>
          </label>

          <div className="flex items-center gap-2">
            {isEdited && (
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/30">
                Editado pós-IA
              </span>
            )}
            <span
              className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full border ${
                draft.selected
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-slate-800 text-slate-500 border-slate-700"
              }`}
            >
              {draft.selected ? "Aprovado" : "Descartado"}
            </span>
          </div>
        </div>

        {!isPreviewMode ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col md:flex-row gap-4 w-full">
              <div className="flex flex-col flex-1 gap-1.5">
                <label className="text-[11px] font-bold text-amber-500 uppercase tracking-wider">
                  Frente (Estímulo)
                </label>
                <textarea
                  value={draft.frontContent}
                  onChange={(e) =>
                    onUpdateField(draft.localId, "frontContent", e.target.value)
                  }
                  disabled={!draft.selected}
                  rows={3}
                  className="w-full p-3 bg-slate-900 border border-slate-800 rounded-lg text-slate-100 text-xs focus:outline-none focus:border-amber-500/50 resize-y font-mono disabled:cursor-not-allowed"
                />
              </div>

              <div className="flex flex-col flex-1 gap-1.5">
                <label className="text-[11px] font-bold text-emerald-500 uppercase tracking-wider">
                  Verso (Resposta)
                </label>
                <textarea
                  value={draft.backContent}
                  onChange={(e) =>
                    onUpdateField(draft.localId, "backContent", e.target.value)
                  }
                  disabled={!draft.selected}
                  rows={3}
                  className="w-full p-3 bg-slate-900 border border-slate-800 rounded-lg text-slate-100 text-xs focus:outline-none focus:border-emerald-500/50 resize-y font-mono disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Contexto de Origem (Opcional)
              </label>
              <input
                type="text"
                value={draft.sourceContext}
                onChange={(e) =>
                  onUpdateField(draft.localId, "sourceContext", e.target.value)
                }
                disabled={!draft.selected}
                placeholder="Ex: Capítulo 2 - Conceito Central"
                className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-200 text-xs focus:outline-none focus:border-slate-700 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col md:flex-row gap-4 w-full">
              <div className="flex flex-col flex-1 gap-1.5 bg-slate-900 p-4 rounded-lg border border-slate-800 min-w-0">
                <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider border-b border-slate-800 pb-1.5">
                  Frente (Preview AST)
                </span>
                <MarkdownRenderer
                  content={draft.frontContent}
                  className="text-slate-200 prose-invert prose-amber [&_.katex]:text-slate-100"
                />
              </div>

              <div className="flex flex-col flex-1 gap-1.5 bg-slate-900 p-4 rounded-lg border border-slate-800 min-w-0">
                <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider border-b border-slate-800 pb-1.5">
                  Verso (Preview AST)
                </span>
                <MarkdownRenderer
                  content={draft.backContent}
                  className="text-slate-200 prose-invert prose-amber [&_.katex]:text-slate-100"
                />
              </div>
            </div>

            {draft.sourceContext.trim().length > 0 && (
              <div className="flex items-center gap-2 text-[11px] text-slate-400 bg-slate-900/70 px-3 py-1.5 rounded border border-slate-800/70">
                <span className="font-bold uppercase tracking-wider text-slate-500">
                  Contexto:
                </span>
                <span className="italic">{draft.sourceContext}</span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  },
);
