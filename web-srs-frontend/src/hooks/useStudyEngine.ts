import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useMutation,
  useQuery,
  useSuspenseQuery,
  useApolloClient,
} from "@apollo/client/react";
import { useNavigate } from "react-router-dom";
import type { ApolloCache, Reference } from "@apollo/client/core";
import { GET_DUE_FLASHCARDS, SUBMIT_REVIEW } from "../lib/graphql/study";
import { GET_ME } from "../lib/graphql/settings";
import { type CardState } from "../gql/graphql";
import {
  getLocalStudyDayEndMs,
  isCardEligibleForStudyDay,
} from "../domain/studyQueue";
import { useToast } from "./useToast";

const MAX_REENQUEUES_PER_CARD = 3;

const isStillLearning = (state: CardState | null): boolean =>
  state === "LEARNING" || state === "RELEARNING";

const updateSessionQueue = (
  // 1. Correção Definitiva [Base Canônica §4]: ApolloCache na v4.2.7 não recebe parâmetro genérico.
  cache: ApolloCache,
  reviewedId: string,
  shouldReenqueue: boolean,
  reenqueueCounts: Map<string, number>,
): void => {
  cache.modify({
    fields: {
      // 2. Correção Definitiva [Base Canônica §2, §4]: Chave literal estática 'dueFlashcards'
      // permite ao TypeScript inferir '{ readField }' nativamente como ModifierDetails sem 'any'.
      dueFlashcards(existingRefs: readonly Reference[] = [], { readField }) {
        const reviewedRef = existingRefs.find(
          (ref) => readField("id", ref) === reviewedId,
        );
        const withoutReviewed = existingRefs.filter(
          (ref) => readField("id", ref) !== reviewedId,
        );

        if (!shouldReenqueue || !reviewedRef) return withoutReviewed;

        const count = reenqueueCounts.get(reviewedId) ?? 0;
        if (count >= MAX_REENQUEUES_PER_CARD) return withoutReviewed;

        reenqueueCounts.set(reviewedId, count + 1);
        return [...withoutReviewed, reviewedRef];
      },
    },
  });
};

export const useStudyEngine = (deckId: string | null) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const client = useApolloClient();
  const apolloCache = client.cache;

  const { data } = useSuspenseQuery(GET_DUE_FLASHCARDS, {
    variables: { deckId: deckId ?? "" },
    fetchPolicy: "cache-and-network",
  });

  // RN06: Lê o `dailyRolloverTime` do usuário em `cache-first` (Zero-Overfetching quando já está no cache do Dashboard),
  // alinhando o filtro temporal defensivo do cliente ao horário de virada configurado pelo estudante.
  const { data: meData } = useQuery(GET_ME, {
    fetchPolicy: "cache-first",
  });

  const rawDueFlashcards = data?.dueFlashcards ?? null;
  // Extração primitiva estável para o array de dependências (Base Canônica §10, §14)
  const userRolloverTime = meData?.me?.dailyRolloverTime ?? null;

  // Lazy Init (Base Canônica §3): captura o instante de abertura da sessão uma única vez
  const [sessionOpenedAtMs] = useState<number>(() => Date.now());

  // Calcula o fim do dia lógico local usando o `dailyRolloverTime` do perfil (fallback seguro em "04:00")
  const studyDayEndMs = useMemo(
    () => getLocalStudyDayEndMs(new Date(sessionOpenedAtMs), userRolloverTime),
    [sessionOpenedAtMs, userRolloverTime],
  );

  const queue = useMemo(() => {
    const cards = rawDueFlashcards ?? [];
    return cards.filter((card) =>
      isCardEligibleForStudyDay(card, studyDayEndMs),
    );
  }, [rawDueFlashcards, studyDayEndMs]);

  const currentCard = queue[0] ?? null;
  const nextCard = queue[1] ?? null;
  const totalCards = queue.length;

  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const startTimeRef = useRef<number>(0);
  const reenqueueCountsRef = useRef<Map<string, number>>(new Map());

  // RN14: Rastreio intra-sessão para a Fase de Codificação de cartões Novos
  const encodedNewCardsRef = useRef<Set<string>>(new Set());

  const [submitReviewMutation] = useMutation(SUBMIT_REVIEW);

  // 3. Extração de primitivos estáveis [Base Canônica §10, §14]
  const currentCardId = currentCard?.id ?? null;
  const currentCardState = currentCard?.state ?? null;
  const hasCurrentCard = currentCardId !== null;

  useEffect(() => {
    if (currentCardId !== null) {
      startTimeRef.current = performance.now();
    }
  }, [currentCardId]);

  useEffect(() => {
    reenqueueCountsRef.current.clear();
    encodedNewCardsRef.current.clear();
  }, [deckId]);

  const handleShowAnswer = useCallback(() => {
    if (!isFlipped && hasCurrentCard) {
      setIsFlipped(true);
    }
  }, [isFlipped, hasCurrentCard]);

  const handleRating = useCallback(
    async (rating: number) => {
      if (!currentCardId || !deckId) return;

      // RN14: Cartão Novo na 1ª exposição da sessão vai para o final da fila
      // independentemente do Rating escolhido, sem acionar o FSRS-6 no Backend.
      const isCardNew = currentCardState === "NEW" || currentCardState === null;
      const hasBeenEncoded = encodedNewCardsRef.current.has(currentCardId);

      if (isCardNew && !hasBeenEncoded) {
        encodedNewCardsRef.current.add(currentCardId);
        setIsFlipped(false);
        startTimeRef.current = performance.now();

        updateSessionQueue(
          apolloCache,
          currentCardId,
          true,
          reenqueueCountsRef.current,
        );
        return;
      }

      const rawDurationMs =
        startTimeRef.current > 0
          ? Math.round(performance.now() - startTimeRef.current)
          : 0;

      setIsFlipped(false);
      startTimeRef.current = performance.now();

      try {
        const result = await submitReviewMutation({
          variables: {
            flashcardId: currentCardId,
            rating,
            reviewDurationMs: rawDurationMs,
          },
          optimisticResponse: {
            __typename: "Mutation",
            submitReview: {
              __typename: "ReviewResult",
              state: rating <= 2 ? "LEARNING" : "REVIEW",
            },
          },
          update(cache, { data }) {
            const resultingState = data?.submitReview?.state ?? null;
            const shouldReenqueue = isStillLearning(resultingState);

            updateSessionQueue(
              cache,
              currentCardId,
              shouldReenqueue,
              reenqueueCountsRef.current,
            );
          },
        });

        // RN07 (Leech Protection): notifica o estudante sem interromper o fluxo Zero-Latency
        // quando a resposta faz o cartão atingir o limite de lapsos e ser suspenso.
        if (result.data?.submitReview?.state === "SUSPENDED") {
          showToast(
            "Cartão suspenso por excesso de falhas (Leech). Edite-o no baralho para reformular e reativar.",
            "info",
          );
        }
      } catch (err: unknown) {
        if (err instanceof Error) {
          console.error("Falha de sincronização cognitiva:", err.message);
        }
        showToast(
          "Erro de rede. O progresso falhou e o cartão retornará à fila.",
          "error",
        );
      }
    },
    [
      currentCardId,
      currentCardState,
      deckId,
      apolloCache,
      submitReviewMutation,
      showToast,
    ],
  );

  const handleExit = useCallback(() => {
    navigate("/dashboard");
  }, [navigate]);

  return {
    currentCard,
    nextCard,
    totalCards,
    isFlipped,
    handleShowAnswer,
    handleRating,
    handleExit,
  };
};
