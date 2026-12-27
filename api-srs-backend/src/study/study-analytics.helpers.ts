import {
  ANALYTICS_LIMITS,
  CONSISTENCY_MULTIPLIER,
} from '../common/constants/domain.constants';
import {
  FOCUS_WINDOW_BAND_ORDER,
  FocusWindowBand,
} from './models/focus-window-band.enum';
import {
  FocusWindowBandStat,
  FocusWindowStats,
} from './models/study-analytics.model';

export interface FocusWindowLogSample {
  localHour: number;
  rating: number;
  reviewDurationMs: number | null;
}

export interface EffectiveMultiplierBreakdown {
  baseMultiplier: number;
  focusWindowBonus: number;
  totalMultiplier: number;
}

/**
 * RN12: Classifica uma hora local (0..23) em uma das quatro faixas circadianas de estudo.
 * - Manhã: 06:00–11:59
 * - Tarde: 12:00–17:59
 * - Noite: 18:00–22:59
 * - Madrugada: 23:00–05:59
 */
export const classifyFocusWindowBand = (localHour: number): FocusWindowBand => {
  const normalizedHour = ((Math.trunc(localHour) % 24) + 24) % 24;

  if (normalizedHour >= 6 && normalizedHour <= 11) {
    return FocusWindowBand.MORNING;
  }
  if (normalizedHour >= 12 && normalizedHour <= 17) {
    return FocusWindowBand.AFTERNOON;
  }
  if (normalizedHour >= 18 && normalizedHour <= 22) {
    return FocusWindowBand.EVENING;
  }
  return FocusWindowBand.LATE_NIGHT;
};

/**
 * RN11: Calcula o multiplicador-base proporcional à consistência diária (`streak`),
 * recompensando a formação contínua de hábito sem pontos arbitrários de cramming.
 */
export const computeConsistencyBaseMultiplier = (streak: number): number => {
  if (streak >= 30) return CONSISTENCY_MULTIPLIER.TIER_30_DAYS;
  if (streak >= 14) return CONSISTENCY_MULTIPLIER.TIER_14_DAYS;
  if (streak >= 7) return CONSISTENCY_MULTIPLIER.TIER_7_DAYS;
  if (streak >= 3) return CONSISTENCY_MULTIPLIER.TIER_3_DAYS;
  return CONSISTENCY_MULTIPLIER.BASE;
};

/**
 * RN11 + RN12 (Opção 3A): Combina consistência, bônus de Janela de Foco e freio suave anti-cramming.
 *
 * Explicação didática:
 * - Quando o estudante mantém sua rotina dentro da meta diária (`!isCramming`), soma `+0.25x` se estudou
 *   em sua melhor faixa horária.
 * - Ao ultrapassar 100% da meta diária (`isCramming === true`), o sistema suspende os bônus de XP
 *   (`totalMultiplier = 1.0`) para desestimular cramming de véspera sem bloquear revisões nem aplicar
 *   a penalidade punitiva da Fase 3 (`RN13`).
 */
export const computeEffectiveMultiplier = (params: {
  streak: number;
  isInFocusWindow: boolean;
  isCramming: boolean;
}): EffectiveMultiplierBreakdown => {
  const baseMultiplier = computeConsistencyBaseMultiplier(params.streak);

  if (params.isCramming) {
    return {
      baseMultiplier,
      focusWindowBonus: 0,
      totalMultiplier: CONSISTENCY_MULTIPLIER.CRAMMING_FALLBACK,
    };
  }

  const focusWindowBonus = params.isInFocusWindow
    ? CONSISTENCY_MULTIPLIER.FOCUS_WINDOW_BONUS
    : 0;

  return {
    baseMultiplier,
    focusWindowBonus,
    totalMultiplier: Number((baseMultiplier + focusWindowBonus).toFixed(2)),
  };
};

interface MutableBandAccumulator {
  reviewCount: number;
  passedCount: number;
  latencySum: number;
  latencyCount: number;
}

interface RankedBandCandidate {
  stat: FocusWindowBandStat;
  exactRetentionRate: number;
  rawAvgLatencyMs: number;
}

