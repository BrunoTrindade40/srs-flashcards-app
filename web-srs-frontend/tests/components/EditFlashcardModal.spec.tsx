import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EditFlashcardModal } from "../../src/components/EditFlashcardModal";
import { ToastProvider } from "../../src/context/ToastProvider";

describe("EditFlashcardModal — Preview AST (UI05) e RN02 Condicional", () => {
  it("deve alternar para a aba Curadoria Visual (Preview AST) renderizando Markdown e retornar à Edição", async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <EditFlashcardModal
          initialFrontContent="O que é **FSRS-6**?"
          initialBackContent="Modelo estocástico *DSR*."
          initialSourceContext={null}
          initialState="NEW"
          onClose={vi.fn()}
          onSave={vi.fn()}
        />
      </ToastProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: /Curadoria Visual \(Preview AST\)/i }),
    );

    const boldText = screen.getByText("FSRS-6");
    expect(boldText.tagName).toBe("STRONG");
    expect(screen.getByText("Frente (Preview AST)")).toBeInTheDocument();
    expect(screen.getByText("Verso (Preview AST)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Edição/i }));
    expect(screen.getByDisplayValue("O que é **FSRS-6**?")).toBeInTheDocument();
  });

  it("deve salvar diretamente com resetProgress=false para cartão NEW mesmo alterando Frente/Verso", async () => {
    const user = userEvent.setup();
    const mockOnSave = vi.fn();

    render(
      <ToastProvider>
        <EditFlashcardModal
          initialFrontContent="Pergunta inicial"
          initialBackContent="Resposta inicial"
          initialSourceContext={null}
          initialState="NEW"
          onClose={vi.fn()}
          onSave={mockOnSave}
        />
      </ToastProvider>,
    );

    const frontTextarea = screen.getAllByRole("textbox")[0];
    await user.clear(frontTextarea);
    await user.type(frontTextarea, "Pergunta editada ainda NEW");

    await user.click(
      screen.getByRole("button", { name: "Salvar Alterações" }),
    );

    expect(
      screen.queryByText(/Atenção: Impacto no Aprendizado/i),
    ).not.toBeInTheDocument();
    expect(mockOnSave).toHaveBeenCalledWith(
      "Pergunta editada ainda NEW",
      "Resposta inicial",
      null,
      false,
    );
  });

  it("deve salvar diretamente sem Etapa 2 quando apenas o sourceContext mudar em cartão REVIEW", async () => {
    const user = userEvent.setup();
    const mockOnSave = vi.fn();

    render(
      <ToastProvider>
        <EditFlashcardModal
          initialFrontContent="Conceito consolidado"
          initialBackContent="Definição consolidada"
          initialSourceContext="Capítulo 1"
          initialState="REVIEW"
          onClose={vi.fn()}
          onSave={mockOnSave}
        />
      </ToastProvider>,
    );

    const contextInput = screen.getByDisplayValue("Capítulo 1");
    await user.clear(contextInput);
    await user.type(contextInput, "Capítulo 4");

    await user.click(
      screen.getByRole("button", { name: "Salvar Alterações" }),
    );

    expect(mockOnSave).toHaveBeenCalledWith(
      "Conceito consolidado",
      "Definição consolidada",
      "Capítulo 4",
      false,
    );
  });

  it("deve exigir confirmação RN02 quando cartão com histórico (REVIEW) tiver Frente/Verso alterados", async () => {
    const user = userEvent.setup();
    const mockOnSave = vi.fn();

    const { unmount } = render(
      <ToastProvider>
        <EditFlashcardModal
          initialFrontContent="Pergunta antiga"
          initialBackContent="Resposta antiga"
          initialSourceContext={null}
          initialState="REVIEW"
          onClose={vi.fn()}
          onSave={mockOnSave}
        />
      </ToastProvider>,
    );

    const frontTextarea = screen.getAllByRole("textbox")[0];
    await user.clear(frontTextarea);
    await user.type(frontTextarea, "Conceito totalmente novo");

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(
      screen.getByText("Atenção: Impacto no Aprendizado"),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Resetar Progresso" }),
    );
    expect(mockOnSave).toHaveBeenCalledWith(
      "Conceito totalmente novo",
      "Resposta antiga",
      null,
      true,
    );

    unmount();

    // Verifica também a opção "Manter Progresso" (pequena correção ortográfica)
    const mockKeepSave = vi.fn();
    render(
      <ToastProvider>
        <EditFlashcardModal
          initialFrontContent="Pergunta com erro de digitasão"
          initialBackContent="Resposta"
          initialSourceContext={null}
          initialState="LEARNING"
          onClose={vi.fn()}
          onSave={mockKeepSave}
        />
      </ToastProvider>,
    );

    const typoTextarea = screen.getAllByRole("textbox")[0];
    await user.clear(typoTextarea);
    await user.type(typoTextarea, "Pergunta com erro de digitação");

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    await user.click(
      screen.getByRole("button", { name: "Manter Progresso" }),
    );
    expect(mockKeepSave).toHaveBeenCalledWith(
      "Pergunta com erro de digitação",
      "Resposta",
      null,
      false,
    );
  });
});
