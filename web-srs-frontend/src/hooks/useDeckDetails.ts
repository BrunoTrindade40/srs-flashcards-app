import { useMutation, useQuery } from "@apollo/client/react";
import { useCallback, useMemo, useState } from "react";
import type { Reference } from "@apollo/client/core";
import {
  DELETE_DECK,
  GET_DECK_DETAILS,
  TOGGLE_DECK_ARCHIVE,
} from "../lib/graphql/deck";
import { REMOVE_FLASHCARD, UPDATE_FLASHCARD } from "../lib/graphql/flashcard";
import { GET_DAILY_STUDY_POLICY } from "../lib/graphql/study";
import { useToast } from "./useToast";
import type { CardState, GetDeckDetailsQuery } from "../gql/graphql";

type QueryDeck = NonNullable<GetDeckDetailsQuery["deck"]>;
export type FlashcardItem = NonNullable<QueryDeck["flashcards"]>[number];

export interface EditingCardState {
  id: string;
  frontContent: string;
  backContent: string;
  sourceContext: string | null;
  aiModelSource: string | null;
  isEditedAfterAi: boolean;
  state: CardState;
}

const CARDS_PER_PAGE = 20;

export function useDeckDetails(deckId: string | null) {
  const { showToast } = useToast();
  const [visibleCount, setVisibleCount] = useState(CARDS_PER_PAGE);

  const { data, loading, error } = useQuery(GET_DECK_DETAILS, {
    variables: { id: deckId ?? "" },
    skip: !deckId,
    fetchPolicy: "cache-and-network",
  });

  // Consulta complementar para exibir banner de pausa (RN09/RN10) e respeitar o Caminho 1 no cache otimista.
  const { data: policyData } = useQuery(GET_DAILY_STUDY_POLICY, {
    skip: !deckId,
    fetchPolicy: "cache-and-network",
  });

  const dailyStudyPolicy = policyData?.dailyStudyPolicy ?? null;
  const isNewCardsSuspended = dailyStudyPolicy?.newCardsSuspended ?? false;

  const deck = data?.deck ?? null;
  const allFlashcards = useMemo(
    () => deck?.flashcards ?? [],
    [deck?.flashcards],
  );
  const totalCount = allFlashcards.length;

  // 🟢 CORRIGIDO: Mapeamento defensivo com memoização.
  // O array é sanitizado na fronteira lógica, convertendo qualquer 'undefined'
  // gerado pelo Apollo Codegen em 'null' absoluto antes de atingir a UI.
  const visibleFlashcards = useMemo(() => {
    return allFlashcards.slice(0, visibleCount).map((card) => ({
      id: card.id,
      frontContent: card.frontContent,
      backContent: card.backContent,
      sourceContext: card.sourceContext ?? null,
      aiModelSource: card.aiModelSource ?? null,
      isEditedAfterAi: card.isEditedAfterAi,
      // Garantia defensiva: cartões recém-criados sem registro prévio iniciam como NEW
      state: card.state ?? "NEW",
    }));
  }, [allFlashcards, visibleCount]);

  const hasMore = visibleCount < totalCount;

  const handleLoadMore = useCallback(() => {
    setVisibleCount((prev) => prev + CARDS_PER_PAGE);
  }, []);

  const [removeFlashcard] = useMutation(REMOVE_FLASHCARD);
  const [updateFlashcard] = useMutation(UPDATE_FLASHCARD);
  const [deleteDeck, { loading: deletingDeck }] = useMutation(DELETE_DECK);
  const [toggleDeckArchive] = useMutation(TOGGLE_DECK_ARCHIVE);

  // Extração Primitiva para proteção de referência (Regra 14)
  const isArchived = deck?.isArchived ?? false;
  const deckTitle = deck?.title ?? "";
  const deckDescription = deck?.description ?? null;
  const deckSourceLanguage = deck?.sourceLanguage ?? null;
  const deckTargetLanguage = deck?.targetLanguage ?? null;
  const deckDueCardsCount = deck?.dueCardsCount ?? 0;

  const handleToggleArchive = useCallback(async (): Promise<boolean> => {
    if (!deckId) return false;
    try {
      // RF02: utiliza a mutation dedicada `toggleDeckArchive`, que recalcula `dueCardsCount`
      // no backend e não depende do filtro `isArchived: false`.
      await toggleDeckArchive({
        variables: { id: deckId },
        optimisticResponse: {
          __typename: "Mutation",
          toggleDeckArchive: {
            __typename: "Deck",
            id: deckId,
            title: deckTitle,
            description: deckDescription,
            sourceLanguage: deckSourceLanguage,
            targetLanguage: deckTargetLanguage,
            isArchived: !isArchived,
            dueCardsCount: !isArchived ? 0 : deckDueCardsCount,
          },
        },
      });
      showToast(
        isArchived
          ? "Baralho desarquivado com sucesso."
          : "Baralho arquivado com sucesso.",
        "success",
      );
      return true;
    } catch (err: unknown) {
      if (err instanceof Error) {
        showToast(`Erro de conexão. Ação revertida: ${err.message}`, "error");
      }
      return false;
    }
  }, [
    deckId,
    isArchived,
    deckTitle,
    deckDescription,
    deckSourceLanguage,
    deckTargetLanguage,
    deckDueCardsCount,
    toggleDeckArchive,
    showToast,
  ]);

  const handleSaveEdit = useCallback(
    (
      cardId: string,
      frontContent: string,
      backContent: string,
      sourceContext: string | null,
      resetProgress: boolean,
      aiModelSource: string | null,
      isEditedAfterAi: boolean,
      currentState: CardState,
      hasContentChanged: boolean,
    ): void => {
      // Retorno alterado para void (Fire and Forget — Optimistic UI)
      const nextEditedAfterAi = aiModelSource !== null ? true : isEditedAfterAi;
      // RN07 (Leech Protection): editar Frente ou Verso de um cartão SUSPENDED
      // obriga reativação para NEW tanto no optimisticResponse quanto no payload do backend.
      const willReactivateLeech =
        currentState === "SUSPENDED" && hasContentChanged;
      const effectiveResetProgress = resetProgress || willReactivateLeech;
      const optimisticState: CardState = effectiveResetProgress
        ? "NEW"
        : currentState;
      // Caminho 1 (RN09/RN10): quando novos cartões estão suspensos, um cartão resetado/reativado
      // retorna para `CardState.NEW` no banco, mas aguarda o próximo ciclo elegível fora da fila de hoje.
      const shouldIncrementDueCount =
        !isNewCardsSuspended &&
        effectiveResetProgress &&
        (currentState === "SUSPENDED" || currentState === "REVIEW");

      updateFlashcard({
        variables: {
          data: {
            id: cardId,
            frontContent,
            backContent,
            sourceContext,
            resetProgress: effectiveResetProgress,
          },
        },
        // SUGESTÃO APLICADA: UI Otimista para Edição de Flashcards
        optimisticResponse: {
          __typename: "Mutation",
          updateFlashcard: {
            __typename: "Flashcard",
            id: cardId,
            frontContent,
            backContent,
            sourceContext: sourceContext ?? null,
            imageUrl: null, // MVP Fase 1: Injeção segura de nulidade para mídias
            audioUrl: null, // MVP Fase 1
            aiModelSource,
            isEditedAfterAi: nextEditedAfterAi,
            state: optimisticState,
          },
        },
        update(cache) {
          if (!shouldIncrementDueCount || !deckId) return;
          const normalizedDeckId = cache.identify({
            id: deckId,
            __typename: "Deck",
          });
          if (!normalizedDeckId) return;

          cache.modify({
            id: normalizedDeckId,
            fields: {
              // Cartão reativado (SUSPENDED -> NEW) ou resetado (REVIEW -> NEW) volta à fila de hoje
              dueCardsCount(existingCount: unknown = 0) {
                return typeof existingCount === "number"
                  ? existingCount + 1
                  : 1;
              },
            },
          });
        },
      }).catch((err: unknown) => {
        // Regra 16: Tratamento de Rollback Otimista
        if (err instanceof Error) {
          showToast(
            `Erro de rede. A edição foi revertida: ${err.message}`,
            "error",
          );
        }
      });

      // Interface avança em 0ms com feedback contextual de reativação quando aplicável
      showToast(
        willReactivateLeech
          ? "Cartão reformulado e reativado para revisão!"
          : "Cartão atualizado com sucesso!",
        "success",
      );
    },
    [deckId, isNewCardsSuspended, updateFlashcard, showToast],
  );

  const handleConfirmDeleteCard = useCallback(
    async (cardId: string): Promise<boolean> => {
      try {
        await removeFlashcard({
          variables: { id: cardId },
          // SUGESTÃO APLICADA: Injeção de Deleção Otimista em O(1)
          optimisticResponse: {
            __typename: "Mutation",
            removeFlashcard: {
              __typename: "Flashcard",
              id: cardId, // Devolve o ID imutável para o cache reconhecer o alvo instantaneamente
            },
          },
          update(cache) {
            const normalizedId = cache.identify({
              id: cardId,
              __typename: "Flashcard",
            });

            if (deckId) {
              const normalizedDeckId = cache.identify({
                id: deckId,
                __typename: "Deck",
              });

              if (normalizedDeckId) {
                cache.modify({
                  id: normalizedDeckId,
                  fields: {
                    dueCardsCount(existingCount: unknown = 0, { readField }) {
                      if (typeof existingCount !== "number") {
                        return existingCount;
                      }

                      const deckRefs = readField("flashcards");
                      const targetRef = Array.isArray(deckRefs)
                        ? deckRefs.find(
                            (ref) => readField("id", ref) === cardId,
                          )
                        : undefined;
                      const cardState = targetRef
                        ? readField("state", targetRef)
                        : null;

                      const wasLikelyInQueue =
                        cardState === "NEW" ||
                        cardState === "LEARNING" ||
                        cardState === "RELEARNING";

                      return wasLikelyInQueue
                        ? Math.max(0, existingCount - 1)
                        : existingCount;
                    },
                  },
                });
              }
            }

            cache.evict({ id: normalizedId });
            cache.gc(); // Garbage Collection síncrono limpa a referência fantasma na hora
          },
        });
        showToast("Flashcard removido do baralho.", "success");
        return true;
      } catch (err: unknown) {
        if (err instanceof Error) {
          showToast(
            `Erro de rede. A ação foi revertida: ${err.message}`,
            "error",
          );
        }
        return false;
      }
    },
    [deckId, removeFlashcard, showToast],
  );

  const handleConfirmDeleteDeck = useCallback(async (): Promise<boolean> => {
    if (!deckId) return false;
    try {
      await deleteDeck({
        variables: { id: deckId },
        update(cache) {
          cache.modify({
            fields: {
              myDecks(
                existingDeckRefs: readonly Reference[] = [],
                { readField },
              ) {
                return existingDeckRefs.filter(
                  (ref) => readField("id", ref) !== deckId,
                );
              },
            },
          });
          const normalizedDeckId = cache.identify({
            id: deckId,
            __typename: "Deck",
          });
          cache.evict({ id: normalizedDeckId });
          cache.gc();
        },
      });
      showToast("Baralho excluído permanentemente.", "success");
      return true;
    } catch (err: unknown) {
      if (err instanceof Error) {
        showToast(`Erro ao excluir baralho: ${err.message}`, "error");
      }
      return false;
    }
  }, [deckId, deleteDeck, showToast]);

  return {
    deck,
    dailyStudyPolicy,
    loading,
    error,
    visibleFlashcards,
    totalCount,
    hasMore,
    handleLoadMore,
    deletingDeck,
    handleSaveEdit,
    handleConfirmDeleteCard,
    handleConfirmDeleteDeck,
    handleToggleArchive,
  };
}
