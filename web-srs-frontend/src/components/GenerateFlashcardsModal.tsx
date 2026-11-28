// [STAND BY - FASE 3 / RF13]: Módulo de geração de flashcards com IA em espera (fora do escopo da Fase 1 / MVP).
// Para reativar na Fase 3, descomente este arquivo, AiModule no backend, as mutations GraphQL e os gatilhos em DeckHeader/DeckDetails.

// import React from "react";
// import { AI_GENERATION_LIMITS } from "../domain/validators";
// import { useFocusTrap } from "../hooks/useFocusTrap";
// import { useGenerateFlashcardsModal } from "../hooks/useGenerateFlashcardsModal";
// import type { GenerateFlashcardsModalProps } from "./GenerateFlashcardsModal.types";
// import { GeneratedDraftCard } from "./GeneratedDraftCard";
//
// export const GenerateFlashcardsModal: React.FC<GenerateFlashcardsModalProps> = ({
//   deckId,
//   deckTitle,
//   onClose,
// }) => {
//   const {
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
//   } = useGenerateFlashcardsModal({ deckId, onClose });
//
//   const modalRef = useFocusTrap(!isBusy, handleClose);
//
//   const trimmedLength = sourceText.trim().length;
//   const canGenerate =
//     !generating && trimmedLength >= AI_GENERATION_LIMITS.SOURCE_TEXT_MIN;
//
//   return (
//     <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fadeIn">
//       <div
//         ref={modalRef}
//         role="dialog"
//         aria-modal="true"
//         aria-label="Gerar Flashcards com IA"
//         className="flex flex-col w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden max-h-[92vh]"
//       >
//         {/* Cabeçalho */}
//         <div className="flex justify-between items-center px-6 py-4 border-b border-slate-800 bg-slate-900/60 shrink-0">
//           <div className="flex flex-col gap-0.5">
//             <div className="flex items-center gap-2.5 flex-wrap">
//               <span className="text-xl">✨</span>
//               <h2 className="text-lg font-bold text-slate-100">
//                 {step === "input"
//                   ? "Gerar Flashcards Atômicos com IA"
//                   : "Curadoria Visual dos Cartões (UI05)"}
//               </h2>
//               {generatedModel !== null && step === "curation" && (
//                 <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
//                   {generatedModel}
//                 </span>
//               )}
//             </div>
//             <p className="text-xs text-slate-400">
//               Baralho alvo: <span className="text-slate-200 font-semibold">{deckTitle}</span>
//             </p>
//           </div>
//           <button
//             type="button"
//             onClick={handleClose}
//             disabled={isBusy}
//             className="text-slate-400 hover:text-slate-200 transition-colors p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer disabled:opacity-40"
//             title="Fechar (ESC)"
//           >
//             ✕
//           </button>
//         </div>
//
//         {/* Etapa 1: Entrada de Material de Estudo */}
//         {step === "input" ? (
//           <form
//             onSubmit={handleGenerate}
//             className="flex flex-col flex-1 overflow-y-auto p-6 gap-5"
//           >
//             <div className="flex flex-col gap-2 bg-indigo-950/20 border border-indigo-500/20 rounded-xl p-4">
//               <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
//                 Princípio Pedagógico (RF13 / Active Recall)
//               </span>
//               <p className="text-xs text-slate-300 leading-relaxed">
//                 Cole um trecho de aula, resumo, documentação ou tópico de estudo.
//                 A Gemini API decomporá o conteúdo em cartões atômicos com suporte
//                 a Markdown e LaTeX. Nada é salvo automaticamente: você revisa,
//                 edita e aprova cada cartão antes de incluí-lo no FSRS.
//               </p>
//             </div>
//
//             <div className="flex flex-col gap-2 flex-1">
//               <div className="flex justify-between items-center gap-2">
//                 <label
//                   htmlFor="ai-source-text"
//                   className="text-xs font-bold text-amber-500 uppercase tracking-wider"
//                 >
//                   Material de Estudo *
//                 </label>
//                 <span className="text-[11px] text-slate-500 font-mono">
//                   {trimmedLength} / {AI_GENERATION_LIMITS.SOURCE_TEXT_MAX} chars
//                   (mín. {AI_GENERATION_LIMITS.SOURCE_TEXT_MIN})
//                 </span>
//               </div>
//               <textarea
//                 id="ai-source-text"
//                 value={sourceText}
//                 onChange={(e) => setSourceText(e.target.value)}
//                 disabled={generating}
//                 placeholder="Cole aqui suas anotações, parágrafos de livros, definições ou fórmulas para transformar em flashcards atômicos..."
//                 className="flex-1 min-h-48 p-4 bg-slate-950 border border-slate-800 rounded-xl text-slate-100 text-sm focus:outline-none focus:border-indigo-500/60 transition-all resize-y font-sans leading-relaxed"
//                 required
//               />
//             </div>
//
//             <div className="flex flex-col md:flex-row gap-4 w-full">
//               <div className="flex flex-col gap-2 md:w-52 shrink-0">
//                 <label
//                   htmlFor="ai-card-count"
//                   className="text-xs font-bold text-slate-300 uppercase tracking-wider"
//                 >
//                   Quantidade de Cartões
//                 </label>
//                 <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5">
//                   <input
//                     id="ai-card-count"
//                     type="range"
//                     min={AI_GENERATION_LIMITS.MIN_CARDS}
//                     max={AI_GENERATION_LIMITS.MAX_CARDS}
//                     value={cardCount}
//                     disabled={generating}
//                     onChange={(e) => setCardCount(Number(e.target.value))}
//                     className="flex-1 accent-indigo-400 cursor-pointer"
//                   />
//                   <span className="text-sm font-bold text-indigo-300 font-mono w-6 text-right">
//                     {cardCount}
//                   </span>
//                 </div>
//               </div>
//
//               <div className="flex flex-col flex-1 gap-2">
//                 <label
//                   htmlFor="ai-source-context"
//                   className="text-xs font-bold text-slate-300 uppercase tracking-wider"
//                 >
//                   Contexto de Origem (Opcional)
//                 </label>
//                 <input
//                   id="ai-source-context"
//                   type="text"
//                   value={sourceContext}
//                   disabled={generating}
//                   onChange={(e) => setSourceContext(e.target.value)}
//                   placeholder="Ex: Aula 04 - Banco de Dados Relacional, Cap. 2..."
//                   className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-indigo-500/60 transition-all"
//                 />
//               </div>
//             </div>
//
//             <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 border-t border-slate-800">
//               <span className="text-[11px] text-slate-500">
//                 Privacidade: seus rascunhos são processados sem retenção remota
//                 (<code className="text-slate-400">store: false</code>).
//               </span>
//               <div className="flex gap-3 w-full sm:w-auto justify-end">
//                 <button
//                   type="button"
//                   onClick={handleClose}
//                   disabled={generating}
//                   className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl border border-slate-700 transition-all cursor-pointer disabled:opacity-50"
//                 >
//                   Cancelar
//                 </button>
//                 <button
//                   type="submit"
//                   disabled={!canGenerate}
//                   className="px-6 py-2.5 bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-md shadow-indigo-500/20 cursor-pointer"
//                 >
//                   {generating
//                     ? "Gerando rascunhos com Gemini..."
//                     : "✨ Gerar Rascunhos"}
//                 </button>
//               </div>
//             </div>
//           </form>
//         ) : (
//           /* Etapa 2: Curadoria Visual (UI05) e Edição (UC16) */
//           <div className="flex flex-col flex-1 overflow-hidden">
//             {/* Barra de Ferramentas da Curadoria */}
//             <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/40 px-6 py-3 shrink-0">
//               <div className="flex items-center gap-2">
//                 <button
//                   type="button"
//                   onClick={() => setIsPreviewMode(false)}
//                   className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
//                     !isPreviewMode
//                       ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
//                       : "text-slate-400 hover:text-slate-200"
//                   }`}
//                 >
//                   ✏️ Edição
//                 </button>
//                 <button
//                   type="button"
//                   onClick={() => setIsPreviewMode(true)}
//                   className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
//                     isPreviewMode
//                       ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
//                       : "text-slate-400 hover:text-slate-200"
//                   }`}
//                 >
//                   👁️ Curadoria Visual (Preview AST)
//                 </button>
//               </div>
//
//               <div className="flex items-center gap-2">
//                 <span className="text-xs text-slate-400 mr-1">
//                   Selecionados:{" "}
//                   <strong className="text-slate-100">
//                     {selectedCount}/{drafts.length}
//                   </strong>
//                 </span>
//                 <button
//                   type="button"
//                   onClick={handleSelectAll}
//                   className="px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 cursor-pointer transition-colors"
//                 >
//                   Selecionar Todos
//                 </button>
//                 <button
//                   type="button"
//                   onClick={handleClearSelection}
//                   className="px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-400 rounded border border-slate-700 cursor-pointer transition-colors"
//                 >
//                   Limpar
//                 </button>
//               </div>
//             </div>
//
//             {/* Lista Rolável de Rascunhos */}
//             <div className="flex flex-col flex-1 overflow-y-auto p-6 gap-4">
//               {drafts.map((draft, index) => (
//                 <GeneratedDraftCard
//                   key={draft.localId}
//                   index={index}
//                   draft={draft}
//                   isPreviewMode={isPreviewMode}
//                   onToggleSelect={handleToggleSelect}
//                   onUpdateField={handleUpdateField}
//                 />
//               ))}
//             </div>
//
//             {/* Rodapé da Curadoria */}
//             <div className="flex flex-col sm:flex-row justify-between items-center gap-3 px-6 py-4 border-t border-slate-800 bg-slate-900/80 shrink-0">
//               <button
//                 type="button"
//                 onClick={handleBackToInput}
//                 disabled={saving}
//                 className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
//               >
//                 ← Voltar e Ajustar Texto
//               </button>
//
//               <div className="flex gap-3 w-full sm:w-auto justify-end">
//                 <button
//                   type="button"
//                   onClick={handleClose}
//                   disabled={saving}
//                   className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl border border-slate-700 transition-all cursor-pointer disabled:opacity-50"
//                 >
//                   Cancelar
//                 </button>
//                 <button
//                   type="button"
//                   onClick={handleSaveCurated}
//                   disabled={saving || selectedCount === 0}
//                   className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-md shadow-amber-500/15 cursor-pointer"
//                 >
//                   {saving
//                     ? "Salvando no baralho..."
//                     : `Salvar ${selectedCount} Cartão(ões) Aprovado(s)`}
//                 </button>
//               </div>
//             </div>
//           </div>
//         )}
//       </div>
//     </div>
//   );
// };

export {};
