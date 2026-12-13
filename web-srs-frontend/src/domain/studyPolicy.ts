import type { GetDailyStudyPolicyQuery } from "../gql/graphql";

export type DailyStudyPolicySnapshot =
  GetDailyStudyPolicyQuery["dailyStudyPolicy"];

export type StudyPolicyBannerTone = "amber" | "indigo" | "violet";

export interface StudyPolicyBannerContent {
  title: string;
  badgeLabel: string;
  description: string;
  detailLine: string;
  tone: StudyPolicyBannerTone;
}

const buildFatigueEvidenceText = (policy: DailyStudyPolicySnapshot): string => {
  const hasFatiguedLogs = policy.yesterdayFatiguedCount >= 1;
  const hasHighErrorRate =
    policy.yesterdayReviewCount >= 10 && policy.yesterdayErrorRatePercent >= 40;

  if (hasFatiguedLogs && hasHighErrorRate) {
    const revLabel =
      policy.yesterdayFatiguedCount === 1 ? "revisão" : "revisões";
    return `Ontem você registrou ${policy.yesterdayFatiguedCount} ${revLabel} sob fadiga e taxa de erro de ${policy.yesterdayErrorRatePercent}% em ${policy.yesterdayReviewCount} revisões.`;
  }

  if (hasFatiguedLogs) {
    const revLabel =
      policy.yesterdayFatiguedCount === 1
        ? "revisão marcada"
        : "revisões marcadas";
    return `Ontem você ultrapassou a meta diária com ${policy.yesterdayFatiguedCount} ${revLabel} sob fadiga (RN08).`;
  }

  if (hasHighErrorRate) {
    return `Ontem a taxa de erro atingiu ${policy.yesterdayErrorRatePercent}% em ${policy.yesterdayReviewCount} revisões.`;
  }

  return "O motor detectou sinais de sobrecarga cognitiva no ciclo lógico anterior.";
};

/**
 * Converte a política diária SSOT vinda do backend (`RN09` + `RN10`) em copy educativo
 * transparente para o estudante, evitando que a pausa de novos cartões gere dúvida no Dashboard.
 */
export const getStudyPolicyBannerContent = (
  policy: DailyStudyPolicySnapshot | null | undefined,
): StudyPolicyBannerContent | null => {
  if (
    !policy ||
    !policy.newCardsSuspended ||
    policy.suspensionReason === "NONE"
  ) {
    return null;
  }

  const detailLine = `Cota de novos hoje: 0 de ${policy.baseNewCardLimit} · Revisões pendentes permanecem liberadas.`;

  switch (policy.suspensionReason) {
    case "BOTH": {
      const evidence = buildFatigueEvidenceText(policy);
      const loweredEvidence = `${evidence.charAt(0).toLowerCase()}${evidence.slice(1)}`;
      return {
        title: "Dia de Consolidação e Proteção contra Sobrecarga",
        badgeLabel: "RN09 + RN10",
        description: `Hoje é Domingo (dia sistêmico de consolidação) e ${loweredEvidence} Novos cartões foram pausados para focar 100% no saneamento de revisões e proteger a calibragem FSRS-6.`,
        detailLine,
        tone: "violet",
      };
    }

    case "CONSOLIDATION_DAY":
      return {
        title: "Dia de Consolidação (Domingo)",
        badgeLabel: "RN10 · Consolidação",
        description:
          "Aos domingos, a introdução de cartões novos é pausada automaticamente para sanear revisões atrasadas e estabilizar sua curva de carga.",
        detailLine,
        tone: "indigo",
      };

    case "FATIGUE":
      return {
        title: "Proteção contra Sobrecarga Ativa",
        badgeLabel: "RN09 · Fadiga",
        description: `${buildFatigueEvidenceText(policy)} Cartões novos foram pausados hoje para preservar a qualidade do Active Recall e os pesos do FSRS-6.`,
        detailLine,
        tone: "amber",
      };
  }
};
