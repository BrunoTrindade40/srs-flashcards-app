import { MockedProvider } from "@apollo/client/testing/react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../../src/context/ToastProvider";
import { GET_MY_DECKS } from "../../src/lib/graphql/deck";
import { GET_ME } from "../../src/lib/graphql/settings";
import { GET_DAILY_STUDY_POLICY } from "../../src/lib/graphql/study";
import { Dashboard } from "../../src/pages/Dashboard";

// Fixtures alinhadas aos contratos atuais do schema GraphQL (Fase 1 + Fase 2 Sprint 1)
const normalPolicyMock = {
  request: {
    query: GET_DAILY_STUDY_POLICY,
  },
  result: {
    data: {
      dailyStudyPolicy: {
        __typename: "DailyStudyPolicy" as const,
        baseNewCardLimit: 20,
        effectiveNewCardLimit: 20,
        newCardsSuspended: false,
        isConsolidationDay: false,
        fatiguedYesterday: false,
        yesterdayReviewCount: 5,
        yesterdayFatiguedCount: 0,
        yesterdayErrorRatePercent: 0,
        suspensionReason: "NONE" as const,
        chaosDueCount: 2,
      },
    },
  },
};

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
            dueCardsCount: 5,
            _count: {
              __typename: "DeckCount" as const,
              flashcards: 42,
            },
          },
        ],
      },
    },
  },
  normalPolicyMock,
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
    expect(
      screen.getByRole("button", { name: "Iniciar Estudo (5)" }),
    ).toBeEnabled();
  });

  it("deve desabilitar o botão com 'Você está em dia' ou 'Sem cartões' quando não houver fila", async () => {
    const emptyAndCaughtUpMocks = [
      mocks[0],
      normalPolicyMock,
      {
        request: {
          query: GET_MY_DECKS,
        },
        result: {
          data: {
            myDecks: [
              {
                __typename: "Deck" as const,
                id: "uuid-em-dia",
                title: "Algoritmos",
                description: "Revisados hoje",
                sourceLanguage: "pt-BR",
                targetLanguage: "en-US",
                isArchived: false,
                dueCardsCount: 0,
                _count: {
                  __typename: "DeckCount" as const,
                  flashcards: 3,
                },
              },
              {
                __typename: "Deck" as const,
                id: "uuid-vazio",
                title: "Baralho Novo Vazio",
                description: null,
                sourceLanguage: "pt-BR",
                targetLanguage: "en-US",
                isArchived: false,
                dueCardsCount: 0,
                _count: {
                  __typename: "DeckCount" as const,
                  flashcards: 0,
                },
              },
            ],
          },
        },
      },
    ];

    render(
      <MockedProvider mocks={emptyAndCaughtUpMocks}>
        <ToastProvider>
          <MemoryRouter initialEntries={["/dashboard"]}>
            <Dashboard />
          </MemoryRouter>
        </ToastProvider>
      </MockedProvider>,
    );

    expect(await screen.findByText("Algoritmos")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Você está em dia" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Sem cartões" })).toBeDisabled();
  });

  it("deve exibir o StudyPolicyBanner quando RN09 e RN10 estiverem ativos (BOTH)", async () => {
    const policyActiveMocks = [
      mocks[0],
      mocks[1],
      {
        request: {
          query: GET_DAILY_STUDY_POLICY,
        },
        result: {
          data: {
            dailyStudyPolicy: {
              __typename: "DailyStudyPolicy" as const,
              baseNewCardLimit: 20,
              effectiveNewCardLimit: 0,
              newCardsSuspended: true,
              isConsolidationDay: true,
              fatiguedYesterday: true,
              yesterdayReviewCount: 14,
              yesterdayFatiguedCount: 3,
              yesterdayErrorRatePercent: 43,
              suspensionReason: "BOTH" as const,
              chaosDueCount: 4,
            },
          },
        },
      },
    ];

    render(
      <MockedProvider mocks={policyActiveMocks}>
        <ToastProvider>
          <MemoryRouter initialEntries={["/dashboard"]}>
            <Dashboard />
          </MemoryRouter>
        </ToastProvider>
      </MockedProvider>,
    );

    expect(
      await screen.findByText(
        "Dia de Consolidação e Proteção contra Sobrecarga",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("RN09 + RN10")).toBeInTheDocument();
    expect(
      screen.getByText(/Cota de novos hoje: 0 de 20/i),
    ).toBeInTheDocument();
  });
});
