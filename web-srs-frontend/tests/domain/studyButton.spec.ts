import { describe, expect, it } from "vitest";
import { getStudyButtonState } from "../../src/domain/studyButton";

describe("getStudyButtonState — Padronização dos botões de estudo", () => {
  it("deve retornar botão desativado 'Sem cartões' quando totalCardsCount <= 0", () => {
    expect(getStudyButtonState(0, 0)).toEqual({
      label: "Sem cartões",
      disabled: true,
      variant: "empty",
    });
  });

  it("deve retornar botão desativado 'Você está em dia' quando há cartões mas dueCardsCount <= 0", () => {
    expect(getStudyButtonState(5, 0)).toEqual({
      label: "Você está em dia",
      disabled: true,
      variant: "up-to-date",
    });
  });

  it("deve retornar botão ativo 'Iniciar Estudo (N)' quando dueCardsCount > 0", () => {
    expect(getStudyButtonState(10, 4)).toEqual({
      label: "Iniciar Estudo (4)",
      disabled: false,
      variant: "ready",
    });
  });
});
