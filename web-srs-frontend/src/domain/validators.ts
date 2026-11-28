// src/domain/validators.ts
// Centraliza as regras de negócio de formulários, permitindo testabilidade sem onerar o React.

import type { AuthMode } from "./auth";

export const validateDeckInput = (title: string, description: string): string | null => {
  const safeTitle = title.trim();
  if (!safeTitle) return "O Título do Baralho é obrigatório.";
  if (safeTitle.length > 100) return "O título excedeu o limite de segurança (100 caracteres).";
  if (description.trim().length > 500) return "A descrição excedeu o limite de segurança (500 caracteres).";
  return null;
};

export const validateFlashcardInput = (front: string, back: string, source: string): string | null => {
  const safeFront = front.trim();
  const safeBack = back.trim();
  const safeSource = source.trim();
  if (!safeFront || safeFront.length < 2) return "A Frente do cartão exige no mínimo 2 caracteres.";
  if (safeFront.length > 2000) return "A Frente excedeu o limite de segurança (2000 caracteres).";
  if (!safeBack || safeBack.length < 2) return "O Verso do cartão exige no mínimo 2 caracteres.";
  if (safeBack.length > 3000) return "O Verso excedeu o limite de segurança (3000 caracteres).";
  if (safeSource && safeSource.length > 255) return "O Contexto de Origem não pode exceder 255 caracteres.";
  return null;
};

// SSOT: Regras de higienização de credenciais centralizadas e isoladas da UI
export const validateCredentialsInput = (email: string, password: string): string | null => {
  const safeEmail = email.trim();
  const safePassword = password.trim();
  
  if (!safeEmail && !safePassword) {
    return "Preencha o e-mail ou a nova senha para atualizar.";
  }
  if (safePassword && safePassword.length < 6) {
    return "A nova senha deve ter no mínimo 6 caracteres.";
  }
  if (safeEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
    return "Forneça um endereço de e-mail válido.";
  }
  
  return null;
};

// SSOT: Validação pura da etapa final de recuperação de senha (RF16 / Base Canônica §36)
export const validatePasswordResetInput = (
  password: string,
  confirmPassword: string,
): string | null => {
  const safePassword = password.trim();
  const safeConfirm = confirmPassword.trim();

  if (safePassword.length < 6) {
    return "A nova senha deve ter no mínimo 6 caracteres.";
  }

  if (safePassword !== safeConfirm) {
    return "As senhas informadas não conferem.";
  }

  return null;
};

// SSOT: Validação contextual para os 4 fluxos da tela de autenticação (RF01 / RF16),
// impedindo submissão sem senha no Login/Cadastro sem quebrar a atualização parcial em Ajustes.
export const validateAuthFormInput = (
  mode: AuthMode,
  email: string,
  password: string,
  confirmPassword: string,
): string | null => {
  if (mode === "RESET_PASSWORD") {
    return validatePasswordResetInput(password, confirmPassword);
  }

  const safeEmail = email.trim();
  const safePassword = password.trim();

  if (mode === "FORGOT_PASSWORD") {
    if (!safeEmail) {
      return "Informe seu e-mail para receber o link de recuperação.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
      return "Forneça um endereço de e-mail válido.";
    }
    return null;
  }

  if (!safeEmail) {
    return "O endereço de e-mail é obrigatório.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
    return "Forneça um endereço de e-mail válido.";
  }
  if (safePassword.length < 6) {
    return "A senha deve ter no mínimo 6 caracteres.";
  }

  return null;
};

// SSOT: Formato HH:mm compartilhado com UpdateUserSettingsInput no Backend (RN06)
export const ROLLOVER_TIME_REGEX = /^([0-1]?[0-9]|2[0-3]):([0-5][0-9])$/;

// SSOT: Limites cognitivos diários sincronizados com `USER_SETTINGS_LIMITS` no Backend (RN01 / §36)
export const USER_SETTINGS_LIMITS = {
  DAILY_NEW_MIN: 0,
  DAILY_NEW_MAX: 500,
  MAX_REVIEWS_MIN: 10,
  MAX_REVIEWS_MAX: 2000,
} as const;

