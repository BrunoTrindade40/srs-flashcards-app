import { InMemoryCache } from "@apollo/client/core";
import { MockedProvider } from "@apollo/client/testing/react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CreateDeckModal } from "../../src/components/CreateDeckModal";
import { ToastProvider } from "../../src/context/ToastProvider";
import { CREATE_DECK, GET_MY_DECKS } from "../../src/lib/graphql/deck";

describe("Componente: CreateDeckModal", () => {
  it("deve renderizar com atributos ARIA de diálogo, manter submit desabilitado sem título e fechar por Escape ou Cancelar", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <MockedProvider mocks={[]} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <CreateDeckModal onClose={onClose} />
        </ToastProvider>
      </MockedProvider>,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(
      screen.getByRole("heading", { name: "Criar Novo Baralho" }),
    ).toBeInTheDocument();

    const submitButton = screen.getByRole("button", { name: "Criar Baralho" });
    expect(submitButton).toBeDisabled();

    // Fecha via Escape (useFocusTrap)
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);

    // Fecha via botão Cancelar
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("deve bloquear título acima de 100 caracteres via validação Bouncer e exibir toast de erro sem disparar mutação", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <MockedProvider mocks={[]} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <CreateDeckModal onClose={onClose} />
        </ToastProvider>
      </MockedProvider>,
    );

    const titleInput = screen.getByLabelText(/Título do Baralho/i);
    await user.click(titleInput);
    await user.paste("A".repeat(101));

    await user.click(screen.getByRole("button", { name: "Criar Baralho" }));

    expect(
      screen.getByText(
        "O título excedeu o limite de segurança (100 caracteres).",
      ),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("deve criar baralho com variáveis sanitizadas, inserir no início do cache myDecks, exibir toast e fechar", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const cache = new InMemoryCache();

    // Semeia myDecks no cache para garantir que cache.modify encontre a coleção existente
    cache.writeQuery({
      query: GET_MY_DECKS,
      data: {
        myDecks: [
          {
            __typename: "Deck",
            id: "deck-antigo-1",
            title: "Baralho Existente",
            description: "Descrição prévia",
            sourceLanguage: "pt-BR",
            targetLanguage: "en-US",
            isArchived: false,
            dueCardsCount: 2,
            _count: {
              __typename: "DeckCount",
              flashcards: 4,
            },
          },
        ],
      },
    });

    const mocks = [
      {
        request: {
          query: CREATE_DECK,
          variables: {
            data: {
              title: "Inglês Técnico",
              description: "Termos de arquitetura",
              sourceLanguage: "en-US",
              targetLanguage: "fr-FR",
            },
          },
        },
        result: {
          data: {
            createDeck: {
              __typename: "Deck" as const,
              id: "deck-novo-1",
              title: "Inglês Técnico",
              description: "Termos de arquitetura",
              sourceLanguage: "en-US",
              targetLanguage: "fr-FR",
              isArchived: false,
              dueCardsCount: 0,
              _count: {
                __typename: "DeckCount" as const,
                flashcards: 0,
              },
            },
          },
        },
      },
    ];

    render(
      <MockedProvider
        mocks={mocks}
        cache={cache}
        mockLinkDefaultOptions={{ delay: 0 }}
      >
        <ToastProvider>
          <CreateDeckModal onClose={onClose} />
        </ToastProvider>
      </MockedProvider>,
    );

    const titleInput = screen.getByLabelText(/Título do Baralho/i);
    const descInput = screen.getByLabelText(/Descrição/i);
    const [sourceSelect, targetSelect] = screen.getAllByRole("combobox");
    if (!sourceSelect || !targetSelect) {
      throw new Error(
        "Seletores de idioma não encontrados no CreateDeckModal.",
      );
    }

    await user.click(titleInput);
    await user.paste("  Inglês Técnico  ");
    await user.click(descInput);
    await user.paste("  Termos de arquitetura  ");
    await user.selectOptions(sourceSelect, "en-US");
    await user.selectOptions(targetSelect, "fr-FR");

    await user.click(screen.getByRole("button", { name: "Criar Baralho" }));

    expect(
      await screen.findByText("Baralho criado com sucesso!"),
    ).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);

    const cachedDecks = cache.readQuery({ query: GET_MY_DECKS });
    expect(cachedDecks?.myDecks).toHaveLength(2);
    expect(cachedDecks?.myDecks[0]?.id).toBe("deck-novo-1");
    expect(cachedDecks?.myDecks[1]?.id).toBe("deck-antigo-1");
  });

  it("deve exibir toast de erro e manter modal aberto quando a mutação falhar", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const mocks = [
      {
        request: {
          query: CREATE_DECK,
          variables: {
            data: {
              title: "Redes de Computadores",
              description: null,
              sourceLanguage: "pt-BR",
              targetLanguage: null,
            },
          },
        },
        error: new Error("Serviço indisponível"),
      },
    ];

    render(
      <MockedProvider mocks={mocks} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <CreateDeckModal onClose={onClose} />
        </ToastProvider>
      </MockedProvider>,
    );

    const titleInput = screen.getByLabelText(/Título do Baralho/i);
    await user.click(titleInput);
    await user.paste("Redes de Computadores");

    await user.click(screen.getByRole("button", { name: "Criar Baralho" }));

    await waitFor(() => {
      expect(
        screen.getByText("Falha ao criar baralho: Serviço indisponível"),
      ).toBeInTheDocument();
    });
    expect(onClose).not.toHaveBeenCalled();
  });
});
