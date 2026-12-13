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

export interface StudyDayBounds {
  start: Date;
  end: Date;
}

export interface StudyCycleContext {
  todayBounds: StudyDayBounds;
  yesterdayBounds: StudyDayBounds;
  logicalWeekday: number;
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
 * - O bloco `try/catch` captura essa anomalia e recua para `America/Sao_Paulo`,
 *   devolvendo também o nome do fuso efetivo para cálculos subsequentes seguros.
 */
const resolveSafeLocalContext = (
  referenceDate: Date,
  userTimezone?: string | null,
): { localTime: dayjs.Dayjs; safeTimezone: string } => {
  const candidateTz = userTimezone?.trim() || DEFAULT_TIMEZONE;

  try {
    return {
      localTime: dayjs(referenceDate).tz(candidateTz),
      safeTimezone: candidateTz,
    };
  } catch {
    return {
      localTime: dayjs(referenceDate).tz(DEFAULT_TIMEZONE),
      safeTimezone: DEFAULT_TIMEZONE,
    };
  }
};

/**
 * Desloca uma data de calendário (`YYYY-MM-DD`) mantendo a âncora ao meio-dia (12:00)
 * no fuso do usuário para garantir imunidade a mudanças de Horário de Verão (DST).
 */
const shiftCalendarDateString = (
  baseDateYmd: string,
  deltaDays: number,
  safeTimezone: string,
): string => {
  const noon = dayjs.tz(`${baseDateYmd} 12:00:00`, safeTimezone);
  const shifted =
    deltaDays >= 0
      ? noon.add(deltaDays, 'day')
      : noon.subtract(Math.abs(deltaDays), 'day');
  return shifted.format('YYYY-MM-DD');
};

/**
 * Constrói o instante exato de início de um dia de estudo (`YYYY-MM-DD HH:mm:00.000`)
 * já resolvendo o deslocamento UTC vigente naquela data específica (pré ou pós-DST).
 */
const buildZonedRolloverStart = (
  dateYmd: string,
  hour: number,
  minute: number,
  safeTimezone: string,
): dayjs.Dayjs => {
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return dayjs.tz(`${dateYmd} ${hh}:${mm}:00`, safeTimezone);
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
    const { localTime, safeTimezone } = resolveSafeLocalContext(
      referenceDate,
      userTimezone,
    );
    const { hour, minute } = parseRolloverTime(dailyRolloverTime);

    const currentTotalMinutes = localTime.hour() * 60 + localTime.minute();
    const rolloverTotalMinutes = hour * 60 + minute;

    if (currentTotalMinutes < rolloverTotalMinutes) {
      const prevYmd = shiftCalendarDateString(
        localTime.format('YYYY-MM-DD'),
        -1,
        safeTimezone,
      );
      return dayjs.tz(
        `${prevYmd} ${localTime.format('HH:mm:ss')}`,
        safeTimezone,
      );
    }

    return localTime;
  }

  /**
   * Fornece o contexto completo do ciclo lógico de estudo (`todayBounds`, `yesterdayBounds` e
   * `logicalWeekday`) de forma imune a Horário de Verão (DST).
   *
   * Explicação didática:
   * - Em vez de subtrair `86.400.000 ms` (que desloca 1 hora em dias de transição de DST),
   *   calculamos os três dias de calendário (`ontem`, `hoje`, `amanhã`) no fuso do estudante
   *   e derivamos cada fronteira exata pelo horário de rollover configurado (`RN06`).
   * - `logicalWeekday` (0 = Domingo .. 6 = Sábado) reflete o dia lógico, de modo que estudar
   *   às 02:00 da madrugada de segunda-feira (antes do rollover `04:00`) ainda é Domingo lógico (`RN10`).
   */
  public getStudyCycleContext(
    userTimezone: string | null = DEFAULT_TIMEZONE,
    dailyRolloverTime: string | null = DEFAULT_ROLLOVER_TIME,
    referenceDate: Date = new Date(),
  ): StudyCycleContext {
    const { localTime, safeTimezone } = resolveSafeLocalContext(
      referenceDate,
      userTimezone,
    );
    const { hour, minute } = parseRolloverTime(dailyRolloverTime);

    const currentTotalMinutes = localTime.hour() * 60 + localTime.minute();
    const rolloverTotalMinutes = hour * 60 + minute;
    const baseYmd = localTime.format('YYYY-MM-DD');

    const logicalYmd =
      currentTotalMinutes < rolloverTotalMinutes
        ? shiftCalendarDateString(baseYmd, -1, safeTimezone)
        : baseYmd;

    const yesterdayYmd = shiftCalendarDateString(logicalYmd, -1, safeTimezone);
    const tomorrowYmd = shiftCalendarDateString(logicalYmd, 1, safeTimezone);

    const todayStart = buildZonedRolloverStart(
      logicalYmd,
      hour,
      minute,
      safeTimezone,
    ).toDate();
    const tomorrowStart = buildZonedRolloverStart(
      tomorrowYmd,
      hour,
      minute,
      safeTimezone,
    ).toDate();
    const yesterdayStart = buildZonedRolloverStart(
      yesterdayYmd,
      hour,
      minute,
      safeTimezone,
    ).toDate();

    const logicalWeekday = dayjs
      .tz(`${logicalYmd} 12:00:00`, safeTimezone)
      .day();

    return {
      todayBounds: {
        start: todayStart,
        end: new Date(tomorrowStart.getTime() - 1),
      },
      yesterdayBounds: {
        start: yesterdayStart,
        end: new Date(todayStart.getTime() - 1),
      },
      logicalWeekday,
    };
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
  ): StudyDayBounds {
    return this.getStudyCycleContext(
      userTimezone,
      dailyRolloverTime,
      referenceDate,
    ).todayBounds;
  }
}
