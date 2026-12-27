import {
  InMemoryCache,
  type FieldFunctionOptions,
  type Reference,
} from "@apollo/client/core";

/**
 * Política de substituição deduplicada para coleções completas retornadas pelo servidor.
 *
 * Explicação didática (prevenção de cartões fantasmas):
 * - A política anterior (`mergeDeduplicating`) fazia append (`[...existing, ...incoming]`),
 *   comportamento indicado apenas para paginação incremental (`fetchMore`).
 * - Como `myDecks`, `deckFlashcards`, `dueFlashcards` e `chaosStudyQueue` retornam a coleção
 *   completa vigente no backend, manter itens antigos fazia cartões já graduados no Modo Padrão
 *   permanecerem como "fantasmas" em cache ao retornar ao Modo Chaos (e vice-versa).
 * - Substituir `existing` por `incoming` (deduplicando apenas duplicatas dentro do próprio
 *   payload) garante sincronia exata com o SSOT do backend sem sacrificar proteção contra chaves repetidas.
 */
export const replaceDeduplicating = (
  _existing: readonly Reference[] | undefined,
  incoming: readonly Reference[] = [],
  { readField }: FieldFunctionOptions,
): Reference[] => {
  const seenIds = new Set<unknown>();
  const deduplicated: Reference[] = [];

  incoming.forEach((ref) => {
    const id = readField("id", ref);
    if (id === undefined || !seenIds.has(id)) {
      if (id !== undefined) {
        seenIds.add(id);
      }
      deduplicated.push(ref);
    }
  });

  return deduplicated;
};

/**
 * Constrói o `InMemoryCache` padronizado da aplicação.
 * Extraído para módulo puro sem dependências de ambiente (`VITE_API_URL` / Supabase),
 * permitindo reutilização fiel nas suítes Vitest.
 */
export const createApolloCache = (): InMemoryCache =>
  new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {
          myDecks: {
            keyArgs: false,
            merge: replaceDeduplicating,
          },
          deckFlashcards: {
            keyArgs: ["deckId"],
            merge: replaceDeduplicating,
          },
          dueFlashcards: {
            keyArgs: ["deckId"],
            merge: replaceDeduplicating,
          },
          chaosStudyQueue: {
            keyArgs: false,
            merge: replaceDeduplicating,
          },
        },
      },
      Deck: {
        fields: {
          flashcards: {
            keyArgs: false,
            merge: replaceDeduplicating,
          },
          _count: {
            read(existing, { readField }) {
              const flashcardsRefs = readField("flashcards");

              if (Array.isArray(flashcardsRefs)) {
                return {
                  ...(existing && typeof existing === "object" ? existing : {}),
                  flashcards: flashcardsRefs.length,
                };
              }

              return existing;
            },
          },
        },
      },
    },
  });
