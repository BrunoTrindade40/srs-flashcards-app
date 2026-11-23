import { describe, expect, it } from "vitest";
import {
  getLocalStudyDayEndMs,
  isCardEligibleForStudyDay,
  parseRolloverTime,
} from "../../src/domain/studyQueue";

describe("Domínio de Fila de Estudo (RN01 / RN06 / Base Canônica §1)", () => {
  it("deve fazer parsing seguro de dailyRolloverTime com fallback para 04:00", () => {
    expect(parseRolloverTime("03:30")).toEqual({ hour: 3, minute: 30 });
    expect(parseRolloverTime("00:00")).toEqual({ hour: 0, minute: 0 });
    expect(parseRolloverTime(null)).toEqual({ hour: 4, minute: 0 });
    expect(parseRolloverTime("invalido")).toEqual({ hour: 4, minute: 0 });
  });

  it("deve calcular o fim do dia lógico às 03:59:59.999 do dia seguinte quando o horário atual >= 04:00", () => {
    const afternoon = new Date(2026, 10, 23, 14, 30, 0, 0); // 23/11 14:30 local
    const endMs = getLocalStudyDayEndMs(afternoon);
    const expected = new Date(2026, 10, 24, 3, 59, 59, 999).getTime();

    expect(endMs).toBe(expected);
  });

  it("deve manter o rollover no mesmo dia civil quando o estudo ocorre na madrugada (00:00–03:59)", () => {
    const lateNight = new Date(2026, 10, 24, 2, 15, 0, 0); // 24/11 02:15 local
    const endMs = getLocalStudyDayEndMs(lateNight);
    const expected = new Date(2026, 10, 24, 3, 59, 59, 999).getTime();

    expect(endMs).toBe(expected);
  });

  it("deve respeitar dailyRolloverTime personalizado com minutos (ex.: 03:30)", () => {
    // 03:29 ainda pertence ao ciclo anterior (encerra às 03:29:59.999 do mesmo dia)
    const beforeCustom = new Date(2026, 10, 24, 3, 29, 0, 0);
    expect(getLocalStudyDayEndMs(beforeCustom, "03:30")).toBe(
      new Date(2026, 10, 24, 3, 29, 59, 999).getTime(),
    );

    // 03:30 inicia novo ciclo (encerra às 03:29:59.999 do dia seguinte)
    const atCustom = new Date(2026, 10, 24, 3, 30, 0, 0);
    expect(getLocalStudyDayEndMs(atCustom, "03:30")).toBe(
      new Date(2026, 10, 25, 3, 29, 59, 999).getTime(),
    );
  });

  it("deve aceitar cartão REVIEW vencido hoje mais tarde e bloquear cartões de dias futuros ou SUSPENDED", () => {
    const afternoon = new Date(2026, 10, 23, 14, 0, 0, 0);
    const studyDayEndMs = getLocalStudyDayEndMs(afternoon);

    // Cartão REVIEW vencido hoje às 22:00 (posterior a Date.now(), mas dentro do dia lógico RN06)
    const dueTonight = new Date(2026, 10, 23, 22, 0, 0, 0).toISOString();
    expect(
      isCardEligibleForStudyDay(
        { due: dueTonight, state: "REVIEW" },
        studyDayEndMs,
      ),
    ).toBe(true);

    // Cartão agendado para amanhã após o rollover (24/11 às 09:00) -> bloqueado
    const dueTomorrow = new Date(2026, 10, 24, 9, 0, 0, 0).toISOString();
    expect(
      isCardEligibleForStudyDay(
        { due: dueTomorrow, state: "REVIEW" },
        studyDayEndMs,
      ),
    ).toBe(false);

    // Cartão NEW sem data due -> elegível
    expect(
      isCardEligibleForStudyDay({ due: null, state: "NEW" }, studyDayEndMs),
    ).toBe(true);

    // Cartão SUSPENDED (Leech Protection RN07) -> sempre bloqueado
    expect(
      isCardEligibleForStudyDay(
        { due: dueTonight, state: "SUSPENDED" },
        studyDayEndMs,
      ),
    ).toBe(false);
  });
});
