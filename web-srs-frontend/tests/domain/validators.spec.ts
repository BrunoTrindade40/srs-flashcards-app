import { describe, expect, it } from "vitest";
import {
  validateAuthFormInput,
  validateSettingsInput,
} from "../../src/domain/validators";

describe("Domínio: validateAuthFormInput (RF01 / RF16)", () => {
  it("deve exigir e-mail válido e senha mínima de 6 caracteres no LOGIN e SIGNUP", () => {
    expect(validateAuthFormInput("LOGIN", "", "123456", "")).toBe(
      "O endereço de e-mail é obrigatório.",
    );
    expect(validateAuthFormInput("SIGNUP", "invalido", "123456", "")).toBe(
      "Forneça um endereço de e-mail válido.",
    );
    expect(validateAuthFormInput("LOGIN", "aluno@uvv.br", "", "")).toBe(
      "A senha deve ter no mínimo 6 caracteres.",
    );
    expect(validateAuthFormInput("SIGNUP", "aluno@uvv.br", "12345", "")).toBe(
      "A senha deve ter no mínimo 6 caracteres.",
    );
    expect(
      validateAuthFormInput("LOGIN", " aluno@uvv.br ", "segredo123", ""),
    ).toBeNull();
    expect(
      validateAuthFormInput("SIGNUP", "aluno@uvv.br", "segredo123", ""),
    ).toBeNull();
  });

  it("deve validar apenas o e-mail no modo FORGOT_PASSWORD", () => {
    expect(validateAuthFormInput("FORGOT_PASSWORD", "   ", "", "")).toBe(
      "Informe seu e-mail para receber o link de recuperação.",
    );
    expect(validateAuthFormInput("FORGOT_PASSWORD", "sem-arroba", "", "")).toBe(
      "Forneça um endereço de e-mail válido.",
    );
    expect(
      validateAuthFormInput("FORGOT_PASSWORD", "aluno@uvv.br", "", ""),
    ).toBeNull();
  });

  it("deve validar senha e confirmação no modo RESET_PASSWORD", () => {
    expect(
      validateAuthFormInput("RESET_PASSWORD", "", "123", "123"),
    ).toBe("A nova senha deve ter no mínimo 6 caracteres.");
    expect(
      validateAuthFormInput("RESET_PASSWORD", "", "novaSenha123", "outra123"),
    ).toBe("As senhas informadas não conferem.");
    expect(
      validateAuthFormInput("RESET_PASSWORD", "", "novaSenha123", "novaSenha123"),
    ).toBeNull();
  });
});

describe("Domínio: validateSettingsInput (RN01 / RN06)", () => {
  it("deve aceitar os limites extremos sincronizados com o backend (0..500 e 10..2000)", () => {
    expect(
      validateSettingsInput(0, 10, "04:00", "America/Sao_Paulo"),
    ).toBeNull();
    expect(
      validateSettingsInput(500, 2000, "23:59", "America/Sao_Paulo"),
    ).toBeNull();
  });

  it("deve rejeitar limites fora da faixa, rollover inválido ou timezone vazio", () => {
    expect(
      validateSettingsInput(-1, 100, "04:00", "America/Sao_Paulo"),
    ).toBe("O limite de novos cartões deve estar entre 0 e 500.");
    expect(
      validateSettingsInput(501, 100, "04:00", "America/Sao_Paulo"),
    ).toBe("O limite de novos cartões deve estar entre 0 e 500.");
    expect(
      validateSettingsInput(20, 9, "04:00", "America/Sao_Paulo"),
    ).toBe("O limite máximo de revisões deve estar entre 10 e 2000.");
    expect(
      validateSettingsInput(20, 2001, "04:00", "America/Sao_Paulo"),
    ).toBe("O limite máximo de revisões deve estar entre 10 e 2000.");
    expect(
      validateSettingsInput(20, 100, "25:00", "America/Sao_Paulo"),
    ).toBe("O horário de virada deve seguir o formato HH:mm (ex: 04:00).");
    expect(validateSettingsInput(20, 100, "04:00", "  ")).toBe(
      "O fuso horário é obrigatório.",
    );
  });
});
