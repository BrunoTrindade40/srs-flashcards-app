import { InMemoryCache } from "@apollo/client/core";
import { MockedProvider } from "@apollo/client/testing/react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Component, Suspense, type ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../src/context/ToastProvider";
import type {
  CardState,
  SubmitReviewMutationVariables,
} from "../../src/gql/graphql";
import {
  useChaosStudyEngine,
  useStudyEngine,
} from "../../src/hooks/useStudyEngine";
import { GET_ME } from "../../src/lib/graphql/settings";
import {
  GET_CHAOS_STUDY_QUEUE,
  GET_DUE_FLASHCARDS,
  SUBMIT_REVIEW,
} from "../../src/lib/graphql/study";

const DECK_ID = "deck-study-1";
const CARD_ID = "card-study-1";

interface TestErrorBoundaryProps {
  children: ReactNode;
}

interface TestErrorBoundaryState {
  errorMessage: string | null;
}

class TestErrorBoundary extends Component<
  TestErrorBoundaryProps,
  TestErrorBoundaryState
> {
  state: TestErrorBoundaryState = { errorMessage: null };

  static getDerivedStateFromError(error: unknown): TestErrorBoundaryState {
    return {
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  render() {
    if (this.state.errorMessage) {
      return <div data-testid="study-error">{this.state.errorMessage}</div>;
    }
    return this.props.children;
  }
}

interface StudyHarnessProps {
  deckId: string;
}

const StudyHarness = ({ deckId }: StudyHarnessProps) => {
  const {
    currentCard,
    totalCards,
    isFlipped,
    lastReviewTelemetry,
    handleShowAnswer,
    handleRating,
  } = useStudyEngine(deckId);

  return (
    <div>
      <span data-testid="total-cards">{totalCards}</span>
      <span data-testid="current-id">{currentCard?.id ?? "NONE"}</span>
      <span data-testid="current-state">{currentCard?.state ?? "NONE"}</span>
      <span data-testid="is-flipped">{String(isFlipped)}</span>
      <span data-testid="telemetry-summary">
        {lastReviewTelemetry
          ? `${lastReviewTelemetry.reviewedToday}/${lastReviewTelemetry.maxDailyReviews}|${lastReviewTelemetry.appliedMultiplier}|${String(lastReviewTelemetry.isFatiguedReview)}`
          : "NONE"}
      </span>
      <button type="button" onClick={handleShowAnswer}>
        Virar
      </button>
      <button type="button" onClick={() => void handleRating(1)}>
        Nota 1
      </button>
      <button type="button" onClick={() => void handleRating(3)}>
        Nota 3
      </button>
      <button type="button" onClick={() => void handleRating(4)}>
        Nota 4
      </button>
    </div>
  );
};

const buildBaseMocks = (initialState: CardState = "NEW") => [
  {
    request: {
      query: GET_DUE_FLASHCARDS,
      variables: { deckId: DECK_ID },
    },
    maxUsageCount: 5,
    result: {
      data: {
        dueFlashcards: [
          {
            __typename: "Flashcard" as const,
            id: CARD_ID,
            frontContent: "Pergunta FSRS",
            backContent: "Resposta FSRS",
            sourceContext: null,
            due: null,
            state: initialState,
          },
        ],
      },
    },
  },
  {
    request: {
      query: GET_ME,
    },
    maxUsageCount: 5,
    result: {
      data: {
        me: {
          __typename: "User" as const,
          id: "user-1",
          name: "Estudante",
          currentStreak: 1,
          dailyNewCardLimit: 20,
          maxDailyReviews: 100,
          timezone: "America/Sao_Paulo",
          dailyRolloverTime: "04:00",
        },
      },
    },
  },
];

const renderStudyHarness = async (
  mocks: React.ComponentProps<typeof MockedProvider>["mocks"],
) => {
  await act(async () => {
    render(
      <MockedProvider
        mocks={mocks}
        cache={new InMemoryCache()}
        mockLinkDefaultOptions={{ delay: 0 }}
      >
        <ToastProvider>
          <MemoryRouter>
            <TestErrorBoundary>
              <Suspense fallback={<div>Carregando...</div>}>
                <StudyHarness deckId={DECK_ID} />
              </Suspense>
            </TestErrorBoundary>
          </MemoryRouter>
        </ToastProvider>
      </MockedProvider>,
    );
  });
};

describe("useStudyEngine — FSRS-6 Learn Ahead, Optimistic UI e remoção da RN14", () => {
  it("deve submeter imediatamente na 1ª exposição de cartão NEW (sem bypass RN14) ao avaliar com 4 (Fácil)", async () => {
    const onSubmitSpy = vi.fn();

    const mocks = [
      ...buildBaseMocks("NEW"),
      {
        request: {
          query: SUBMIT_REVIEW,
          variables: (vars: SubmitReviewMutationVariables) =>
            vars.flashcardId === CARD_ID && vars.rating === 4,
        },
        result: (vars: SubmitReviewMutationVariables) => {
          onSubmitSpy(vars.rating);
          return {
            data: {
              submitReview: {
                __typename: "ReviewResult" as const,
                state: "REVIEW" as const,
                todayReviewCount: 12,
                maxDailyReviews: 100,
                appliedMultiplier: 1.5,
                isFatiguedReview: false,
              },
            },
          };
        },
      },
    ];

    await renderStudyHarness(mocks);

    await waitFor(() => {
      expect(screen.getByTestId("total-cards")).toHaveTextContent("1");
    });

    fireEvent.click(screen.getByRole("button", { name: "Nota 4" }));

    await waitFor(() => {
      expect(onSubmitSpy).toHaveBeenCalledTimes(1);
      expect(onSubmitSpy).toHaveBeenCalledWith(4);
      expect(screen.getByTestId("total-cards")).toHaveTextContent("0");
      expect(screen.getByTestId("telemetry-summary")).toHaveTextContent(
        "12/100|1.5|false",
      );
    });
  });

  it("deve manter o cartão na fila via Optimistic UI ao avaliar NEW com 3 (Bom) e graduar na 2ª passagem sincronizando state", async () => {
    const onSubmitSpy = vi.fn();

    const mocks = [
      ...buildBaseMocks("NEW"),
      {
        request: {
          query: SUBMIT_REVIEW,
          variables: (vars: SubmitReviewMutationVariables) =>
            vars.flashcardId === CARD_ID && vars.rating === 3,
        },
        delay: 40,
        result: (vars: SubmitReviewMutationVariables) => {
          onSubmitSpy(vars.rating);
          return {
            data: {
              submitReview: {
                __typename: "ReviewResult" as const,
                state: "LEARNING" as const,
                todayReviewCount: 1,
                maxDailyReviews: 100,
                appliedMultiplier: 1,
                isFatiguedReview: false,
              },
            },
          };
        },
      },
      {
        request: {
          query: SUBMIT_REVIEW,
          variables: (vars: SubmitReviewMutationVariables) =>
            vars.flashcardId === CARD_ID && vars.rating === 3,
        },
        result: (vars: SubmitReviewMutationVariables) => {
          onSubmitSpy(vars.rating);
          return {
            data: {
              submitReview: {
                __typename: "ReviewResult" as const,
                state: "REVIEW" as const,
                todayReviewCount: 2,
                maxDailyReviews: 100,
                appliedMultiplier: 1,
                isFatiguedReview: false,
              },
            },
          };
        },
      },
    ];

    await renderStudyHarness(mocks);

    await waitFor(() => {
      expect(screen.getByTestId("current-state")).toHaveTextContent("NEW");
    });

    // 1ª avaliação (Rating 3 em cartão NEW): Optimistic UI prevê LEARNING imediatamente sem zerar a fila
    fireEvent.click(screen.getByRole("button", { name: "Nota 3" }));

    expect(screen.getByTestId("total-cards")).toHaveTextContent("1");
    expect(screen.getByTestId("current-state")).toHaveTextContent("LEARNING");

    await waitFor(() => {
      expect(onSubmitSpy).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByTestId("total-cards")).toHaveTextContent("1");
    expect(screen.getByTestId("current-state")).toHaveTextContent("LEARNING");

    // 2ª avaliação (Rating 3 em cartão agora LEARNING): gradua para REVIEW e encerra a fila
    fireEvent.click(screen.getByRole("button", { name: "Nota 3" }));

    await waitFor(() => {
      expect(onSubmitSpy).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId("total-cards")).toHaveTextContent("0");
    });
  });

  it("deve contar exatamente MAX_REENQUEUES_PER_CARD (3) re-enfileiramentos sem duplicar entre fase otimista e resposta real", async () => {
    const onSubmitSpy = vi.fn();

    const mocks = [
      ...buildBaseMocks("NEW"),
      {
        request: {
          query: SUBMIT_REVIEW,
          variables: (vars: SubmitReviewMutationVariables) =>
            vars.flashcardId === CARD_ID && vars.rating === 1,
        },
        maxUsageCount: 4,
        result: (vars: SubmitReviewMutationVariables) => {
          onSubmitSpy(vars.rating);
          return {
            data: {
              submitReview: {
                __typename: "ReviewResult" as const,
                state: "LEARNING" as const,
                todayReviewCount: 1,
                maxDailyReviews: 100,
                appliedMultiplier: 1,
                isFatiguedReview: false,
              },
            },
          };
        },
      },
    ];

    await renderStudyHarness(mocks);

    await waitFor(() => {
      expect(screen.getByTestId("total-cards")).toHaveTextContent("1");
    });

    // Avaliações 1, 2 e 3 ainda re-enfileiram o cartão para revisão intra-sessão
    for (let attempt = 1; attempt <= 3; attempt++) {
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Nota 1" }));
      });
      await waitFor(() => {
        expect(onSubmitSpy).toHaveBeenCalledTimes(attempt);
      });
      expect(screen.getByTestId("total-cards")).toHaveTextContent("1");
    }

    // 4ª avaliação atinge o teto MAX_REENQUEUES_PER_CARD=3 e remove o cartão da sessão atual
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Nota 1" }));
    });
    await waitFor(() => {
      expect(onSubmitSpy).toHaveBeenCalledTimes(4);
      expect(screen.getByTestId("total-cards")).toHaveTextContent("0");
    });
  });
});

