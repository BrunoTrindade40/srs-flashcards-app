import type { CardState } from "../gql/graphql";

/**
 * Dicionário imutável espelhando o Enum nominal CardState do contrato GraphQL/Prisma.
 * Substitui `enum` do TypeScript para compatibilidade com `erasableSyntaxOnly`
 * e garante cobertura exaustiva em tempo de compilação via `satisfies`.
 */
export const CARD_STATES = {
  NEW: "NEW",
  LEARNING: "LEARNING",
  REVIEW: "REVIEW",
  RELEARNING: "RELEARNING",
  SUSPENDED: "SUSPENDED",
} as const satisfies Record<CardState, CardState>;

// Base Canônica §35: lista tipada como `readonly string[]` para validar strings
// vindas da fronteira de rede sem degradar a inferência estática para `any[]`.
const VALID_CARD_STATES: readonly string[] = Object.values(CARD_STATES);

/**
 * Type Guard puro para validação de fronteira (Network Boundary — Base Canônica §35).
 * Garante que o valor retornado pelo Apollo Client pertence ao Enum nominal CardState.
 */
export function isValidCardState(
  state: string | null | undefined,
): state is CardState {
  if (state === null || state === undefined) {
    return false;
  }

  return VALID_CARD_STATES.includes(state);
}
