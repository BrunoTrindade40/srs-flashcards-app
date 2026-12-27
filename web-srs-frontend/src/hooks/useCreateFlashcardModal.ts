// src/hooks/useCreateFlashcardModal.ts
import { useMutation } from "@apollo/client/react";
import { useCallback, useState } from "react";
import { CREATE_FLASHCARD } from "../lib/graphql/flashcard";
import { GET_DAILY_STUDY_POLICY } from "../lib/graphql/study";
import { useToast } from "./useToast";
import type { Reference } from "@apollo/client/core";
// CORREÇÃO CRÍTICA: Importando a Única Fonte da Verdade do domínio
import { validateFlashcardInput } from "../domain/validators";

interface UseCreateFlashcardModalProps {
  deckId: string;
  onClose: () => void;
}

export function useCreateFlashcardModal({
  deckId,
  onClose,
}: UseCreateFlashcardModalProps) {
  const { showToast } = useToast();
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [sourceContext, setSourceContext] = useState("");
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  // Mutações Apollo e Manipulação O(1) de cache mantidas.
  const [createFlashcard, { loading }] = useMutation(CREATE_FLASHCARD, {
    update(cache, { data: mutationData }) {
      if (!mutationData?.createFlashcard) return;

      const deckCacheId = cache.identify({ __typename: "Deck", id: deckId });
      if (!deckCacheId) return;

      const policyCache = cache.readQuery({ query: GET_DAILY_STUDY_POLICY });
      const policy = policyCache?.dailyStudyPolicy ?? null;
      // Caminho 1 (RN09/RN10) + RN01: não incrementa `dueCardsCount` otimisticamente
      // quando cartões novos estão suspensos hoje ou a cota efetiva está zerada (`0`).
      const canIncrementDueCount =
        policy === null ||
        (!policy.newCardsSuspended && policy.effectiveNewCardLimit > 0);

      cache.modify({
        id: deckCacheId,
        fields: {
          flashcards(existingRefs: readonly Reference[] = [], { toReference }) {
            const newCardRef = toReference(mutationData.createFlashcard);
            if (!newCardRef) return existingRefs;
            return [...existingRefs, newCardRef];
          },
          // Sincroniza imediatamente `dueCardsCount` otimista no baralho (SSOT reconcilia no próximo fetch)
          dueCardsCount(existingCount: unknown = 0, { readField }) {
            const safeCount =
              typeof existingCount === "number" ? existingCount : 0;
            if (!canIncrementDueCount || readField("isArchived") === true) {
              return safeCount;
            }
            return safeCount + 1;
          },
        },
      });
    },
  });

  const handleClose = useCallback(() => {
    // REGRA APLICADA: A função resetForm() foi removida.
    // A injeção imperativa de strings vazias ("") milissegundos antes do
    // modal ser destruído pelo onClose() causa processamento inútil na thread do React.
    onClose();
  }, [onClose]);

  const handleSubmit = async (e?: React.SyntheticEvent<HTMLFormElement>) => {
    if (e) e.preventDefault();

    // Padrão Bouncer acionando o validador de domínio externo (SSOT)
    const validationError = validateFlashcardInput(front, back, sourceContext);

    if (validationError) {
      showToast(validationError, "error");
      return;
    }

    try {
      await createFlashcard({
        variables: {
          data: {
            deckId,
            frontContent: front.trim(),
            backContent: back.trim(),
            // Higienização limpa para Coalescência de Backend
            sourceContext: sourceContext.trim() ? sourceContext.trim() : null,
          },
        },
      });

      showToast("Flashcard criado com sucesso!", "success");
      handleClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        showToast(`Erro ao criar flashcard: ${err.message}`, "error");
      }
    }
  };

  return {
    front,
    setFront,
    back,
    setBack,
    sourceContext,
    setSourceContext,
    isPreviewMode,
    setIsPreviewMode,
    loading,
    handleSubmit,
    handleClose,
  };
}
