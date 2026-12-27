import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useSuspenseQuery } from "@apollo/client/react";
import { useNavigate } from "react-router-dom";
import type { ApolloCache, Reference } from "@apollo/client/core";
import {
  GET_CHAOS_STUDY_QUEUE,
  GET_DUE_FLASHCARDS,
  SUBMIT_REVIEW,
} from "../lib/graphql/study";
import { GET_ME } from "../lib/graphql/settings";
import type {
  CardState,
  GetDueFlashcardsQuery,
  StudyMode,
} from "../gql/graphql";
import {
  getLocalStudyDayEndMs,
  isCardEligibleForStudyDay,
} from "../domain/studyQueue";
import type { SessionCompletionProgress } from "../domain/studyFeedback";
import { useToast } from "./useToast";

const MAX_REENQUEUES_PER_CARD = 3;
const DEFAULT_CHAOS_LIMIT = 50;

type StudyQueueCard = NonNullable<
  GetDueFlashcardsQuery["dueFlashcards"]
>[number];

interface StudyQueueControllerConfig {
  mode: StudyMode;
  sessionKey: string;
  rawCards: readonly StudyQueueCard[] | null;
}

const isStillLearning = (state: CardState | null): boolean =>
  state === "LEARNING" || state === "RELEARNING";

/**
 * Prevê o estado FSRS-6 resultante para Optimistic UI (UI04 — Zero-Latency),
 * alinhado aos passos curtos do ts-fsrs (`enable_short_term: true`):
 * - Rating 1 (Errei) ou 2 (Difícil) -> permanece em aprendizagem (`LEARNING`/`RELEARNING`).
 * - Rating 4 (Fácil) -> gradua imediatamente para `REVIEW`.
 * - Rating 3 (Bom):
 *   * Se o cartão ainda é `NEW`, avança para `LEARNING` (step 1) e volta ao fim da fila (Learn Ahead),
 *     impedindo que a tela "Você está em dia!" pisque e o card reapareça 1s depois.
 *   * Se já está em `LEARNING`, `RELEARNING` ou `REVIEW`, tende a graduar/seguir em `REVIEW`.
 */
const predictOptimisticState = (
  currentState: CardState | null,
  rating: number,
): CardState => {
  if (rating <= 2) {
    return currentState === "REVIEW" || currentState === "RELEARNING"
      ? "RELEARNING"
      : "LEARNING";
  }
  if (rating === 3 && (currentState === "NEW" || currentState === null)) {
    return "LEARNING";
  }
  return "REVIEW";
};

/**
 * Atualiza a fila intra-sessão (`dueFlashcards` ou `chaosStudyQueue`) e sincroniza
 * o estado do cartão no InMemoryCache.
 * Por que esta função é pura (sem mutar `Map`s de contagem)?
 * Porque o `update` do Apollo Client é invocado duas vezes por mutation com
 * `optimisticResponse` (camada otimista e resposta real); mutar contadores aqui dentro
 * duplicaria a contagem de re-enfileiramentos permitidos.
 */
const updateSessionQueue = (
  cache: ApolloCache,
  reviewedId: string,
  resultingState: CardState | null,
  canReenqueue: boolean,
  mode: StudyMode,
): void => {
  // Mantém o estado cognitivo do cartão sincronizado no cache do Apollo Client,
  // garantindo que na próxima aparição intra-sessão o Optimistic UI saiba que o cartão
  // já saiu de `NEW` para `LEARNING`/`RELEARNING`.
  if (resultingState) {
    const flashcardCacheId = cache.identify({
      __typename: "Flashcard",
      id: reviewedId,
    });
    if (flashcardCacheId) {
      cache.modify({
        id: flashcardCacheId,
        fields: {
          state: () => resultingState,
        },
      });
    }
  }

  const shouldReenqueue = isStillLearning(resultingState) && canReenqueue;

  if (mode === "CHAOS") {
    cache.modify({
      fields: {
        // Chave literal estática 'chaosStudyQueue' preserva inferência nativa de `readField` sem `any`.
        chaosStudyQueue(
          existingRefs: readonly Reference[] = [],
          { readField },
        ) {
          const reviewedRef = existingRefs.find(
            (ref) => readField("id", ref) === reviewedId,
          );
          const withoutReviewed = existingRefs.filter(
            (ref) => readField("id", ref) !== reviewedId,
          );

          if (!shouldReenqueue || !reviewedRef) return withoutReviewed;
          return [...withoutReviewed, reviewedRef];
        },
      },
    });
    return;
  }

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
        return [...withoutReviewed, reviewedRef];
      },
    },
  });
};

/**
 * Núcleo compartilhado entre a sessão padrão (`STANDARD`) e o Modo Chaos (`CHAOS`).
 * Garante comportamento idêntico de telemetria (`performance.now`), Optimistic UI,
 * Learn Ahead (`RN03`), notificação de Leech (`RN07`) e atalhos sem violar Rules of Hooks.
 */
