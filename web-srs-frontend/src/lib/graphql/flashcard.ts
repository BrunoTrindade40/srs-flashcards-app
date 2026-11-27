import { graphql } from "../../gql";

export const CREATE_FLASHCARD = graphql(`
  mutation CreateFlashcard($data: CreateFlashcardInput!) {
    createFlashcard(data: $data) {
      id
      frontContent
      backContent
      sourceContext
      imageUrl
      audioUrl
      aiModelSource
      isEditedAfterAi
      state
    }
  }
`);

// [STAND BY - FASE 3 / RF13]: Persistência em lote da curadoria visual de IA
// export const CREATE_FLASHCARDS_BATCH = graphql(`
//   mutation CreateFlashcardsBatch($data: CreateFlashcardsBatchInput!) {
//     createFlashcardsBatch(data: $data) {
//       id
//       frontContent
//       backContent
//       sourceContext
//       imageUrl
//       audioUrl
//       aiModelSource
//       isEditedAfterAi
//     }
//   }
// `);

export const UPDATE_FLASHCARD = graphql(`
  mutation UpdateFlashcard($data: UpdateFlashcardInput!) {
    updateFlashcard(data: $data) {
      id
      frontContent
      backContent
      sourceContext
      imageUrl
      audioUrl
      aiModelSource
      isEditedAfterAi
      state
    }
  }
`);

// CORREÇÃO: Restaurada a sintaxe correta e a seleção de subcampo '{ id }' exigida pelo Backend
export const REMOVE_FLASHCARD = graphql(`
  mutation RemoveFlashcard($id: ID!) {
    removeFlashcard(id: $id) {
      id
    }
  }
`);