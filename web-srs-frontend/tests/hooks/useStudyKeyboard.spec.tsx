import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useStudyKeyboard } from "../../src/hooks/useStudyKeyboard";

interface KeyboardHarnessProps {
  showAnswer: boolean;
  onShowAnswer: () => void;
  onRate: (rating: number) => void;
  onExit: () => void;
  disabled?: boolean;
}

const KeyboardHarness = (props: KeyboardHarnessProps) => {
  useStudyKeyboard(props);
  return <div data-testid="study-keyboard-harness" />;
};

describe("useStudyKeyboard — Atalhos e Acessibilidade (UI04)", () => {
  it("deve acionar onExit ao pressionar Escape mesmo quando disabled for true (tela 'Você está em dia!')", () => {
    const onShowAnswer = vi.fn();
    const onRate = vi.fn();
    const onExit = vi.fn();

    render(
      <KeyboardHarness
        showAnswer={false}
        onShowAnswer={onShowAnswer}
        onRate={onRate}
        onExit={onExit}
        disabled={true}
      />,
    );

    fireEvent.keyDown(window, { key: "Escape" });

    expect(onExit).toHaveBeenCalledTimes(1);
    expect(onShowAnswer).not.toHaveBeenCalled();
    expect(onRate).not.toHaveBeenCalled();
  });

  it("deve ignorar Espaço, Enter e notas 1..4 quando disabled for true", () => {
    const onShowAnswer = vi.fn();
    const onRate = vi.fn();
    const onExit = vi.fn();

    render(
      <KeyboardHarness
        showAnswer={true}
        onShowAnswer={onShowAnswer}
        onRate={onRate}
        onExit={onExit}
        disabled={true}
      />,
    );

    fireEvent.keyDown(window, { key: " ", code: "Space" });
    fireEvent.keyDown(window, { key: "Enter" });
    fireEvent.keyDown(window, { key: "1" });
    fireEvent.keyDown(window, { key: "2" });
    fireEvent.keyDown(window, { key: "3" });
    fireEvent.keyDown(window, { key: "4" });

    expect(onShowAnswer).not.toHaveBeenCalled();
    expect(onRate).not.toHaveBeenCalled();
    expect(onExit).not.toHaveBeenCalled();
  });

  it("deve virar o cartão com Espaço/Enter quando showAnswer=false e avaliar notas 1..4 quando showAnswer=true", () => {
    const onShowAnswer = vi.fn();
    const onRate = vi.fn();
    const onExit = vi.fn();

    const { rerender } = render(
      <KeyboardHarness
        showAnswer={false}
        onShowAnswer={onShowAnswer}
        onRate={onRate}
        onExit={onExit}
        disabled={false}
      />,
    );

    // Enquanto resposta oculta, notas numéricas não disparam e Espaço vira o cartão
    fireEvent.keyDown(window, { key: "3" });
    expect(onRate).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: " ", code: "Space" });
    fireEvent.keyDown(window, { key: "Enter" });
    expect(onShowAnswer).toHaveBeenCalledTimes(2);

    // Após revelar resposta, notas 1..4 disparam e Escape encerra sessão
    rerender(
      <KeyboardHarness
        showAnswer={true}
        onShowAnswer={onShowAnswer}
        onRate={onRate}
        onExit={onExit}
        disabled={false}
      />,
    );

    fireEvent.keyDown(window, { key: "1" });
    fireEvent.keyDown(window, { key: "2" });
    fireEvent.keyDown(window, { key: "3" });
    fireEvent.keyDown(window, { key: "4" });
    fireEvent.keyDown(window, { key: "Escape" });

    expect(onRate).toHaveBeenNthCalledWith(1, 1);
    expect(onRate).toHaveBeenNthCalledWith(2, 2);
    expect(onRate).toHaveBeenNthCalledWith(3, 3);
    expect(onRate).toHaveBeenNthCalledWith(4, 4);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
