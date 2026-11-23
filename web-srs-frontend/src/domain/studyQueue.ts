import type { CardState } from "../gql/graphql";

// Hora padrão do rollover diário conforme RN06 (04:00 AM no fuso local do navegador).
const DEFAULT_ROLLOVER_HOUR = 4;

export interface StudyQueueCardTemporalSnapshot {
  due?: string | null;
  state?: CardState | null;
}

/**
 * Calcula o timestamp (em ms) do encerramento do "dia lógico de estudo" local (RN06).
 *
 * Explicação didática:
 * - O backend (SSOT) envia todos os cartões vencidos até o fim do ciclo diário (03:59:59.999 do próximo rollover).
 * - Se compararmos `card.due <= Date.now()`, cartões agendados para hoje mais tarde (ex.: às 22h quando agora são 14h)
 *   seriam escondidos erroneamente pelo frontend.
 * - Usando o limite do rollover local como filtro defensivo secundário (Base Canônica §1):
 *   1) Se agora é 14:00 do dia 23, o ciclo termina amanhã (dia 24) às 03:59:59.999.
 *   2) Se agora é 02:30 do dia 24 (madrugada antes das 04:00), ainda estamos no ciclo do dia 23,
 *      que termina hoje (dia 24) às 03:59:59.999.
 */
export const getLocalStudyDayEndMs = (
  referenceDate: Date = new Date(),
  rolloverHour: number = DEFAULT_ROLLOVER_HOUR,
): number => {
  const end = new Date(referenceDate.getTime());

  // Se o horário atual já passou (ou é igual) à hora de virada (ex.: >= 04:00),
  // o próximo rollover acontece no dia seguinte; caso contrário, acontece ainda hoje às 04:00.
  if (end.getHours() >= rolloverHour) {
    end.setDate(end.getDate() + 1);
  }

  end.setHours(rolloverHour, 0, 0, 0);
  // Subtrai 1ms para obter exatamente 03:59:59.999, espelhando o RolloverService do backend.
  return end.getTime() - 1;
};

/**
 * Filtro defensivo secundário no frontend (Base Canônica §1 + RN06 + RN07):
 * - Bloqueia cartões `SUSPENDED` (Leech Protection) que possam estar em cache antigo.
 * - Aceita cartões `NEW` (ainda sem `due` gravado no banco).
 * - Aceita cartões cujo `due` cai dentro do ciclo de estudo atual (`<= studyDayEndMs`),
 *   bloqueando datas de dias futuros ou `2099-12-31`.
 */
export const isCardEligibleForStudyDay = (
  card: StudyQueueCardTemporalSnapshot,
  studyDayEndMs: number,
): boolean => {
  if (card.state === "SUSPENDED") {
    return false;
  }

  if (!card.due) {
    return true;
  }

  const dueMs = new Date(card.due).getTime();
  if (Number.isNaN(dueMs)) {
    return true;
  }

  return dueMs <= studyDayEndMs;
};
