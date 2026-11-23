import { MockedProvider } from "@apollo/client/testing/react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../../src/context/ToastProvider";
import { GET_MY_DECKS } from "../../src/lib/graphql/deck";
import { GET_ME } from "../../src/lib/graphql/settings";
import { Dashboard } from "../../src/pages/Dashboard";

// Fixtures alinhadas aos contratos atuais do schema GraphQL da Fase 1
const mocks = [
  {
    request: {
      query: GET_ME,
    },
    result: {
      data: {
        me: {
          __typename: "User" as const,
          id: "user-uuid-1",
          name: "Bruno",
          currentStreak: 3,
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
      query: GET_MY_DECKS,
    },
    result: {
      data: {
        myDecks: [
          {
            __typename: "Deck" as const,
            id: "uuid-1",
            title: "Estruturas de Dados",
            description: "Preparação para entrevistas",
            sourceLanguage: "pt-BR",
            targetLanguage: "en-US",
            isArchived: false,
            _count: {
              __typename: "DeckCount" as const,
              flashcards: 42,
            },
          },
        ],
      },
    },
  },
];

describe("Integração da Rota: Dashboard", () => {
  it("deve renderizar a interface e listar os baralhos do cache em memória", async () => {
    render(
      <MockedProvider mocks={mocks}>
        <ToastProvider>
          <MemoryRouter initialEntries={["/dashboard"]}>
            <Dashboard />
          </MemoryRouter>
        </ToastProvider>
      </MockedProvider>,
    );

    expect(await screen.findByText("Estruturas de Dados")).toBeInTheDocument();
    expect(screen.getByText("42 cards")).toBeInTheDocument();
  });
});
