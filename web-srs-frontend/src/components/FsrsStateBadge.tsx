import React from "react";
import type { CardState } from "../gql/graphql";
import { CARD_STATES, isValidCardState } from "../domain/fsrs";
import type { FsrsStateBadgeProps } from "./FsrsStateBadge.types";

/**
 * Tabela de espalhamento (Lookup Table) cobrindo todos os 5 estados do Enum CardState.
 * O uso de `Record<CardState, ...>` força verificação exaustiva em build time.
 */
const STATE_CONFIG: Record<
  CardState,
  { label: string; colorClass: string; tooltip: string }
> = {
  [CARD_STATES.NEW]: {
    label: "Novo",
    colorClass: "bg-blue-950 text-blue-400 border-blue-900",
    tooltip: "Cartão inédito aguardando a primeira sessão de estudo.",
  },
  [CARD_STATES.LEARNING]: {
    label: "Aprendendo",
    colorClass: "bg-amber-950 text-amber-400 border-amber-900",
    tooltip: "Cartão em fase inicial de consolidação (RN03).",
  },
  [CARD_STATES.REVIEW]: {
    label: "Revisão",
    colorClass: "bg-emerald-950 text-emerald-400 border-emerald-900",
    tooltip: "Cartão graduado em agendamento espaçado pelo FSRS-6.",
  },
  [CARD_STATES.RELEARNING]: {
    label: "Reaprendendo",
    colorClass: "bg-rose-950 text-rose-400 border-rose-900",
    tooltip: "Cartão em reaprendizagem após um lapso de memória.",
  },
  [CARD_STATES.SUSPENDED]: {
    label: "Suspenso (Leech)",
    colorClass:
      "bg-fuchsia-950/80 text-fuchsia-300 border-fuchsia-700/80 ring-1 ring-fuchsia-500/20",
    tooltip:
      "Pausado por excesso de falhas (RN07). Edite a frente ou o verso para reativar.",
  },
};

export const FsrsStateBadge: React.FC<FsrsStateBadgeProps> = ({ rawState }) => {
  // Padrão Bouncer (Base Canônica §35): protege contra nulos ou strings fora do contrato
  if (!isValidCardState(rawState)) {
    return (
      <div className="inline-flex items-center justify-center px-2 py-0.5 bg-slate-800 text-slate-400 border border-slate-700 rounded text-[10px] uppercase tracking-wider font-bold">
        Desconhecido
      </div>
    );
  }

  const { label, colorClass, tooltip } = STATE_CONFIG[rawState];

  // Layout estritamente em Flexbox (Base Canônica §3 / UI01)
  return (
    <div
      title={tooltip}
      className={`inline-flex items-center justify-center px-2 py-0.5 border rounded text-[10px] uppercase tracking-wider font-bold shadow-sm ${colorClass}`}
    >
      {label}
    </div>
  );
};
