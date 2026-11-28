import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MockedProvider } from "@apollo/client/testing/react";
import { EditDeckModal } from "../../src/components/EditDeckModal";
import { ToastProvider } from "../../src/context/ToastProvider";

describe("Componente: EditDeckModal (A11y / Focus Trap)", () => {
  it("deve renderizar com atributos ARIA de diálogo e fechar ao pressionar Escape via useFocusTrap", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <MockedProvider mocks={[]}>
        <ToastProvider>
          <EditDeckModal
            onClose={onClose}
            deck={{
              __typename: "Deck",
              id: "deck-uuid-1",
              title: "Algoritmos",
              description: "Estruturas e grafos",
              sourceLanguage: "pt-BR",
              targetLanguage: "en-US",
              isArchived: false,
              dueCardsCount: 0,
              flashcards: [],
            }}
          />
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
});
