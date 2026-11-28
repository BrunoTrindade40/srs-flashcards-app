import { graphql } from "../../gql";

export const GET_MY_DECKS = graphql(`
  query GetMyDecks {
    myDecks {
      id
      title
      description
      sourceLanguage
      targetLanguage
      isArchived
      dueCardsCount
      _count {
        flashcards
      }
    }
  }
`);

export const GET_DECK_DETAILS = graphql(`
  query GetDeckDetails($id: ID!) {
    deck(id: $id) {
      id
      title
      description
      sourceLanguage
      targetLanguage
      isArchived
      dueCardsCount
      flashcards {
        id
        frontContent
        backContent
        sourceContext
        aiModelSource
        isEditedAfterAi
        state
      }
    }
  }
`);

export const CREATE_DECK = graphql(`
  mutation CreateDeck($data: CreateDeckInput!) {
    createDeck(data: $data) {
      id
      title
      description
      sourceLanguage
      targetLanguage
      isArchived
      dueCardsCount
      _count {
        flashcards
      }
    }
  }
`);

export const UPDATE_DECK = graphql(`
  mutation UpdateDeck($data: UpdateDeckInput!) {
    updateDeck(data: $data) {
      id
      title
      description
      sourceLanguage
      targetLanguage
      isArchived
    }
  }
`);

export const TOGGLE_DECK_ARCHIVE = graphql(`
  mutation ToggleDeckArchive($id: ID!) {
    toggleDeckArchive(id: $id) {
      id
      title
      description
      sourceLanguage
      targetLanguage
      isArchived
      dueCardsCount
    }
  }
`);

export const DELETE_DECK = graphql(`
  mutation DeleteDeck($id: ID!) {
    removeDeck(id: $id)
  }
`);