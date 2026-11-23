// [STAND BY - FASE 3 / RF13]: Operação GraphQL de geração atômica com Gemini API fora do escopo da Fase 1 (MVP).
// Descomentar na Fase 3 após reativar AiModule em api-srs-backend/src/app.module.ts e rodar `npm run generate`.
//
// import { graphql } from "../../gql";
//
// export const GENERATE_FLASHCARDS_WITH_AI = graphql(`
//   mutation GenerateFlashcardsWithAi($data: GenerateFlashcardsInput!) {
//     generateFlashcardsWithAi(data: $data) {
//       model
//       drafts {
//         frontContent
//         backContent
//         sourceContext
//       }
//     }
//   }
// `);

export {};
