import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EditFlashcardModal } from "../../src/components/EditFlashcardModal";
import { FlashcardList } from "../../src/components/FlashcardList";
import { FsrsStateBadge } from "../../src/components/FsrsStateBadge";
import { ToastProvider } from "../../src/context/ToastProvider";
import type { CardState } from "../../src/gql/graphql";

describe("Componentes de Leech Protection (RN07 & Base Canônica §35)", () => {
  it("deve renderizar todos os estados nominais de CardState no FsrsStateBadge e fallback seguro para nulos", () => {
    const cases: Array<{ input: CardState | string | null; expected: string }> =
      [
        { input: "NEW", expected: "Novo" },
        { input: "LEARNING", expected: "Aprendendo" },
        { input: "REVIEW", expected: "Revisão" },
        { input: "RELEARNING", expected: "Reaprendendo" },
        { input: "SUSPENDED", expected: "Suspenso (Leech)" },
        { input: null, expected: "Desconhecido" },
        { input: "ESTADO_INVALIDO", expected: "Desconhecido" },
      ];

    for (const item of cases) {
      const { unmount } = render(<FsrsStateBadge rawState={item.input} />);
      expect(screen.getByText(item.expected)).toBeInTheDocument();
      unmount();
    }
  });

  it("deve exibir aviso de Leech Protection e botão 'Salvar e Reativar' ao alterar Frente/Verso de cartão SUSPENDED", async () => {
    const user = userEvent.setup();
    const mockOnSave = vi.fn();
    const mockOnClose = vi.fn();

    render(
      <ToastProvider>
        <EditFlashcardModal
          initialFrontContent="Pergunta ambígua"
          initialBackContent="Resposta antiga"
          initialSourceContext="Capítulo 1"
          initialState="SUSPENDED"
          onClose={mockOnClose}
          onSave={mockOnSave}
        />
      </ToastProvider>,
    );

    expect(
      screen.getByText(/Cartão suspenso por excesso de falhas/i),
    ).toBeInTheDocument();

    // Sem alterar frente/verso, o botão indica salvamento simples
    expect(
      screen.getByRole("button", { name: "Salvar Alterações" }),
    ).toBeInTheDocument();

    const textboxes = screen.getAllByRole("textbox");
    const frontTextarea = textboxes[0];
    await user.clear(frontTextarea);
    await user.type(frontTextarea, "Pergunta reformulada");

    const submitButton = screen.getByRole("button", {
      name: "Salvar e Reativar",
    });
    await user.click(submitButton);

    // Pula etapa 2 e envia resetProgress = true diretamente
    expect(mockOnSave).toHaveBeenCalledTimes(1);
    expect(mockOnSave).toHaveBeenCalledWith(
      "Pergunta reformulada",
      "Resposta antiga",
      "Capítulo 1",
      true,
    );
  });

  it("deve salvar sem reativar (resetProgress = false) quando apenas o contexto mudar em cartão SUSPENDED", async () => {
    const user = userEvent.setup();
    const mockOnSave = vi.fn();

    render(
      <ToastProvider>
        <EditFlashcardModal
          initialFrontContent="Pergunta fixa"
          initialBackContent="Resposta fixa"
          initialSourceContext="Capítulo 1"
          initialState="SUSPENDED"
          onClose={vi.fn()}
          onSave={mockOnSave}
        />
      </ToastProvider>,
    );

    const contextInput = screen.getByDisplayValue("Capítulo 1");
    await user.clear(contextInput);
    await user.type(contextInput, "Capítulo 2");

    await user.click(screen.getByRole("button", { name: "Salvar Alterações" }));

    expect(mockOnSave).toHaveBeenCalledWith(
      "Pergunta fixa",
      "Resposta fixa",
      "Capítulo 2",
      false,
    );
  });

  it("deve exibir selo Suspenso (Leech) e micro-dica de reativação na FlashcardList", () => {
    render(
      <FlashcardList
        flashcards={[
          {
            id: "card-leech-1",
            frontContent: "Frente difícil",
            backContent: "Verso difícil",
            sourceContext: null,
            aiModelSource: null,
            isEditedAfterAi: false,
            state: "SUSPENDED",
          },
        ]}
        totalCount={1}
        hasMore={false}
        onLoadMore={vi.fn()}
        onEditCard={vi.fn()}
        onDeleteCard={vi.fn()}
      />,
    );

    expect(screen.getByText("Suspenso (Leech)")).toBeInTheDocument();
    expect(
      screen.getByText(/Excesso de falhas — edite Frente ou Verso/i),
    ).toBeInTheDocument();
  });
});
