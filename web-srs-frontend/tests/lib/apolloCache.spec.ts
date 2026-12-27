import { describe, expect, it } from "vitest";
import { createApolloCache } from "../../src/lib/apolloCache";
import { GET_DECK_DETAILS, GET_MY_DECKS } from "../../src/lib/graphql/deck";
import {
  GET_CHAOS_STUDY_QUEUE,
  GET_DUE_FLASHCARDS,
} from "../../src/lib/graphql/study";

const makeFlashcard = (id: string) => ({
  __typename: "Flashcard" as const,
  id,
  frontContent: `Frente ${id}`,
  backContent: `Verso ${id}`,
  sourceContext: null,
  due: null,
  state: "REVIEW" as const,
});

const makeDeck = (id: string, title: string, flashcardsCount: number) => ({
  __typename: "Deck" as const,
  id,
  title,
  description: null,
  sourceLanguage: "pt-BR",
  targetLanguage: "en-US",
  isArchived: false,
  dueCardsCount: 1,
  _count: {
    __typename: "DeckCount" as const,
    flashcards: flashcardsCount,
  },
});

describe("lib/apolloCache — Substituição deduplicada sem cartões fantasmas", () => {
  it("deve substituir chaosStudyQueue e dueFlashcards ao receber lista menor ou vazia do servidor", () => {
    const cache = createApolloCache();

    // 1. Primeira visita ao Modo Caos grava 2 cartões
    cache.writeQuery({
      query: GET_CHAOS_STUDY_QUEUE,
      variables: { limit: 50 },
      data: {
        chaosStudyQueue: [makeFlashcard("card-1"), makeFlashcard("card-2")],
      },
    });

    // 2. Após graduar `card-1` no Modo Padrão, o refetch do Modo Caos retorna apenas `card-2`
    cache.writeQuery({
      query: GET_CHAOS_STUDY_QUEUE,
      variables: { limit: 50 },
      data: {
        chaosStudyQueue: [makeFlashcard("card-2")],
      },
    });

    const updatedChaos = cache.readQuery({
      query: GET_CHAOS_STUDY_QUEUE,
      variables: { limit: 50 },
    });
    expect(updatedChaos?.chaosStudyQueue.map((c) => c.id)).toEqual(["card-2"]);

    // 3. Quando todos foram concluídos fora da fila, o retorno vazio zera o cache sem fantasmas
    cache.writeQuery({
      query: GET_CHAOS_STUDY_QUEUE,
      variables: { limit: 50 },
      data: {
        chaosStudyQueue: [],
      },
    });

    const emptyChaos = cache.readQuery({
      query: GET_CHAOS_STUDY_QUEUE,
      variables: { limit: 50 },
    });
    expect(emptyChaos?.chaosStudyQueue).toEqual([]);

    // 4. Mesmo comportamento para `dueFlashcards` por baralho (`keyArgs: ["deckId"]`)
    cache.writeQuery({
      query: GET_DUE_FLASHCARDS,
      variables: { deckId: "deck-1" },
      data: {
        dueFlashcards: [makeFlashcard("card-1"), makeFlashcard("card-2")],
      },
    });
    cache.writeQuery({
      query: GET_DUE_FLASHCARDS,
      variables: { deckId: "deck-1" },
      data: {
        dueFlashcards: [makeFlashcard("card-2")],
      },
    });

    const updatedDeckQueue = cache.readQuery({
      query: GET_DUE_FLASHCARDS,
      variables: { deckId: "deck-1" },
    });
    expect(updatedDeckQueue?.dueFlashcards.map((c) => c.id)).toEqual([
      "card-2",
    ]);
  });

  it("deve deduplicar itens repetidos no mesmo payload e remover baralhos ausentes em myDecks", () => {
    const cache = createApolloCache();

    cache.writeQuery({
      query: GET_MY_DECKS,
      data: {
        myDecks: [
          makeDeck("deck-1", "Baralho 1", 4),
          makeDeck("deck-1", "Baralho 1", 4),
          makeDeck("deck-2", "Baralho 2", 7),
        ],
      },
    });

    const initialDecks = cache.readQuery({ query: GET_MY_DECKS });
    expect(initialDecks?.myDecks.map((d) => d.id)).toEqual([
      "deck-1",
      "deck-2",
    ]);

    cache.writeQuery({
      query: GET_MY_DECKS,
      data: {
        myDecks: [makeDeck("deck-2", "Baralho 2", 7)],
      },
    });

    const refreshedDecks = cache.readQuery({ query: GET_MY_DECKS });
    expect(refreshedDecks?.myDecks.map((d) => d.id)).toEqual(["deck-2"]);
  });

  it("deve derivar Deck._count.flashcards via flashcards em memória quando a coleção estiver materializada", () => {
    const cache = createApolloCache();

    // Antes de abrir detalhes: usa o `_count.flashcards` agregado pelo backend
    cache.writeQuery({
      query: GET_MY_DECKS,
      data: {
        myDecks: [makeDeck("deck-1", "Baralho 1", 10)],
      },
    });
    expect(
      cache.readQuery({ query: GET_MY_DECKS })?.myDecks[0]?._count?.flashcards,
    ).toBe(10);

    // Após materializar `Deck.flashcards`, o TypePolicy lê `.length` para evitar Stale Cache
    cache.writeQuery({
      query: GET_DECK_DETAILS,
      variables: { id: "deck-1" },
      data: {
        deck: {
          __typename: "Deck",
          id: "deck-1",
          title: "Baralho 1",
          description: null,
          sourceLanguage: "pt-BR",
          targetLanguage: "en-US",
          isArchived: false,
          dueCardsCount: 1,
          flashcards: [
            {
              ...makeFlashcard("card-1"),
              aiModelSource: null,
              isEditedAfterAi: false,
            },
            {
              ...makeFlashcard("card-2"),
              aiModelSource: null,
              isEditedAfterAi: false,
            },
          ],
        },
      },
    });

    expect(
      cache.readQuery({ query: GET_MY_DECKS })?.myDecks[0]?._count?.flashcards,
    ).toBe(2);
  });
});
