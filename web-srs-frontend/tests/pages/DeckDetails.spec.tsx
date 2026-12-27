import { MockedProvider } from "@apollo/client/testing/react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ToastProvider } from "../../src/context/ToastProvider";
import { createApolloCache } from "../../src/lib/apolloCache";
import {
  GET_DECK_DETAILS,
  TOGGLE_DECK_ARCHIVE,
} from "../../src/lib/graphql/deck";
import {
  CREATE_FLASHCARD,
  REMOVE_FLASHCARD,
} from "../../src/lib/graphql/flashcard";
import { GET_DAILY_STUDY_POLICY } from "../../src/lib/graphql/study";
import { DeckDetails } from "../../src/pages/DeckDetails";

const DECK_ID = "deck-uuid-123";
const FLASHCARD_ID = "card-uuid-456";

const buildPolicyMock = (suspended = false) => ({
  request: { query: GET_DAILY_STUDY_POLICY },
  result: {
    data: {
      dailyStudyPolicy: {
        __typename: "DailyStudyPolicy" as const,
        baseNewCardLimit: 20,
        effectiveNewCardLimit: suspended ? 0 : 20,
        newCardsSuspended: suspended,
        isConsolidationDay: suspended,
        fatiguedYesterday: false,
        yesterdayReviewCount: 0,
        yesterdayFatiguedCount: 0,
        yesterdayErrorRatePercent: 0,
        suspensionReason: suspended
          ? ("CONSOLIDATION_DAY" as const)
          : ("NONE" as const),
        chaosDueCount: 1,
      },
    },
  },
});

const buildMocks = (suspended = false) => [
  buildPolicyMock(suspended),
  {
    request: { query: GET_DECK_DETAILS, variables: { id: DECK_ID } },
    result: {
      data: {
        deck: {
          __typename: "Deck" as const,
          id: DECK_ID,
          title: "Inglês Técnico",
          description: "Terminologias de TI",
          sourceLanguage: "pt-BR",
          targetLanguage: "en-US",
          isArchived: false,
          dueCardsCount: 1,
          flashcards: [
            {
              __typename: "Flashcard" as const,
              id: FLASHCARD_ID,
              frontContent: "Database",
              backContent: "Banco de Dados",
              sourceContext: null,
              aiModelSource: null,
              isEditedAfterAi: false,
              state: "NEW" as const,
            },
          ],
        },
      },
    },
  },
  {
    request: {
      query: CREATE_FLASHCARD,
      variables: {
        data: {
          deckId: DECK_ID,
          frontContent: "Framework",
          backContent: "Estrutura de trabalho",
          sourceContext: null,
        },
      },
    },
    result: {
      data: {
        createFlashcard: {
          __typename: "Flashcard" as const,
          id: "new-card-uuid",
          frontContent: "Framework",
          backContent: "Estrutura de trabalho",
          sourceContext: null,
          imageUrl: null,
          audioUrl: null,
          aiModelSource: null,
          isEditedAfterAi: false,
          state: "NEW" as const,
        },
      },
    },
  },
  {
    request: { query: REMOVE_FLASHCARD, variables: { id: FLASHCARD_ID } },
    result: {
      data: {
        removeFlashcard: {
          __typename: "Flashcard" as const,
          id: FLASHCARD_ID,
        },
      },
    },
  },
  {
    request: { query: TOGGLE_DECK_ARCHIVE, variables: { id: DECK_ID } },
    result: {
      data: {
        toggleDeckArchive: {
          __typename: "Deck" as const,
          id: DECK_ID,
          title: "Inglês Técnico",
          description: "Terminologias de TI",
          sourceLanguage: "pt-BR",
          targetLanguage: "en-US",
          isArchived: true,
          dueCardsCount: 0,
        },
      },
    },
  },
  {
    request: { query: TOGGLE_DECK_ARCHIVE, variables: { id: DECK_ID } },
    result: {
      data: {
        toggleDeckArchive: {
          __typename: "Deck" as const,
          id: DECK_ID,
          title: "Inglês Técnico",
          description: "Terminologias de TI",
          sourceLanguage: "pt-BR",
          targetLanguage: "en-US",
          isArchived: false,
          dueCardsCount: 1,
        },
      },
    },
  },
];