const useStudyQueueController = ({
  mode,
  sessionKey,
  rawCards,
}: StudyQueueControllerConfig) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  // RN06: Lê o `dailyRolloverTime` do usuário em `cache-first` (Zero-Overfetching quando já está no cache do Dashboard),
  // alinhando o filtro temporal defensivo do cliente ao horário de virada configurado pelo estudante.
  const { data: meData } = useQuery(GET_ME, {
    fetchPolicy: "cache-first",
  });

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
    const cards = rawCards ?? [];
    return cards.filter(
      (card) =>
        isCardEligibleForStudyDay(card, studyDayEndMs) &&
        // RN05: Modo Chaos nunca exibe cartões inéditos (`NEW`) em cache desatualizado
        (mode !== "CHAOS" || card.state !== "NEW"),
    );
  }, [mode, rawCards, studyDayEndMs]);

  const currentCard = queue[0] ?? null;
  const nextCard = queue[1] ?? null;
  const totalCards = queue.length;

  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [telemetryRecord, setTelemetryRecord] = useState<{
    sessionKey: string;
    progress: SessionCompletionProgress;
  } | null>(null);
  const startTimeRef = useRef<number>(0);
  const reenqueueCountsRef = useRef<Map<string, number>>(new Map());

  const [submitReviewMutation] = useMutation(SUBMIT_REVIEW);

  // Deriva telemetria vinculada à sessão ativa sem chamar setState em useEffect
  const lastReviewTelemetry =
    telemetryRecord?.sessionKey === sessionKey
      ? telemetryRecord.progress
      : null;

  // 3. Extração de primitivos estáveis [Base Canônica §10, §14]
  const currentCardId = currentCard?.id ?? null;
  const currentCardState = currentCard?.state ?? null;
  const hasCurrentCard = currentCardId !== null;
  const userMaxDailyReviews = meData?.me?.maxDailyReviews ?? 100;
  const lastReviewedToday = lastReviewTelemetry?.reviewedToday ?? 0;
  const lastMaxReviews =
    lastReviewTelemetry?.maxDailyReviews ?? userMaxDailyReviews;
  const lastAppliedMultiplier = lastReviewTelemetry?.appliedMultiplier ?? 1;

  useEffect(() => {
    if (currentCardId !== null) {
      startTimeRef.current = performance.now();
    }
  }, [currentCardId]);

  useEffect(() => {
    reenqueueCountsRef.current.clear();
  }, [sessionKey]);

  const handleShowAnswer = useCallback(() => {
    if (!isFlipped && hasCurrentCard) {
      setIsFlipped(true);
    }
  }, [isFlipped, hasCurrentCard]);

  const handleRating = useCallback(
    async (rating: number) => {
      if (!currentCardId || !sessionKey) return;

      const currentReenqueueCount =
        reenqueueCountsRef.current.get(currentCardId) ?? 0;
      const canReenqueue = currentReenqueueCount < MAX_REENQUEUES_PER_CARD;

      const rawDurationMs =
        startTimeRef.current > 0
          ? Math.round(performance.now() - startTimeRef.current)
          : 0;

      setIsFlipped(false);
      startTimeRef.current = performance.now();

      try {
        const optimisticTodayCount = lastReviewedToday + 1;
        const result = await submitReviewMutation({
          variables: {
            flashcardId: currentCardId,
            rating,
            reviewDurationMs: rawDurationMs,
            studyMode: mode,
          },
          optimisticResponse: {
            __typename: "Mutation",
            submitReview: {
              __typename: "ReviewResult",
              state: predictOptimisticState(currentCardState, rating),
              todayReviewCount: optimisticTodayCount,
              maxDailyReviews: lastMaxReviews,
              appliedMultiplier: lastAppliedMultiplier,
              isFatiguedReview: optimisticTodayCount > lastMaxReviews,
            },
          },
          update(cache, { data }) {
            const resultingState = data?.submitReview?.state ?? null;
            updateSessionQueue(
              cache,
              currentCardId,
              resultingState,
              canReenqueue,
              mode,
            );
          },
        });

        const reviewPayload = result.data?.submitReview ?? null;
        if (reviewPayload) {
          setTelemetryRecord({
            sessionKey,
            progress: {
              reviewedToday: reviewPayload.todayReviewCount,
              maxDailyReviews: reviewPayload.maxDailyReviews,
              appliedMultiplier: reviewPayload.appliedMultiplier,
              isFatiguedReview: reviewPayload.isFatiguedReview,
            },
          });
        }

        const finalState = reviewPayload?.state ?? null;

        // Incrementa o contador uma única vez após a resposta real do servidor,
        // garantindo no máximo `MAX_REENQUEUES_PER_CARD` re-enfileiramentos por cartão.
        if (isStillLearning(finalState) && canReenqueue) {
          reenqueueCountsRef.current.set(
            currentCardId,
            currentReenqueueCount + 1,
          );
        }

        // RN07 (Leech Protection): notifica o estudante sem interromper o fluxo Zero-Latency
        // quando a resposta faz o cartão atingir o limite de lapsos e ser suspenso.
        if (finalState === "SUSPENDED") {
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
      lastAppliedMultiplier,
      lastMaxReviews,
      lastReviewedToday,
      mode,
      sessionKey,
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
    lastReviewTelemetry,
    handleShowAnswer,
    handleRating,
    handleExit,
  };
};

/**
 * Sessão de estudo padrão por baralho (`RF04` / `RF05`).
 */
export const useStudyEngine = (deckId: string | null) => {
  const { data } = useSuspenseQuery(GET_DUE_FLASHCARDS, {
    variables: { deckId: deckId ?? "" },
    fetchPolicy: "cache-and-network",
  });

  const rawDueFlashcards = data?.dueFlashcards ?? null;

  return useStudyQueueController({
    mode: "STANDARD",
    sessionKey: deckId ?? "",
    rawCards: rawDueFlashcards,
  });
};

/**
 * Sessão intercalada global do Modo Chaos (`RF09` / `RN05`).
 */
export const useChaosStudyEngine = (limit: number = DEFAULT_CHAOS_LIMIT) => {
  const { data } = useSuspenseQuery(GET_CHAOS_STUDY_QUEUE, {
    variables: { limit },
    fetchPolicy: "cache-and-network",
  });

  const rawChaosCards = data?.chaosStudyQueue ?? null;

  return useStudyQueueController({
    mode: "CHAOS",
    sessionKey: `chaos:${limit}`,
    rawCards: rawChaosCards,
  });
};
