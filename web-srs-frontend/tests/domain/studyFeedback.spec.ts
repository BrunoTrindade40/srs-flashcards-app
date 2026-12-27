import { describe, expect, it } from "vitest";
import {
  formatLatencySeconds,
  formatShortDatePtBr,
  getCrammingAlertContent,
  getFocusWindowBandMeta,
  getPostSessionFeedback,
} from "../../src/domain/studyFeedback";

describe("Domínio: studyFeedback (UI06 / RN11 / RN12)", () => {
  it("deve formatar datas YYYY-MM-DD em DD/MM sem shift de fuso e converter latência para pt-BR", () => {
    expect(formatShortDatePtBr("2026-12-01")).toBe("01/12");
    expect(formatShortDatePtBr("2026-12-27")).toBe("27/12");
    expect(formatShortDatePtBr("formato-livre")).toBe("formato-livre");

    expect(formatLatencySeconds(0)).toBe("—");
    expect(formatLatencySeconds(-100)).toBe("—");
    expect(formatLatencySeconds(3250)).toBe("3,3 s");
    expect(formatLatencySeconds(2800)).toBe("2,8 s");
  });

  it("deve mapear metadados circadianos das 4 faixas da Janela de Foco (RN12)", () => {
    expect(getFocusWindowBandMeta("MORNING").label).toBe("Manhã");
    expect(getFocusWindowBandMeta("AFTERNOON").label).toBe("Tarde");
    expect(getFocusWindowBandMeta("EVENING").label).toBe("Noite");
    expect(getFocusWindowBandMeta("LATE_NIGHT").label).toBe("Madrugada");
  });

  it("deve adaptar o Microcopy Afetivo Dinâmico (UI06) para todas as faixas da meta diária", () => {
    const idle = getPostSessionFeedback(null, "STANDARD");
    expect(idle.tier).toBe("IDLE");
    expect(idle.tone).toBe("slate");

    const under50Chaos = getPostSessionFeedback(
      {
        reviewedToday: 20,
        maxDailyReviews: 100,
        appliedMultiplier: 1.5,
        isFatiguedReview: false,
      },
      "CHAOS",
    );
    expect(under50Chaos.tier).toBe("UNDER_50");
    expect(under50Chaos.goalPercent).toBe(20);
    expect(under50Chaos.message).toMatch(/Modo Caos/i);
    expect(under50Chaos.multiplierNote).toContain("1.5x");

    const between50And80 = getPostSessionFeedback(
      {
        reviewedToday: 65,
        maxDailyReviews: 100,
        appliedMultiplier: 1.75,
        isFatiguedReview: false,
      },
      "STANDARD",
    );
    expect(between50And80.tier).toBe("BETWEEN_50_80");
    expect(between50And80.tone).toBe("sky");

    const between80And100 = getPostSessionFeedback(
      {
        reviewedToday: 95,
        maxDailyReviews: 100,
        appliedMultiplier: 1.75,
        isFatiguedReview: false,
      },
      "STANDARD",
    );
    expect(between80And100.tier).toBe("BETWEEN_80_100");
    expect(between80And100.tone).toBe("amber");

    const over100 = getPostSessionFeedback(
      {
        reviewedToday: 105,
        maxDailyReviews: 100,
        appliedMultiplier: 1.0,
        isFatiguedReview: true,
      },
      "STANDARD",
    );
    expect(over100.tier).toBe("OVER_100");
    expect(over100.tone).toBe("rose");
    expect(over100.headline).toMatch(/hipocampo/i);
    expect(over100.multiplierNote).toContain("1.0x");
  });

  it("deve gerar alerta anti-cramming RN11 apenas quando isCrammingAlertActive for verdadeiro", () => {
    expect(
      getCrammingAlertContent({
        reviewedToday: 40,
        maxDailyReviews: 100,
        isCrammingAlertActive: false,
        baseMultiplier: 1.5,
      }),
    ).toBeNull();

    const active = getCrammingAlertContent({
      reviewedToday: 108,
      maxDailyReviews: 100,
      isCrammingAlertActive: true,
      baseMultiplier: 1.75,
    });
    expect(active).not.toBeNull();
    expect(active?.badgeLabel).toContain("RN11");
    expect(active?.description).toContain("superou 100%");
    expect(active?.detailLine).toContain("108 de 100");
    expect(active?.detailLine).toContain("1.75x para 1.0x");

    // Cenário pós-ajuste de meta: houve revisão sob fadiga antes do usuário elevar maxDailyReviews
    const adjustedGoal = getCrammingAlertContent({
      reviewedToday: 11,
      maxDailyReviews: 100,
      isCrammingAlertActive: true,
      baseMultiplier: 1.75,
    });
    expect(adjustedGoal).not.toBeNull();
    expect(adjustedGoal?.badgeLabel).toContain("RN11");
    expect(adjustedGoal?.description).not.toContain("superou 100%");
    expect(adjustedGoal?.description).toContain("zona de fadiga cognitiva");
    expect(adjustedGoal?.detailLine).toContain("11 de 100");
  });
});
