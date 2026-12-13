import { describe, expect, it } from "vitest";
import {
  getStudyPolicyBannerContent,
  type DailyStudyPolicySnapshot,
} from "../../src/domain/studyPolicy";

const basePolicy: DailyStudyPolicySnapshot = {
  __typename: "DailyStudyPolicy",
  baseNewCardLimit: 20,
  effectiveNewCardLimit: 20,
  newCardsSuspended: false,
  isConsolidationDay: false,
  fatiguedYesterday: false,
  yesterdayReviewCount: 0,
  yesterdayFatiguedCount: 0,
  yesterdayErrorRatePercent: 0,
  suspensionReason: "NONE",
  chaosDueCount: 0,
};

describe("domain/studyPolicy — Mensagens educativas de modulação (RN09 / RN10)", () => {
  it("deve retornar null quando não houver política ou suspensão ativa", () => {
    expect(getStudyPolicyBannerContent(null)).toBeNull();
    expect(getStudyPolicyBannerContent(undefined)).toBeNull();
    expect(getStudyPolicyBannerContent(basePolicy)).toBeNull();
  });

  it("deve gerar banner de Dia de Consolidação (RN10) no Domingo sem fadiga", () => {
    const content = getStudyPolicyBannerContent({
      ...basePolicy,
      effectiveNewCardLimit: 0,
      newCardsSuspended: true,
      isConsolidationDay: true,
      suspensionReason: "CONSOLIDATION_DAY",
    });

    expect(content).not.toBeNull();
    expect(content?.tone).toBe("indigo");
    expect(content?.badgeLabel).toBe("RN10 · Consolidação");
    expect(content?.title).toContain("Dia de Consolidação");
    expect(content?.detailLine).toContain("0 de 20");
  });

  it("deve gerar banner de fadiga (RN09) detalhando logs sob fadiga e taxa de erro", () => {
    const byFlag = getStudyPolicyBannerContent({
      ...basePolicy,
      effectiveNewCardLimit: 0,
      newCardsSuspended: true,
      fatiguedYesterday: true,
      yesterdayReviewCount: 12,
      yesterdayFatiguedCount: 2,
      yesterdayErrorRatePercent: 17,
      suspensionReason: "FATIGUE",
    });

    expect(byFlag?.tone).toBe("amber");
    expect(byFlag?.badgeLabel).toBe("RN09 · Fadiga");
    expect(byFlag?.description).toContain("2 revisões marcadas sob fadiga");

    const byErrorRate = getStudyPolicyBannerContent({
      ...basePolicy,
      effectiveNewCardLimit: 0,
      newCardsSuspended: true,
      fatiguedYesterday: true,
      yesterdayReviewCount: 10,
      yesterdayFatiguedCount: 0,
      yesterdayErrorRatePercent: 50,
      suspensionReason: "FATIGUE",
    });

    expect(byErrorRate?.description).toContain("50% em 10 revisões");
  });

  it("deve combinar RN09 + RN10 em banner violeta quando suspensionReason=BOTH", () => {
    const combined = getStudyPolicyBannerContent({
      ...basePolicy,
      effectiveNewCardLimit: 0,
      newCardsSuspended: true,
      isConsolidationDay: true,
      fatiguedYesterday: true,
      yesterdayReviewCount: 15,
      yesterdayFatiguedCount: 3,
      yesterdayErrorRatePercent: 47,
      suspensionReason: "BOTH",
    });

    expect(combined?.tone).toBe("violet");
    expect(combined?.badgeLabel).toBe("RN09 + RN10");
    expect(combined?.description).toContain("Domingo");
    expect(combined?.description).toContain("3 revisões sob fadiga");
    expect(combined?.description).toContain("47%");
  });
});
