import { InMemoryCache } from "@apollo/client/core";
import { MockedProvider } from "@apollo/client/testing/react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../src/context/ToastProvider";
import type { SubmitReviewMutationVariables } from "../../src/gql/graphql";
import { GET_ME } from "../../src/lib/graphql/settings";
import {
  GET_CHAOS_STUDY_QUEUE,
  SUBMIT_REVIEW,
} from "../../src/lib/graphql/study";
import { ChaosStudyPage } from "../../src/pages/ChaosStudyPage";

describe("Página: ChaosStudyPage (RF09 / RN05 / UI02 / UI04)", () => {
  it("deve exibir selo Modo Caos no StudyHeader, avaliar cartão com teclado (studyMode=CHAOS) e navegar ao Dashboard com Escape", async () => {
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
                id: "chaos-card-1",
                frontContent: "Explique o **Interleaving** cognitivo.",
                backContent: "Alternância de tópicos distintos (BJORK, 1994).",
                sourceContext: "Ciência Cognitiva",
                due: null,
                state: "REVIEW" as const,
              },
            ],
          },
        },
      },
      {
        request: {
          query: GET_ME,
        },
        result: {
          data: {
            me: {
              __typename: "User" as const,
              id: "user-1",
              name: "Bruno",
              currentStreak: 4,
              dailyNewCardLimit: 20,
              maxDailyReviews: 100,
              timezone: "America/Sao_Paulo",
              dailyRolloverTime: "04:00",
            },
          },
        },
      },
      {
        request: {
          query: SUBMIT_REVIEW,
          variables: (vars: SubmitReviewMutationVariables) =>
            vars.flashcardId === "chaos-card-1" &&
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
                todayReviewCount: 58,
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
            <MemoryRouter initialEntries={["/study/chaos"]}>
              <Routes>
                <Route path="/study/chaos" element={<ChaosStudyPage />} />
                <Route
                  path="/dashboard"
                  element={<div data-testid="dashboard-dest">Painel</div>}
                />
              </Routes>
            </MemoryRouter>
          </ToastProvider>
        </MockedProvider>,
      );
    });

    expect(await screen.findByText("Modo Caos")).toBeInTheDocument();
    expect(screen.getByText(/Interleaving/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { code: "Space", key: " " });
    expect(await screen.findByText(/BJORK, 1994/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "4" });

    await waitFor(() => {
      expect(onSubmitSpy).toHaveBeenCalledWith("CHAOS");
      expect(
        screen.getByRole("heading", { name: "Modo Caos concluído!" }),
      ).toBeInTheDocument();
      expect(screen.getByTestId("post-session-feedback")).toBeInTheDocument();
      expect(screen.getByText(/58 de 100 revisões hoje/i)).toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: "Escape" });

    expect(await screen.findByTestId("dashboard-dest")).toBeInTheDocument();
  });
});