/**
 * RN12: Elege a faixa horária mais eficiente do estudante a partir do histórico de revisões.
 *
 * Critérios determinísticos (protegidos contra amostras pequenas):
 * 1) Exige piso global mínimo (`>= 15` revisões) e piso mínimo na faixa (`>= 5` revisões);
 * 2) Compara maior taxa de retenção positiva (`rating >= 2`);
 * 3) Em empate de retenção, vence a menor latência média (`reviewDurationMs`);
 * 4) Persistindo empate, vence o maior volume de revisões e depois a ordem canônica das faixas.
 */
export const evaluateFocusWindowFromLogs = (
  logs: ReadonlyArray<FocusWindowLogSample>,
  currentBand: FocusWindowBand,
): FocusWindowStats => {
  const accumulators = new Map<FocusWindowBand, MutableBandAccumulator>();

  for (const band of FOCUS_WINDOW_BAND_ORDER) {
    accumulators.set(band, {
      reviewCount: 0,
      passedCount: 0,
      latencySum: 0,
      latencyCount: 0,
    });
  }

  for (const log of logs) {
    const band = classifyFocusWindowBand(log.localHour);
    const acc = accumulators.get(band);
    if (!acc) continue;

    acc.reviewCount += 1;
    if (log.rating >= ANALYTICS_LIMITS.RETENTION_PASS_MIN_RATING) {
      acc.passedCount += 1;
    }

    if (
      log.reviewDurationMs !== null &&
      Number.isFinite(log.reviewDurationMs) &&
      log.reviewDurationMs >= 0
    ) {
      acc.latencySum += log.reviewDurationMs;
      acc.latencyCount += 1;
    }
  }

  const hasEnoughData =
    logs.length >= ANALYTICS_LIMITS.FOCUS_WINDOW_MIN_TOTAL_REVIEWS;

  const candidates: RankedBandCandidate[] = FOCUS_WINDOW_BAND_ORDER.map(
    (band) => {
      const acc = accumulators.get(band) ?? {
        reviewCount: 0,
        passedCount: 0,
        latencySum: 0,
        latencyCount: 0,
      };
      const exactRetentionRate =
        acc.reviewCount > 0 ? acc.passedCount / acc.reviewCount : 0;
      const retentionRatePercent =
        acc.reviewCount > 0 ? Math.round(exactRetentionRate * 100) : 0;
      const rawAvgLatencyMs =
        acc.latencyCount > 0
          ? acc.latencySum / acc.latencyCount
          : Number.POSITIVE_INFINITY;
      const avgLatencyMs =
        acc.latencyCount > 0 ? Math.round(rawAvgLatencyMs) : 0;
      const isEligible =
        acc.reviewCount >= ANALYTICS_LIMITS.FOCUS_WINDOW_MIN_BAND_REVIEWS;

      return {
        stat: {
          band,
          reviewCount: acc.reviewCount,
          passedCount: acc.passedCount,
          retentionRatePercent,
          avgLatencyMs,
          isEligible,
          isBest: false,
        },
        exactRetentionRate,
        rawAvgLatencyMs,
      };
    },
  );

  let bestCandidate: RankedBandCandidate | null = null;

  if (hasEnoughData) {
    for (const candidate of candidates) {
      if (!candidate.stat.isEligible) continue;

      if (!bestCandidate) {
        bestCandidate = candidate;
        continue;
      }

      const retentionDiff =
        candidate.exactRetentionRate - bestCandidate.exactRetentionRate;

      if (Math.abs(retentionDiff) > 1e-9) {
        if (retentionDiff > 0) {
          bestCandidate = candidate;
        }
        continue;
      }

      const latencyDiff =
        candidate.rawAvgLatencyMs - bestCandidate.rawAvgLatencyMs;

      if (Math.abs(latencyDiff) > 1e-9) {
        if (latencyDiff < 0) {
          bestCandidate = candidate;
        }
        continue;
      }

      if (candidate.stat.reviewCount > bestCandidate.stat.reviewCount) {
        bestCandidate = candidate;
      }
    }
  }

  const bestBand = bestCandidate?.stat.band ?? null;
  const bands: FocusWindowBandStat[] = candidates.map((candidate) => ({
    ...candidate.stat,
    isBest: bestBand !== null && candidate.stat.band === bestBand,
  }));

  return {
    hasEnoughData,
    minReviewsRequired: ANALYTICS_LIMITS.FOCUS_WINDOW_MIN_TOTAL_REVIEWS,
    bestBand,
    currentBand,
    isCurrentlyInFocusWindow: bestBand !== null && bestBand === currentBand,
    bands,
  };
};
