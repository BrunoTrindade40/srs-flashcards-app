import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FlashcardList } from "../../src/components/FlashcardList";

const buildCard = (index: number) => ({
  id: `card-${index}`,
  frontContent: `Frente ${index}`,
  backContent: `Verso ${index}`,
  sourceContext: null,
  aiModelSource: null,
  isEditedAfterAi: false,
  state: "NEW" as const,
});

describe("Componente: FlashcardList (RNF04 — Opção A)", () => {
  it("deve exibir o total simples quando todos os cartões estiverem visíveis", () => {
    render(
      <FlashcardList
        flashcards={[buildCard(1), buildCard(2)]}
        totalCount={2}
        hasMore={false}
        onLoadMore={vi.fn()}
        onEditCard={vi.fn()}
        onDeleteCard={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Cartões no Baralho (2)" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Carregar Mais Cartões" }),
    ).not.toBeInTheDocument();
  });

  it("deve exibir 'Exibindo X de Y' e acionar onLoadMore quando houver paginação", () => {
    const onLoadMore = vi.fn();
    const visibleCards = Array.from({ length: 20 }, (_, i) =>
      buildCard(i + 1),
    );

    render(
      <FlashcardList
        flashcards={visibleCards}
        totalCount={25}
        hasMore={true}
        onLoadMore={onLoadMore}
        onEditCard={vi.fn()}
        onDeleteCard={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Cartões no Baralho (Exibindo 20 de 25)",
      }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Carregar Mais Cartões" }),
    );
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});