// SSOT: Regras de contenção matemática para metas cognitivas e limites de estudo
export const validateSettingsInput = (
  dailyNewCardLimit: number,
  maxDailyReviews: number,
  dailyRolloverTime: string,
  timezone: string,
): string | null => {
  if (
    isNaN(dailyNewCardLimit) ||
    dailyNewCardLimit < USER_SETTINGS_LIMITS.DAILY_NEW_MIN ||
    dailyNewCardLimit > USER_SETTINGS_LIMITS.DAILY_NEW_MAX
  ) {
    return `O limite de novos cartões deve estar entre ${USER_SETTINGS_LIMITS.DAILY_NEW_MIN} e ${USER_SETTINGS_LIMITS.DAILY_NEW_MAX}.`;
  }
  if (
    isNaN(maxDailyReviews) ||
    maxDailyReviews < USER_SETTINGS_LIMITS.MAX_REVIEWS_MIN ||
    maxDailyReviews > USER_SETTINGS_LIMITS.MAX_REVIEWS_MAX
  ) {
    return `O limite máximo de revisões deve estar entre ${USER_SETTINGS_LIMITS.MAX_REVIEWS_MIN} e ${USER_SETTINGS_LIMITS.MAX_REVIEWS_MAX}.`;
  }
  const safeRollover = dailyRolloverTime.trim();
  if (!safeRollover) {
    return "O horário de virada diária é obrigatório.";
  }
  if (!ROLLOVER_TIME_REGEX.test(safeRollover)) {
    return "O horário de virada deve seguir o formato HH:mm (ex: 04:00).";
  }
  if (!timezone.trim()) {
    return "O fuso horário é obrigatório.";
  }
  return null;
};

// SSOT: Regra de negócio para elegibilidade de recompensa cognitiva (RN11)
export const checkStreakBonusEligibility = (streak: number): boolean => {
  // A regra de negócio exige um mínimo de 3 dias consecutivos para o bônus
  return streak >= 3;
};

// SSOT: Limites e validação da geração atômica com IA (RF13 / UC16)
export const AI_GENERATION_LIMITS = {
  SOURCE_TEXT_MIN: 20,
  SOURCE_TEXT_MAX: 15000,
  MIN_CARDS: 1,
  MAX_CARDS: 15,
  DEFAULT_CARDS: 5,
} as const;

export const validateAiGenerationInput = (
  sourceText: string,
  cardCount: number,
  sourceContext: string,
): string | null => {
  const safeText = sourceText.trim();
  const safeContext = sourceContext.trim();

  if (safeText.length < AI_GENERATION_LIMITS.SOURCE_TEXT_MIN) {
    return `Forneça pelo menos ${AI_GENERATION_LIMITS.SOURCE_TEXT_MIN} caracteres de conteúdo para gerar flashcards atômicos.`;
  }
  if (safeText.length > AI_GENERATION_LIMITS.SOURCE_TEXT_MAX) {
    return `O texto de entrada excedeu o limite de segurança (${AI_GENERATION_LIMITS.SOURCE_TEXT_MAX} caracteres).`;
  }
  if (
    !Number.isInteger(cardCount) ||
    cardCount < AI_GENERATION_LIMITS.MIN_CARDS ||
    cardCount > AI_GENERATION_LIMITS.MAX_CARDS
  ) {
    return `Escolha entre ${AI_GENERATION_LIMITS.MIN_CARDS} e ${AI_GENERATION_LIMITS.MAX_CARDS} cartões por geração.`;
  }
  if (safeContext.length > 255) {
    return "O Contexto de Origem não pode exceder 255 caracteres.";
  }

  return null;
};

export interface CuratedDraftValidationItem {
  frontContent: string;
  backContent: string;
  sourceContext: string;
}

export const validateCuratedDrafts = (
  selectedDrafts: readonly CuratedDraftValidationItem[],
): string | null => {
  if (selectedDrafts.length === 0) {
    return "Selecione pelo menos 1 cartão para salvar no baralho.";
  }
  if (selectedDrafts.length > AI_GENERATION_LIMITS.MAX_CARDS) {
    return `É possível salvar no máximo ${AI_GENERATION_LIMITS.MAX_CARDS} cartões por lote.`;
  }

  for (let i = 0; i < selectedDrafts.length; i += 1) {
    const draft = selectedDrafts[i];
    const cardError = validateFlashcardInput(
      draft.frontContent,
      draft.backContent,
      draft.sourceContext,
    );
    if (cardError) {
      return `Cartão #${i + 1}: ${cardError}`;
    }
  }

  return null;
};
