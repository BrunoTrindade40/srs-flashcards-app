// [STAND BY - FASE 3 / RF13]: Módulo de geração de flashcards com IA em espera (fora do escopo da Fase 1 / MVP).
// Para reativar na Fase 3, descomente este arquivo, AiModule no backend, as mutations GraphQL e os gatilhos em DeckHeader/DeckDetails.

// import type { Reference } from "@apollo/client/core";
// import { useMutation } from "@apollo/client/react";
// import { useCallback, useMemo, useState } from "react";
// import type { EditableAiDraft } from "../components/GeneratedDraftCard.types";
// import {
//   AI_GENERATION_LIMITS,
//   validateAiGenerationInput,
//   validateCuratedDrafts,
// } from "../domain/validators";
// import { GENERATE_FLASHCARDS_WITH_AI } from "../lib/graphql/ai";
// import { CREATE_FLASHCARDS_BATCH } from "../lib/graphql/flashcard";
// import { useToast } from "./useToast";
//
// export type GenerateModalStep = "input" | "curation";
//
// interface UseGenerateFlashcardsModalProps {
//   deckId: string;
//   onClose: () => void;
// }
//
// export function useGenerateFlashcardsModal({
//   deckId,
//   onClose,
// }: UseGenerateFlashcardsModalProps) {
//   const { showToast } = useToast();
//
//   const [step, setStep] = useState<GenerateModalStep>("input");
//   const [sourceText, setSourceText] = useState("");
//   const [cardCount, setCardCount] = useState<number>(
//     AI_GENERATION_LIMITS.DEFAULT_CARDS,
//   );
//   const [sourceContext, setSourceContext] = useState("");
//   const [generatedModel, setGeneratedModel] = useState<string | null>(null);
//   const [drafts, setDrafts] = useState<EditableAiDraft[]>([]);
//   const [isPreviewMode, setIsPreviewMode] = useState(false);
//
//   const [generateWithAi, { loading: generating }] = useMutation(
//     GENERATE_FLASHCARDS_WITH_AI,
//   );
//
//   const [createBatch, { loading: saving }] = useMutation(
//     CREATE_FLASHCARDS_BATCH,
//     {
//       update(cache, { data: mutationData }) {
//         const createdCards = mutationData?.createFlashcardsBatch;
//         if (!createdCards || createdCards.length === 0) return;
//
//         const deckCacheId = cache.identify({ __typename: "Deck", id: deckId });
//         if (!deckCacheId) return;
//
//         cache.modify({
//           id: deckCacheId,
//           fields: {
//             flashcards(
//               existingRefs: readonly Reference[] = [],
//               { toReference, readField },
//             ) {
//               const existingIds = new Set(
//                 existingRefs.map((ref) => readField("id", ref)),
//               );
//               const newRefs: Reference[] = [];
//
//               for (const card of createdCards) {
//                 if (existingIds.has(card.id)) continue;
//                 const ref = toReference(card);
//                 if (ref) {
//                   newRefs.push(ref);
//                 }
//               }
//
//               return [...newRefs, ...existingRefs];
//             },
//           },
//         });
//       },
//     },
//   );
//
//   const isBusy = generating || saving;
//
//   const selectedCount = useMemo(
//     () => drafts.filter((draft) => draft.selected).length,
//     [drafts],
//   );
//
//   const handleClose = useCallback(() => {
//     if (isBusy) return;
//     onClose();
//   }, [isBusy, onClose]);
//
//   const handleGenerate = useCallback(
//     async (e?: React.SyntheticEvent<HTMLFormElement>) => {
//       if (e) e.preventDefault();
//
//       const validationError = validateAiGenerationInput(
//         sourceText,
//         cardCount,
//         sourceContext,
//       );
//       if (validationError) {
//         showToast(validationError, "error");
//         return;
//       }
//
//       try {
//         const result = await generateWithAi({
//           variables: {
//             data: {
//               deckId,
//               sourceText: sourceText.trim(),
//               cardCount,
//               sourceContext: sourceContext.trim()
//                 ? sourceContext.trim()
//                 : undefined,
//             },
//           },
//         });
//
//         const payload = result.data?.generateFlashcardsWithAi;
//         const incomingDrafts = payload?.drafts ?? [];
//
//         if (!payload || incomingDrafts.length === 0) {
//           showToast(
//             "A IA não retornou rascunhos válidos. Tente detalhar melhor o conteúdo.",
//             "error",
//           );
//           return;
//         }
//
//         const editableDrafts: EditableAiDraft[] = incomingDrafts.map(
//           (draft, idx) => ({
//             localId: `ai-draft-${idx}-${draft.frontContent.slice(0, 16)}`,
//             frontContent: draft.frontContent,
//             backContent: draft.backContent,
//             sourceContext: draft.sourceContext ?? sourceContext.trim(),
//             originalFrontContent: draft.frontContent,
//             originalBackContent: draft.backContent,
//             selected: true,
//           }),
//         );
//
//         setGeneratedModel(payload.model);
//         setDrafts(editableDrafts);
//         setIsPreviewMode(false);
//         setStep("curation");
//         showToast(
//           `${editableDrafts.length} rascunho(s) gerado(s) com ${payload.model}. Revise antes de salvar!`,
//           "success",
//         );
//       } catch (err: unknown) {
//         if (err instanceof Error) {
//           showToast(`Erro ao gerar flashcards com IA: ${err.message}`, "error");
//         }
//       }
//     },
//     [deckId, sourceText, cardCount, sourceContext, generateWithAi, showToast],
//   );
//
//   const handleToggleSelect = useCallback((localId: string) => {
//     setDrafts((prev) =>
//       prev.map((draft) =>
//         draft.localId === localId
//           ? { ...draft, selected: !draft.selected }
//           : draft,
//       ),
//     );
//   }, []);
//
//   const handleUpdateField = useCallback(
//     (
//       localId: string,
//       field: "frontContent" | "backContent" | "sourceContext",
//       value: string,
//     ) => {
//       setDrafts((prev) =>
//         prev.map((draft) =>
//           draft.localId === localId ? { ...draft, [field]: value } : draft,
//         ),
//       );
//     },
//     [],
//   );
//
//   const handleSelectAll = useCallback(() => {
//     setDrafts((prev) => prev.map((draft) => ({ ...draft, selected: true })));
//   }, []);
//
//   const handleClearSelection = useCallback(() => {
//     setDrafts((prev) => prev.map((draft) => ({ ...draft, selected: false })));
//   }, []);
//
//   const handleBackToInput = useCallback(() => {
//     if (saving) return;
//     setStep("input");
//   }, [saving]);
//
//   const handleSaveCurated = useCallback(async () => {
//     const selectedDrafts = drafts.filter((draft) => draft.selected);
//
//     const validationError = validateCuratedDrafts(selectedDrafts);
//     if (validationError) {
//       showToast(validationError, "error");
//       return;
//     }
//
//     try {
//       const result = await createBatch({
//         variables: {
//           data: {
//             deckId,
//             cards: selectedDrafts.map((draft) => {
//               const trimmedFront = draft.frontContent.trim();
//               const trimmedBack = draft.backContent.trim();
//               const trimmedContext = draft.sourceContext.trim();
//               const wasEdited =
//                 trimmedFront !== draft.originalFrontContent.trim() ||
//                 trimmedBack !== draft.originalBackContent.trim();
//
//               return {
//                 frontContent: trimmedFront,
//                 backContent: trimmedBack,
//                 sourceContext: trimmedContext ? trimmedContext : null,
//                 aiModelSource: generatedModel,
//                 isEditedAfterAi: wasEdited,
//               };
//             }),
//           },
//         },
//       });
//
//       const savedCount =
//         result.data?.createFlashcardsBatch?.length ?? selectedDrafts.length;
//       showToast(
//         `${savedCount} flashcard(s) adicionado(s) ao baralho com sucesso!`,
//         "success",
//       );
//       onClose();
//     } catch (err: unknown) {
//       if (err instanceof Error) {
//         showToast(`Erro ao salvar flashcards curados: ${err.message}`, "error");
//       }
//     }
//   }, [createBatch, deckId, drafts, generatedModel, onClose, showToast]);
//
//   return {
//     step,
//     sourceText,
//     setSourceText,
//     cardCount,
//     setCardCount,
//     sourceContext,
//     setSourceContext,
//     generatedModel,
//     drafts,
//     selectedCount,
//     isPreviewMode,
//     setIsPreviewMode,
//     generating,
//     saving,
//     isBusy,
//     handleClose,
//     handleGenerate,
//     handleToggleSelect,
//     handleUpdateField,
//     handleSelectAll,
//     handleClearSelection,
//     handleBackToInput,
//     handleSaveCurated,
//   };
// }

export {};
