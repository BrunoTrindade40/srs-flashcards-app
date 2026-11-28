import type { CardState } from "../gql/graphql";
import { ROLLOVER_TIME_REGEX } from "./validators";

// Horário padrão do rollover diário conforme RN06 (04:00 AM no fuso local do navegador).
const DEFAULT_ROLLOVER_TIME = "04:00";

export interface ParsedRolloverTime {
  hour: number;
  minute: number;
}

export interface StudyQueueCardTemporalSnapshot {
  due?: string | null;
  state?: CardState | null;
}

/**
 * Converte a string `HH:mm` (ex.: "04:00", "03:30") em horas e minutos numéricos,
 * espelhando exatamente o comportamento defensivo do `RolloverService` no Backend (RN06).
 */
export const parseRolloverTime = (
  dailyRolloverTime?: string | null,
): ParsedRolloverTime => {
  const safeRaw = (dailyRolloverTime ?? "").trim();
  const match = ROLLOVER_TIME_REGEX.exec(safeRaw);

  if (!match) {
    return { hour: 4, minute: 0 };
  }

  return {
    hour: Number.parseInt(match[1], 10),
    minute: Number.parseInt(match[2], 10),
  };
};

/**
 * Calcula o timestamp (em ms) do encerramento do "dia lógico de estudo" local (RN06).
 *
 * Explicação didática:
 * - O backend (SSOT) envia todos os cartões vencidos até o fim do ciclo diário
 *   (1 milissegundo antes do próximo `dailyRolloverTime` configurado pelo aluno).
 * - Convertemos a hora atual e o horário de virada em "minutos desde a meia-noite"
 *   para lidar com horários que incluam minutos (ex.: "03:30").
 * - Exemplos (com `dailyRolloverTime = "03:30"`):
 *   1) Agora é 14:00 do dia 23 -> o ciclo termina amanhã (dia 24) às 03:29:59.999.
 *   2) Agora é 03:29 do dia 24 -> ainda estamos no ciclo do dia 23 (termina hoje às 03:29:59.999).
 *   3) Agora é 03:30 do dia 24 -> novo ciclo iniciado (termina dia 25 às 03:29:59.999).
 */
export const getLocalStudyDayEndMs = (
  referenceDate: Date = new Date(),
  dailyRolloverTime: string | null = DEFAULT_ROLLOVER_TIME,
): number => {
  const { hour, minute } = parseRolloverTime(dailyRolloverTime);
  const end = new Date(referenceDate.getTime());

  const currentTotalMinutes = end.getHours() * 60 + end.getMinutes();
  const rolloverTotalMinutes = hour * 60 + minute;

  // Se o minuto atual já atingiu ou passou a hora de virada, o próximo rollover é no dia seguinte.
  if (currentTotalMinutes >= rolloverTotalMinutes) {
    end.setDate(end.getDate() + 1);
  }

  end.setHours(hour, minute, 0, 0);
  // Subtrai 1ms para obter exatamente o último milissegundo antes da virada (ex.: 03:29:59.999).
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
