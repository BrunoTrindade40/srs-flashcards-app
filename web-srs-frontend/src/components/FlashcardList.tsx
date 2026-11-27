import React, { useCallback } from "react";
import { FsrsStateBadge } from "./FsrsStateBadge";
import { MarkdownRenderer } from "./MarkdownRenderer";
import type {
  FlashcardItemProps,
  FlashcardListProps,
} from "./FlashcardList.types";

const FlashcardListItem: React.FC<FlashcardItemProps> = React.memo(
  ({
    id,
    frontContent,
    backContent,
    sourceContext,
    aiModelSource,
    isEditedAfterAi,
    state,
    onEdit,
    onDelete,
  }) => {
    const isSuspended = state === "SUSPENDED";

    const handleEdit = useCallback(() => {
      onEdit({
        id,
        frontContent,
        backContent,
        // Garantia defensiva (Fail-Safe): Coalescência interceptando qualquer nulidade residual
        sourceContext: sourceContext ?? null,
        aiModelSource,
        isEditedAfterAi,
        state,
      });
    }, [
      id,
      frontContent,
      backContent,
      sourceContext,
      aiModelSource,
      isEditedAfterAi,
      state,
      onEdit,
    ]);

    const handleDelete = useCallback(() => {
      onDelete(id);
    }, [id, onDelete]);

    return (
      <div
        className={`flex flex-col md:flex-row justify-between items-start md:items-center bg-slate-900 border p-5 rounded-xl gap-4 transition-all shadow-sm ${
          isSuspended
            ? "border-fuchsia-800/60 hover:border-fuchsia-700/80"
            : "border-slate-800 hover:border-slate-700"
        }`}
      >
        <div className="flex flex-col flex-1 gap-3 w-full overflow-hidden">
          {/* RN07 (Leech Protection): Exibe o estado FSRS-6 em todos os cartões para dar
              visibilidade imediata quando um cartão for suspenso por excesso de falhas */}
          <div className="flex flex-wrap items-center gap-2">
            <FsrsStateBadge rawState={state} />
            {isSuspended && (
              <span className="text-[11px] font-medium text-fuchsia-300/90">
                Excesso de falhas — edite Frente ou Verso para reativar
              </span>
            )}
          </div>

          {/* [STAND BY - FASE 3 / RF13]: Selos de proveniência IA (UC16) ocultos na Fase 1 (MVP)
          {aiModelSource !== null && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/30">
                <span>✨ IA</span>
                <span className="text-indigo-400/80 font-mono lowercase">
                  {aiModelSource}
                </span>
              </span>
              {isEditedAfterAi && (
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/30">
                  Editado pós-IA
                </span>
              )}
            </div>
          )}
          */}

          <div className="flex flex-col md:flex-row flex-1 gap-6 w-full overflow-hidden">
            <div className="flex flex-col flex-1 gap-1 min-w-0">
              <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider">
                Frente
              </span>
              <MarkdownRenderer
                content={frontContent}
                className="text-slate-300 prose-invert prose-amber [&_.katex]:text-slate-200"
              />
            </div>
            <div className="flex flex-col flex-1 gap-1 min-w-0 border-t md:border-t-0 md:border-l border-slate-800/50 pt-3 md:pt-0 md:pl-6">
              <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider">
                Verso
              </span>
              <MarkdownRenderer
                content={backContent}
                className="text-slate-300 prose-invert prose-amber [&_.katex]:text-slate-200"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-2 self-end md:self-center border-t md:border-t-0 border-slate-800/50 pt-3 md:pt-0 w-full md:w-auto justify-end">
          <button
            onClick={handleEdit}
            className="px-3 py-1.5 text-xs font-semibold bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-slate-100 rounded border border-slate-700 transition-colors cursor-pointer shadow-sm"
          >
            Editar
          </button>
          <button
            onClick={handleDelete}
            className="px-3 py-1.5 text-xs font-semibold bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 hover:text-rose-300 rounded border border-rose-900/50 transition-colors cursor-pointer shadow-sm"
          >
            Excluir
          </button>
        </div>
      </div>
    );
  },
);

// ==============================================================================
// Componente Pai Orquestrador
// ==============================================================================

export const FlashcardList: React.FC<FlashcardListProps> = ({
  flashcards,
  totalCount,
  hasMore,
  onLoadMore,
  onEditCard,
  onDeleteCard,
}) => {
  const hasCards = flashcards.length > 0;
  const isPartiallyVisible = totalCount > flashcards.length;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold text-slate-100">
        {isPartiallyVisible
          ? `Cartões no Baralho (Exibindo ${flashcards.length} de ${totalCount})`
          : `Cartões no Baralho (${totalCount})`}
      </h2>

      {!hasCards ? (
        <div className="p-8 bg-slate-900/50 border border-slate-800 rounded-xl text-center text-slate-400 flex items-center justify-center shadow-sm">
          <span>Nenhum cartão cadastrado neste baralho ainda.</span>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {flashcards.map((card) => (
            <FlashcardListItem
              key={card.id}
              id={card.id}
              frontContent={card.frontContent}
              backContent={card.backContent}
              // O repasse agora é nativamente matemático e suportado pelo schema: `string | null`
              sourceContext={card.sourceContext}
              aiModelSource={card.aiModelSource}
              isEditedAfterAi={card.isEditedAfterAi}
              state={card.state}
              onEdit={onEditCard}
              onDelete={onDeleteCard}
            />
          ))}

          {hasMore && (
            <div className="flex justify-center pt-4 w-full">
              <button
                onClick={onLoadMore}
                className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition-colors cursor-pointer border border-slate-700 shadow-sm flex items-center justify-center gap-2"
              >
                Carregar Mais Cartões
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
