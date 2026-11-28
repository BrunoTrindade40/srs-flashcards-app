import { describe, it } from "vitest";

// [STAND BY - FASE 3 / RF13]: Testes da geração de flashcards com IA pausados enquanto a feature não entra na Fase 1 (MVP).
describe.skip("GenerateFlashcardsModal [STAND BY - FASE 3 / RF13]", () => {
  it.todo("Reativar suíte de curadoria visual IA na Fase 3 (RF13 / UC16)");
});

// --- CÓDIGO ORIGINAL EM STAND BY ---
// import { InMemoryCache } from "@apollo/client/core";
// import { MockedProvider } from "@apollo/client/testing/react";
// import { fireEvent, render, screen, waitFor } from "@testing-library/react";
// import { describe, expect, it, vi } from "vitest";
// import { GenerateFlashcardsModal } from "../../src/components/GenerateFlashcardsModal";
// import { ToastProvider } from "../../src/context/ToastProvider";
// import {
//   validateAiGenerationInput,
//   validateCuratedDrafts,
// } from "../../src/domain/validators";
// import { GENERATE_FLASHCARDS_WITH_AI } from "../../src/lib/graphql/ai";
// import { CREATE_FLASHCARDS_BATCH } from "../../src/lib/graphql/flashcard";
//
// const DECK_ID = "22222222-2222-4222-8222-222222222222";
// const SOURCE_TEXT =
//   "O algoritmo FSRS modela a memória usando Estabilidade (S), Dificuldade (D) e Recuperabilidade (R) para agendar revisões espaçadas.";
//
// describe("GenerateFlashcardsModal (RF13 / UC16 / UI05)", () => {
//   it("deve validar entradas na camada de domínio antes de onerar a rede", () => {
//     expect(validateAiGenerationInput("muito curto", 5, "")).toContain(
//       "pelo menos 20 caracteres",
//     );
//     expect(validateAiGenerationInput(SOURCE_TEXT, 25, "")).toContain(
//       "entre 1 e 15",
//     );
//     expect(validateAiGenerationInput(SOURCE_TEXT, 5, "")).toBeNull();
//     expect(validateCuratedDrafts([])).toContain("Selecione pelo menos 1 cartão");
//   });
//
//   it("deve gerar rascunhos, permitir curadoria visual/edição (UC16) e persistir apenas os aprovados", async () => {
//     const onClose = vi.fn();
//
//     const mocks = [
//       {
//         request: {
//           query: GENERATE_FLASHCARDS_WITH_AI,
//           variables: {
//             data: {
//               deckId: DECK_ID,
//               sourceText: SOURCE_TEXT,
//               cardCount: 5,
//               sourceContext: undefined,
//             },
//           },
//         },
//         result: {
//           data: {
//             generateFlashcardsWithAi: {
//               __typename: "GenerateFlashcardsResult",
//               model: "gemini-4-hydrogen",
//               drafts: [
//                 {
//                   __typename: "GeneratedFlashcardDraft",
//                   frontContent: "Quais variáveis compõem o modelo FSRS?",
//                   backContent: "Estabilidade (S), Dificuldade (D) e Recuperabilidade (R).",
//                   sourceContext: "FSRS",
//                 },
//                 {
//                   __typename: "GeneratedFlashcardDraft",
//                   frontContent: "Qual o objetivo do FSRS?",
//                   backContent: "Agendar revisões espaçadas otimizando a retenção.",
//                   sourceContext: "FSRS",
//                 },
//               ],
//             },
//           },
//         },
//       },
//       {
//         request: {
//           query: CREATE_FLASHCARDS_BATCH,
//           variables: {
//             data: {
//               deckId: DECK_ID,
//               cards: [
//                 {
//                   frontContent: "Quais 3 variáveis compõem o modelo FSRS?",
//                   backContent:
//                     "Estabilidade (S), Dificuldade (D) e Recuperabilidade (R).",
//                   sourceContext: "FSRS",
//                   aiModelSource: "gemini-4-hydrogen",
//                   isEditedAfterAi: true,
//                 },
//               ],
//             },
//           },
//         },
//         result: {
//           data: {
//             createFlashcardsBatch: [
//               {
//                 __typename: "Flashcard",
//                 id: "card-ai-1",
//                 frontContent: "Quais 3 variáveis compõem o modelo FSRS?",
//                 backContent:
//                   "Estabilidade (S), Dificuldade (D) e Recuperabilidade (R).",
//                 sourceContext: "FSRS",
//                 imageUrl: null,
//                 audioUrl: null,
//                 aiModelSource: "gemini-4-hydrogen",
//                 isEditedAfterAi: true,
//               },
//             ],
//           },
//         },
//       },
//     ];
//
//     render(
//       <MockedProvider mocks={mocks} cache={new InMemoryCache()}>
//         <ToastProvider>
//           <GenerateFlashcardsModal
//             deckId={DECK_ID}
//             deckTitle="Engenharia Cognitiva"
//             onClose={onClose}
//           />
//         </ToastProvider>
//       </MockedProvider>,
//     );
//
//     const textarea = screen.getByLabelText(/Material de Estudo/i);
//     fireEvent.change(textarea, { target: { value: SOURCE_TEXT } });
//
//     fireEvent.click(screen.getByRole("button", { name: /Gerar Rascunhos/i }));
//
//     // Aguarda transição para curadoria visual (UI05)
//     expect(
//       await screen.findByText(/Curadoria Visual dos Cartões/i),
//     ).toBeInTheDocument();
//     expect(screen.getByText("gemini-4-hydrogen")).toBeInTheDocument();
//
//     // Edita o primeiro rascunho (deve ativar selo UC16: Editado pós-IA)
//     const firstFront = screen.getByDisplayValue(
//       "Quais variáveis compõem o modelo FSRS?",
//     );
//     fireEvent.change(firstFront, {
//       target: { value: "Quais 3 variáveis compõem o modelo FSRS?" },
//     });
//     expect(screen.getByText("Editado pós-IA")).toBeInTheDocument();
//
//     // Desmarca o segundo rascunho
//     const checkboxes = screen.getAllByRole("checkbox");
//     fireEvent.click(checkboxes[1]);
//
//     // Alterna para Preview AST (UI05) e confere renderização
//     fireEvent.click(
//       screen.getByRole("button", { name: /Curadoria Visual \(Preview AST\)/i }),
//     );
//     expect(
//       screen.getByText("Quais 3 variáveis compõem o modelo FSRS?"),
//     ).toBeInTheDocument();
//
//     // Salva apenas o 1 cartão aprovado
//     fireEvent.click(
//       screen.getByRole("button", { name: /Salvar 1 Cartão\(ões\) Aprovado\(s\)/i }),
//     );
//
//     await waitFor(() => {
//       expect(onClose).toHaveBeenCalledTimes(1);
//     });
//   });
// });
