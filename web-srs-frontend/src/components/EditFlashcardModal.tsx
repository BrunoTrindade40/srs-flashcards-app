import React, { useState } from "react";
import { validateFlashcardInput } from "../domain/validators";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { useToast } from "../hooks/useToast";
import type { EditFlashcardModalProps } from "./EditFlashcardModal.types";
import { MarkdownRenderer } from "./MarkdownRenderer";

export const EditFlashcardModal: React.FC<EditFlashcardModalProps> = ({
  initialFrontContent,
  initialBackContent,
  initialSourceContext,
  initialState,
  onClose,
  onSave,
}) => {
  const { showToast } = useToast();
  const [frontContent, setFrontContent] = useState(initialFrontContent);
  const [backContent, setBackContent] = useState(initialBackContent);
  const [sourceContext, setSourceContext] = useState(
    initialSourceContext ?? "",
  );
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  // Correção CRÍTICA: Aplicação incondicional do Focus Trap no ciclo de edição (A11y)
  const modalRef = useFocusTrap(true, onClose);

  const isSuspended = initialState === "SUSPENDED";
  const isNewCard = initialState === "NEW";
  const hasContentChanged =
    frontContent.trim() !== initialFrontContent.trim() ||
    backContent.trim() !== initialBackContent.trim();

  // RN02: A confirmação de reset de métricas FSRS-6 só faz sentido para cartões
  // que já possuem histórico cognitivo ativo (LEARNING, REVIEW, RELEARNING) e tiveram
  // Frente ou Verso alterados. Cartões NEW ou mudanças apenas de contexto salvam direto.
  const requiresRn02Confirmation =
    !isSuspended && !isNewCard && hasContentChanged;

  const handleFinalSubmit = (resetProgress: boolean) => {
    onSave(
      frontContent.trim(),
      backContent.trim(),
      sourceContext.trim() ? sourceContext.trim() : null,
      resetProgress,
    );
  };

  const handleFirstSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Padrão Bouncer centralizado (Base Canônica §36)
    const validationError = validateFlashcardInput(
      frontContent,
      backContent,
      sourceContext,
    );

    if (validationError) {
      showToast(validationError, "error");
      return;
    }

    // RN07 (Leech Protection — Opção 1A): cartão suspenso salva direto com
    // resetProgress = hasContentChanged (reativa como NEW se reformulado).
    if (isSuspended) {
      handleFinalSubmit(hasContentChanged);
      return;
    }

    // RN02 condicional (Item 6B): pula etapa 2 quando não há histórico cognitivo
    // nem mudança semântica na Frente/Verso, reduzindo fricção na edição.
    if (!requiresRn02Confirmation) {
      handleFinalSubmit(false);
      return;
    }

    setStep(2);
  };

  const primaryButtonLabel = isSuspended
    ? hasContentChanged
      ? "Salvar e Reativar"
      : "Salvar Alterações"
    : requiresRn02Confirmation
      ? "Avançar"
      : "Salvar Alterações";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
      {/* Correção de A11y: Injeção da referência do DOM e declaração ARIA */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-800 p-5 shrink-0 bg-slate-900/50">
          <h2 className="text-lg font-bold text-slate-100">
            {step === 1
              ? "Editar Flashcard"
              : "Atenção: Impacto no Aprendizado"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-300 transition-colors p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* UI05 - Curadoria Visual (Edição vs Preview AST) em Flexbox estrito */}
        {step === 1 && (
          <div className="flex border-b border-slate-800 bg-slate-950/40 px-6 py-2 gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsPreviewMode(false)}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                !isPreviewMode
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              ✏️ Edição
            </button>
            <button
              type="button"
              onClick={() => setIsPreviewMode(true)}
              className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                isPreviewMode
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              👁️ Curadoria Visual (Preview AST)
            </button>
          </div>
        )}

        {step === 1 ? (
          <form
            onSubmit={handleFirstSubmit}
            className="p-6 flex flex-col gap-5 overflow-y-auto"
          >
            {isSuspended && (
              <div className="flex flex-col gap-1 p-3.5 bg-fuchsia-950/30 border border-fuchsia-700/60 rounded-xl">
                <span className="text-xs font-bold text-fuchsia-300 uppercase tracking-wider">
                  Cartão suspenso por excesso de falhas (Leech Protection)
                </span>
                <p className="text-xs text-fuchsia-200/80 leading-relaxed">
                  Ao alterar a Frente ou o Verso, este cartão será reativado
                  automaticamente como Novo para retornar à sua fila de estudos.
                </p>
              </div>
            )}

            {/* Base Canônica §22: montagem condicional direta evita duplicar DOM pesado */}
            {!isPreviewMode ? (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-semibold text-amber-500 uppercase tracking-wider flex justify-between items-center">
                    <span>Frente (Estímulo)</span>
                    <span className="text-[10px] text-slate-500 lowercase font-normal">
                      Markdown & LaTeX
                    </span>
                  </label>
                  <textarea
                    value={frontContent}
                    onChange={(e) => setFrontContent(e.target.value)}
                    className="w-full h-28 px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/50 resize-none font-mono transition-colors"
                    required
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label className="text-xs font-semibold text-emerald-500 uppercase tracking-wider flex justify-between items-center">
                    <span>Verso (Resposta Oculta)</span>
                    <span className="text-[10px] text-slate-500 lowercase font-normal">
                      Markdown & LaTeX
                    </span>
                  </label>
                  <textarea
                    value={backContent}
                    onChange={(e) => setBackContent(e.target.value)}
                    className="w-full h-32 px-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 resize-none font-mono transition-colors"
                    required
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col md:flex-row gap-4 w-full">
                <div className="flex flex-col flex-1 gap-2 bg-slate-950 p-5 rounded-xl border border-slate-800 min-h-48 overflow-y-auto">
                  <span className="text-xs font-bold text-amber-500 uppercase tracking-wider border-b border-slate-800/80 pb-2 mb-1">
                    Frente (Preview AST)
                  </span>
                  {frontContent.trim() ? (
                    <MarkdownRenderer
                      content={frontContent}
                      className="text-slate-200 prose-invert prose-amber [&_.katex]:text-slate-100"
                    />
                  ) : (
                    <span className="text-xs text-slate-500 italic">
                      Nenhum conteúdo digitado para a frente.
                    </span>
                  )}
                </div>

                <div className="flex flex-col flex-1 gap-2 bg-slate-950 p-5 rounded-xl border border-slate-800 min-h-48 overflow-y-auto">
                  <span className="text-xs font-bold text-emerald-500 uppercase tracking-wider border-b border-slate-800/80 pb-2 mb-1">
                    Verso (Preview AST)
                  </span>
                  {backContent.trim() ? (
                    <MarkdownRenderer
                      content={backContent}
                      className="text-slate-200 prose-invert prose-amber [&_.katex]:text-slate-100"
                    />
                  ) : (
                    <span className="text-xs text-slate-500 italic">
                      Nenhum conteúdo digitado para o verso.
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Contexto de Origem / Referencial (Opcional)
              </label>
              <input
                type="text"
                value={sourceContext}
                onChange={(e) => setSourceContext(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-slate-700 font-sans transition-colors"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!frontContent.trim() || !backContent.trim()}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all cursor-pointer disabled:opacity-50 shadow-sm"
              >
                {primaryButtonLabel}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 flex flex-col gap-6 overflow-y-auto">
            <div className="flex flex-col gap-3">
              <p className="text-sm text-slate-300 leading-relaxed">
                Você alterou o conteúdo deste cartão. Alterações significativas
                mudam o conceito e exigem reiniciar o agendamento cognitivo.
              </p>
              <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-xl flex flex-col gap-2">
                <span className="text-xs font-bold text-amber-500">
                  SE FOI UMA MUDANÇA ESTRUTURAL:
                </span>
                <p className="text-xs text-amber-200/70">
                  Mudou o conceito primário. O histórico será limpo e o cartão
                  voltará para a fila de "Novos".
                </p>
              </div>
              <div className="flex flex-col gap-2 p-4 bg-emerald-950/20 border border-emerald-900/50 rounded-xl">
                <span className="text-xs font-bold text-emerald-500">
                  SE FOI APENAS CORREÇÃO DE ERRO:
                </span>
                <p className="text-xs text-emerald-200/70">
                  Pequenas correções ortográficas. O progresso estatístico e o
                  agendamento atual serão preservados.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full sm:w-auto px-4 py-2 text-xs font-medium text-slate-400 hover:text-slate-200 cursor-pointer transition-colors"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => handleFinalSubmit(false)}
                className="w-full sm:w-auto px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-800/50 font-bold rounded-xl text-xs transition-all cursor-pointer shadow-sm"
              >
                Manter Progresso
              </button>
              <button
                type="button"
                onClick={() => handleFinalSubmit(true)}
                className="w-full sm:w-auto px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl text-xs transition-all cursor-pointer shadow-sm"
              >
                Resetar Progresso
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
