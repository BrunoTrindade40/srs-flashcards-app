import React, { Suspense } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { MarkdownRenderer } from "../components/MarkdownRenderer";
import { PostSessionFeedback } from "../components/PostSessionFeedback";
import { StudyHeader } from "../components/StudyHeader";
import { StudyCard } from "../components/StudyCard";
import { StudyControls } from "../components/StudyControls";
import { useStudyEngine } from "../hooks/useStudyEngine";
import { useStudyKeyboard } from "../hooks/useStudyKeyboard";
import type { StudySessionCoreProps } from "./StudySession.types";

const StudySessionCore: React.FC<StudySessionCoreProps> = ({ deckId }) => {
  const navigate = useNavigate();

  const {
    currentCard,
    nextCard,
    totalCards,
    isFlipped,
    lastReviewTelemetry,
    handleShowAnswer,
    handleRating,
    handleExit,
  } = useStudyEngine(deckId);

  useStudyKeyboard({
    showAnswer: isFlipped,
    onShowAnswer: handleShowAnswer,
    onRate: handleRating,
    onExit: handleExit,
    disabled: currentCard === null,
  });

  const isSessionExhausted = currentCard === null || totalCards === 0;

  return (
    <div className="min-h-screen w-full flex flex-col bg-slate-950">
      <StudyHeader
        totalCards={isSessionExhausted ? 0 : totalCards}
        onExit={handleExit}
      />

      <main className="flex-1 flex flex-col items-center justify-center p-4 relative overflow-hidden">
        {isSessionExhausted ? (
          <div className="flex flex-col items-center text-center gap-5 animate-fadeIn">
            <span className="text-6xl drop-shadow-2xl mb-2">🎉</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">
              Você está em dia!
            </h2>
            <PostSessionFeedback
              progress={lastReviewTelemetry}
              mode="STANDARD"
            />
            <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
              <button
                onClick={() => navigate("/dashboard")}
                className="px-8 py-3 bg-amber-500 text-slate-950 font-bold rounded-xl hover:bg-amber-400 transition-all shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                Voltar ao Painel
              </button>
              <button
                type="button"
                onClick={() => navigate("/stats")}
                className="px-6 py-3 bg-slate-900 text-slate-200 border border-slate-700 font-bold rounded-xl hover:bg-slate-800 transition-all cursor-pointer"
              >
                Ver Estatísticas
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center w-full max-w-3xl mx-auto gap-6 z-10">
            <StudyCard
              frontContent={currentCard?.frontContent ?? ""}
              backContent={currentCard?.backContent ?? ""}
              sourceContext={currentCard?.sourceContext ?? null}
              isFlipped={isFlipped}
              onShowAnswer={handleShowAnswer}
            />

            {isFlipped && <StudyControls onRate={handleRating} />}
          </div>
        )}

        {isSessionExhausted === false && nextCard !== null && (
          <div
            aria-hidden="true"
            className="absolute opacity-0 pointer-events-none -z-50 select-none"
          >
            <MarkdownRenderer content={nextCard.frontContent} />
          </div>
        )}
      </main>
    </div>
  );
};

export const StudySession: React.FC = () => {
  const { deckId } = useParams<{ deckId: string }>();
  const resolvedDeckId = deckId ?? "";

  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center min-h-screen w-full bg-slate-950 gap-4">
          <div className="text-amber-500 text-4xl animate-pulse">🧠</div>
          <div className="text-slate-400 font-medium text-sm animate-pulse tracking-wider uppercase">
            Sincronizando Motor Estocástico...
          </div>
        </div>
      }
    >
      <StudySessionCore deckId={resolvedDeckId} />
    </Suspense>
  );
};