describe("Integração da Rota: DeckDetails e Mutações", () => {
  const renderComponent = (suspended = false) => {
    const testCache = createApolloCache();

    return render(
      <MockedProvider
        mocks={buildMocks(suspended)}
        cache={testCache}
        defaultOptions={{}}
      >
        <ToastProvider>
          <MemoryRouter initialEntries={[`/deck/${DECK_ID}`]}>
            <Routes>
              <Route path="/deck/:deckId" element={<DeckDetails />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </MockedProvider>,
    );
  };

  it("deve carregar os dados iniciais do baralho e listar os cartões", async () => {
    renderComponent();

    expect(await screen.findByText("Inglês Técnico")).toBeInTheDocument();
    expect(screen.getByText("Database")).toBeInTheDocument();
    expect(screen.getByText("Banco de Dados")).toBeInTheDocument();
    expect(screen.getByText("Novo")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Iniciar Estudo (1)" }),
    ).toBeEnabled();
  });

  it("deve atualizar o cache em O(1) e exibir o novo flashcard após criação", async () => {
    renderComponent();
    await screen.findByText("Inglês Técnico");

    fireEvent.click(screen.getByRole("button", { name: "+ Criar Card" }));

    const frontInput = await screen.findByPlaceholderText(
      /Qual a identidade de Euler/i,
    );
    const backInput = screen.getByPlaceholderText(
      /Digite a resposta ou explicação detalhada/i,
    );

    fireEvent.change(frontInput, { target: { value: "Framework" } });
    fireEvent.change(backInput, { target: { value: "Estrutura de trabalho" } });

    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar e Criar Card" }),
    );

    await waitFor(() => {
      expect(screen.getByText("Framework")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Iniciar Estudo (2)" }),
      ).toBeEnabled();
    });
  });

  it("deve remover o flashcard da interface via cache.evict ao confirmar a exclusão", async () => {
    renderComponent();

    const cardFront = await screen.findByText("Database");
    expect(cardFront).toBeInTheDocument();

    const deleteButtons = screen.getAllByRole("button", { name: "Excluir" });
    // O índice 0 pertence ao DeckHeader ("Excluir" do baralho); o índice 1 pertence ao cartão
    fireEvent.click(deleteButtons[1]);

    const confirmButton = await screen.findByRole("button", {
      name: "Confirmar",
    });
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(screen.queryByText("Database")).not.toBeInTheDocument();
    });
  });

  it("deve arquivar e desarquivar o baralho via toggleDeckArchive atualizando o botão de estudo", async () => {
    renderComponent();
    await screen.findByText("Inglês Técnico");

    fireEvent.click(screen.getByRole("button", { name: "Arquivar" }));

    await waitFor(() => {
      expect(screen.getByText("Arquivado")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Desarquivar" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Você está em dia" }),
      ).toBeDisabled();
    });

    fireEvent.click(screen.getByRole("button", { name: "Desarquivar" }));

    await waitFor(() => {
      expect(screen.queryByText("Arquivado")).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Arquivar" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Iniciar Estudo (1)" }),
      ).toBeEnabled();
    });
  });

  it("deve exibir o StudyPolicyBanner nos detalhes do baralho em Dia de Consolidação (RN10)", async () => {
    renderComponent(true);

    expect(
      await screen.findByText("Dia de Consolidação (Domingo)"),
    ).toBeInTheDocument();
    expect(screen.getByText("RN10 · Consolidação")).toBeInTheDocument();
  });

  it("não deve incrementar dueCardsCount otimisticamente ao criar card quando novos estiverem suspensos (RN09/RN10)", async () => {
    renderComponent(true);
    expect(
      await screen.findByText("Dia de Consolidação (Domingo)"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Iniciar Estudo (1)" }),
    ).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "+ Criar Card" }));

    const frontInput = await screen.findByPlaceholderText(
      /Qual a identidade de Euler/i,
    );
    const backInput = screen.getByPlaceholderText(
      /Digite a resposta ou explicação detalhada/i,
    );

    fireEvent.change(frontInput, { target: { value: "Framework" } });
    fireEvent.change(backInput, { target: { value: "Estrutura de trabalho" } });

    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar e Criar Card" }),
    );

    await waitFor(() => {
      expect(screen.getByText("Framework")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "Iniciar Estudo (1)" }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Iniciar Estudo (2)" }),
    ).not.toBeInTheDocument();
  });
});
