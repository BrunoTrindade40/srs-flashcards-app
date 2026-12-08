import { MockedProvider } from "@apollo/client/testing/react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EditDeckModal } from "../../src/components/EditDeckModal";
import { ToastProvider } from "../../src/context/ToastProvider";
import { UPDATE_DECK } from "../../src/lib/graphql/deck";

const baseDeck = {
  __typename: "Deck" as const,
  id: "deck-uuid-1",
  title: "Algoritmos",
  description: "Estruturas e grafos",
  sourceLanguage: "pt-BR",
  targetLanguage: "en-US",
  isArchived: false,
  dueCardsCount: 0,
  flashcards: [],
};

describe("Componente: EditDeckModal (A11y / Focus Trap / Optimistic UI)", () => {
  it("deve renderizar com atributos ARIA de diálogo e fechar ao pressionar Escape via useFocusTrap", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <MockedProvider mocks={[]} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <EditDeckModal onClose={onClose} deck={baseDeck} />
        </ToastProvider>
      </MockedProvider>,
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(
      screen.getByRole("heading", { name: "Editar Baralho" }),
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("deve validar título via padrão Bouncer e impedir submissão quando exceder 100 caracteres", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <MockedProvider mocks={[]} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <EditDeckModal onClose={onClose} deck={baseDeck} />
        </ToastProvider>
      </MockedProvider>,
    );

    const titleInput = screen.getByDisplayValue("Algoritmos");
    await user.clear(titleInput);
    await user.paste("T".repeat(101));

    await user.click(screen.getByRole("button", { name: "Salvar Alterações" }));

    expect(
      screen.getByText(
        "O título excedeu o limite de segurança (100 caracteres).",
      ),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("deve aplicar atualização otimista em 0ms com novos idiomas/textos, exibir toast e fechar imediatamente", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const mocks = [
      {
        request: {
          query: UPDATE_DECK,
          variables: {
            data: {
              id: "deck-uuid-1",
              title: "Algoritmos Avançados",
              description: "Grafos e Programação Dinâmica",
              sourceLanguage: "en-US",
              targetLanguage: "es-ES",
            },
          },
        },
        result: {
          data: {
            updateDeck: {
              __typename: "Deck" as const,
              id: "deck-uuid-1",
              title: "Algoritmos Avançados",
              description: "Grafos e Programação Dinâmica",
              sourceLanguage: "en-US",
              targetLanguage: "es-ES",
              isArchived: false,
            },
          },
        },
      },
    ];

    render(
      <MockedProvider mocks={mocks} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <EditDeckModal onClose={onClose} deck={baseDeck} />
        </ToastProvider>
      </MockedProvider>,
    );

    const titleInput = screen.getByDisplayValue("Algoritmos");
    const descInput = screen.getByDisplayValue("Estruturas e grafos");
    const [sourceSelect, targetSelect] = screen.getAllByRole("combobox");
    if (!sourceSelect || !targetSelect) {
      throw new Error("Seletores de idioma não encontrados no EditDeckModal.");
    }

    await user.clear(titleInput);
    await user.paste("  Algoritmos Avançados  ");
    await user.clear(descInput);
    await user.paste("  Grafos e Programação Dinâmica  ");
    await user.selectOptions(sourceSelect, "en-US");
    await user.selectOptions(targetSelect, "es-ES");

    await user.click(screen.getByRole("button", { name: "Salvar Alterações" }));

    // Interface fecha de forma síncrona (Zero-Latency) sem aguardar resposta da rede
    expect(
      screen.getByText("Baralho atualizado com sucesso!"),
    ).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledTimes(1);

    // Aguarda drenagem da microtask da mutação antes de finalizar o teste
    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it("deve notificar rollback otimista via toast de erro quando a mutação falhar na rede", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    const mocks = [
      {
        request: {
          query: UPDATE_DECK,
          variables: {
            data: {
              id: "deck-uuid-1",
              title: "Algoritmos",
              description: "Estruturas e grafos",
              sourceLanguage: "pt-BR",
              targetLanguage: "en-US",
            },
          },
        },
        error: new Error("Timeout na API"),
      },
    ];

    render(
      <MockedProvider mocks={mocks} mockLinkDefaultOptions={{ delay: 0 }}>
        <ToastProvider>
          <EditDeckModal onClose={onClose} deck={baseDeck} />
        </ToastProvider>
      </MockedProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Salvar Alterações" }));

    expect(
      await screen.findByText(
        "Erro de rede. A ação foi revertida: Timeout na API",
      ),
    ).toBeInTheDocument();
  });
});
