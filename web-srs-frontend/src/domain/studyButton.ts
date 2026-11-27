export type StudyButtonVariant = "ready" | "up-to-date" | "empty";

export interface StudyButtonPresentation {
  label: string;
  disabled: boolean;
  variant: StudyButtonVariant;
}

/**
 * Padroniza rótulo, estilo e disponibilidade do botão de estudo entre Dashboard
 * e Detalhes do Baralho, consumindo estritamente `dueCardsCount` do Backend (SSOT — §1):
 * - Baralho vazio (`totalCardsCount <= 0`) -> desativado: "Sem cartões"
 * - Baralho em dia (`dueCardsCount <= 0`) -> desativado: "Você está em dia"
 * - Baralho com fila pendente (`dueCardsCount > 0`) -> ativo: "Iniciar Estudo (N)"
 */
export const getStudyButtonState = (
  totalCardsCount: number,
  dueCardsCount: number,
): StudyButtonPresentation => {
  if (totalCardsCount <= 0) {
    return {
      label: "Sem cartões",
      disabled: true,
      variant: "empty",
    };
  }

  if (dueCardsCount <= 0) {
    return {
      label: "Você está em dia",
      disabled: true,
      variant: "up-to-date",
    };
  }

  return {
    label: `Iniciar Estudo (${dueCardsCount})`,
    disabled: false,
    variant: "ready",
  };
};

export const STUDY_BUTTON_VARIANT_CLASSES: Record<StudyButtonVariant, string> = {
  ready:
    "bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shadow-md",
  "up-to-date":
    "bg-emerald-950/40 text-emerald-400 border border-emerald-800/50 cursor-not-allowed",
  empty:
    "bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed",
};
