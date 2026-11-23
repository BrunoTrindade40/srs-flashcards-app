import { Injectable } from '@nestjs/common';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import {
  DEFAULT_ROLLOVER_TIME,
  DEFAULT_TIMEZONE,
  ROLLOVER_TIME_REGEX,
} from '../constants/domain.constants';

dayjs.extend(utc);
dayjs.extend(timezone);

export interface ParsedRolloverTime {
  hour: number;
  minute: number;
}

/**
 * Converte a string `HH:mm` (ex.: "04:00", "03:30") em horas e minutos numéricos.
 *
 * Explicação didática:
 * - Nunca confiamos cegamente em dados vindos do banco ou de payloads antigos.
 * - Validamos com a mesma Regex do DTO (`ROLLOVER_TIME_REGEX`).
 * - Se o valor for nulo, vazio ou estiver fora do padrão (ex.: "25:99"),
 *   aplicamos o fallback seguro da RN06 (04:00 AM) para jamais quebrar a fila de estudos.
 */
export const parseRolloverTime = (
  dailyRolloverTime?: string | null,
): ParsedRolloverTime => {
  const safeRaw = (dailyRolloverTime ?? '').trim();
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
 * Converte uma data UTC para o fuso horário do usuário com degradação segura.
 *
 * Explicação didática:
 * - Se o usuário tiver uma string de timezone IANA inválida gravada no perfil,
 *   o `dayjs().tz(...)` lançaria uma exceção (`RangeError`) e derrubaria a sessão.
 * - O bloco `try/catch` captura essa anomalia e recua para `America/Sao_Paulo`.
 */
const toSafeLocalTime = (
  referenceDate: Date,
  userTimezone?: string | null,
): dayjs.Dayjs => {
  const candidateTz = userTimezone?.trim() || DEFAULT_TIMEZONE;

  try {
    return dayjs(referenceDate).tz(candidateTz);
  } catch {
    return dayjs(referenceDate).tz(DEFAULT_TIMEZONE);
  }
};

@Injectable()
export class RolloverService {
  /**
   * RN06: Calcula a data "lógica" de estudo baseada no fuso horário e no horário de virada do usuário.
   *
   * Explicação didática:
   * - Convertemos a hora atual e o horário de virada para "minutos desde a meia-noite"
   *   (ex.: 03:29 = 209 min; 03:30 = 210 min).
   * - Se ainda não chegamos ao minuto exato da virada (`currentTotalMinutes < rolloverTotalMinutes`),
   *   o sistema considera que o estudante ainda está no "dia de estudo anterior",
   *   evitando que cartões recém-estudados de madrugada reapareçam antes do sono consolidá-los.
   */
  public getLogicalStudyDate(
    userTimezone: string | null = DEFAULT_TIMEZONE,
    dailyRolloverTime: string | null = DEFAULT_ROLLOVER_TIME,
    referenceDate: Date = new Date(),
  ): dayjs.Dayjs {
    const localTime = toSafeLocalTime(referenceDate, userTimezone);
    const { hour, minute } = parseRolloverTime(dailyRolloverTime);

    const currentTotalMinutes = localTime.hour() * 60 + localTime.minute();
    const rolloverTotalMinutes = hour * 60 + minute;

    if (currentTotalMinutes < rolloverTotalMinutes) {
      return localTime.subtract(1, 'day');
    }

    return localTime;
  }

  /**
   * Fornece os limites exatos (`start` e `end` em Date UTC) do ciclo de estudo atual
   * para uso nas consultas indexadas do Prisma (`ReviewLog.createdAt` e `CardFSRSData.due`).
   *
   * Exemplo didático (fuso America/Sao_Paulo, dailyRolloverTime = "03:30"):
   * - Estudando em 23/11 às 14:00 -> start = 23/11 03:30:00.000 | end = 24/11 03:29:59.999
   * - Estudando em 24/11 às 03:29 -> ainda pertence ao ciclo de 23/11 (mesmo start/end acima)
   * - Estudando em 24/11 às 03:30 -> inicia novo ciclo: start = 24/11 03:30:00.000 | end = 25/11 03:29:59.999
   */
  public getStudyDayBounds(
    userTimezone: string | null = DEFAULT_TIMEZONE,
    dailyRolloverTime: string | null = DEFAULT_ROLLOVER_TIME,
    referenceDate: Date = new Date(),
  ): { start: Date; end: Date } {
    const { hour, minute } = parseRolloverTime(dailyRolloverTime);
    const logicalDate = this.getLogicalStudyDate(
      userTimezone,
      dailyRolloverTime,
      referenceDate,
    );

    const startOfStudyDay = logicalDate
      .hour(hour)
      .minute(minute)
      .second(0)
      .millisecond(0);
    const endOfStudyDay = startOfStudyDay
      .add(1, 'day')
      .subtract(1, 'millisecond');

    return {
      start: startOfStudyDay.toDate(),
      end: endOfStudyDay.toDate(),
    };
  }
}