const ChaosHarness = () => {
  const { currentCard, totalCards, handleShowAnswer, handleRating } =
    useChaosStudyEngine(50);

  return (
    <div>
      <span data-testid="chaos-total">{totalCards}</span>
      <span data-testid="chaos-current">{currentCard?.id ?? "NONE"}</span>
      <button type="button" onClick={handleShowAnswer}>
        Virar Caos
      </button>
      <button type="button" onClick={() => void handleRating(4)}>
        Fácil Caos
      </button>
    </div>
  );
};

describe("useChaosStudyEngine — Modo Chaos (RF09 / RN05)", () => {
  it("deve filtrar cartões NEW em cache antigo e submeter avaliações com studyMode=CHAOS", async () => {
    const onSubmitSpy = vi.fn();

    const mocks = [
      {
        request: {
          query: GET_CHAOS_STUDY_QUEUE,
          variables: { limit: 50 },
        },
        result: {
          data: {
            chaosStudyQueue: [
              {
                __typename: "Flashcard" as const,
                id: "chaos-ignored-new",
                frontContent: "Ignorado NEW",
                backContent: "Resposta",
                sourceContext: null,
                due: null,
                state: "NEW" as const,
              },
              {
                __typename: "Flashcard" as const,
                id: "chaos-review-1",
                frontContent: "Pergunta Chaos",
                backContent: "Resposta Chaos",
                sourceContext: "Deck B",
                due: null,
                state: "REVIEW" as const,
              },
            ],
          },
        },
      },
      buildBaseMocks("NEW")[1],
      {
        request: {
          query: SUBMIT_REVIEW,
          variables: (vars: SubmitReviewMutationVariables) =>
            vars.flashcardId === "chaos-review-1" &&
            vars.rating === 4 &&
            vars.studyMode === "CHAOS",
        },
        result: (vars: SubmitReviewMutationVariables) => {
          onSubmitSpy(vars.studyMode);
          return {
            data: {
              submitReview: {
                __typename: "ReviewResult" as const,
                state: "REVIEW" as const,
                todayReviewCount: 5,
                maxDailyReviews: 100,
                appliedMultiplier: 1.25,
                isFatiguedReview: false,
              },
            },
          };
        },
      },
    ];

    await act(async () => {
      render(
        <MockedProvider
          mocks={mocks}
          cache={new InMemoryCache()}
          mockLinkDefaultOptions={{ delay: 0 }}
        >
          <ToastProvider>
            <MemoryRouter>
              <TestErrorBoundary>
                <Suspense fallback={<div>Carregando...</div>}>
                  <ChaosHarness />
                </Suspense>
              </TestErrorBoundary>
            </MemoryRouter>
          </ToastProvider>
        </MockedProvider>,
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId("chaos-total")).toHaveTextContent("1");
      expect(screen.getByTestId("chaos-current")).toHaveTextContent(
        "chaos-review-1",
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Fácil Caos" }));

    await waitFor(() => {
      expect(onSubmitSpy).toHaveBeenCalledWith("CHAOS");
      expect(screen.getByTestId("chaos-total")).toHaveTextContent("0");
    });
  });
});
