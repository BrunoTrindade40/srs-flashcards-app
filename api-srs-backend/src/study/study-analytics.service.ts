import { Injectable } from '@nestjs/common';
import { CardState, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANALYTICS_LIMITS,
  ANONYMIZED_CONTENT_MARKERS,
  DEFAULT_ROLLOVER_TIME,
  DEFAULT_TIMEZONE,
  ENROLLMENT_STATUS,
} from '../common/constants/domain.constants';
import { RolloverService } from '../common/services/rollover.service';
import { FocusWindowBand } from './models/focus-window-band.enum';
import {
  DailyActivityPoint,
  DailyForecastPoint,
  DailyRetentionPoint,
  StudyAnalytics,
} from './models/study-analytics.model';
import {
  classifyFocusWindowBand,
  computeEffectiveMultiplier,
  evaluateFocusWindowFromLogs,
  FocusWindowLogSample,
} from './study-analytics.helpers';

export interface GetStudyAnalyticsOptions {
  days?: number;
  forecastDays?: number;
  referenceDate?: Date;
}

interface DailyLogAccumulator {
  reviewCount: number;
  passedCount: number;
  fatiguedCount: number;
}

const clampWindowDays = (
  rawValue: number | undefined,
  defaultValue: number,
  minValue: number,
  maxValue: number,
): number => {
  const candidate = rawValue ?? defaultValue;
  const normalized = Number.isFinite(candidate)
    ? Math.trunc(candidate)
    : defaultValue;
  return Math.max(minValue, Math.min(normalized, maxValue));
};

/**
 * Escopo canônico de cartões ativos e publicados para projeção futura (RF06),
 * mantendo consistência com `StudyService` (exclui `NEW`, `SUSPENDED`, rascunhos e baralhos arquivados).
 */
const buildActiveForecastCardWhere = (
  userId: string,
): Prisma.CardFSRSDataWhereInput => ({
  userId,
  state: {
    in: [CardState.LEARNING, CardState.REVIEW, CardState.RELEARNING],
  },
  flashcard: {
    frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
    isPublished: true,
    deck: {
      isArchived: false,
      enrollments: {
        some: { userId, status: ENROLLMENT_STATUS.ACTIVE },
      },
    },
  },
});

interface FocusWindowCacheEntry {
  bestBand: FocusWindowBand | null;
  expiresAtMs: number;
}

@Injectable()
export class StudyAnalyticsService {
  // Cache curto em memória (TTL de 5 min) para o hot path de `submitReview`.
  // Evita consultar todos os logs de 30 dias e converter fusos a cada avaliação 1..4 (RNF04),
  // invalidando naturalmente se o usuário alterar `timezone` ou `dailyRolloverTime` na chave.
  private readonly focusWindowCache = new Map<string, FocusWindowCacheEntry>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly rolloverService: RolloverService,
  ) {}

  /**
   * Permite invalidar o cache da Janela de Foco para um usuário específico (ou todos),
   * útil em testes automatizados e em futuras rotinas de reset de conta.
   */
  invalidateFocusWindowCache(userId?: string): void {
    if (!userId) {
      this.focusWindowCache.clear();
      return;
    }

    const prefix = `${userId}:`;
    for (const key of this.focusWindowCache.keys()) {
      if (key.startsWith(prefix)) {
        this.focusWindowCache.delete(key);
      }
    }
  }

  private buildFocusWindowCacheKey(
    userId: string,
    timezone: string,
    rollover: string,
  ): string {
    return `${userId}:${timezone}:${rollover}`;
  }

  private setFocusWindowCache(
    cacheKey: string,
    bestBand: FocusWindowBand | null,
    nowMs: number,
  ): void {
    if (
      !this.focusWindowCache.has(cacheKey) &&
      this.focusWindowCache.size >=
        ANALYTICS_LIMITS.FOCUS_WINDOW_CACHE_MAX_ENTRIES
    ) {
      const oldestEntry = this.focusWindowCache.keys().next();
      if (!oldestEntry.done) {
        this.focusWindowCache.delete(oldestEntry.value);
      }
    }

    this.focusWindowCache.set(cacheKey, {
      bestBand,
      expiresAtMs: nowMs + ANALYTICS_LIMITS.FOCUS_WINDOW_CACHE_TTL_MS,
    });
  }

  /**
   * RF06 + RN11 + RN12 + contrato de UI06:
   * Consolida retenção histórica, consistência (28d), carga futura de revisões,
   * Janela de Foco e progresso do ciclo lógico atual no backend (SSOT) sem migrations extras.
   */
  async getStudyAnalytics(
    userId: string,
    options?: GetStudyAnalyticsOptions,
  ): Promise<StudyAnalytics> {
    const safeDays = clampWindowDays(
      options?.days,
      ANALYTICS_LIMITS.RETENTION_DAYS_DEFAULT,
      ANALYTICS_LIMITS.RETENTION_DAYS_MIN,
      ANALYTICS_LIMITS.RETENTION_DAYS_MAX,
    );
    const safeForecastDays = clampWindowDays(
      options?.forecastDays,
      ANALYTICS_LIMITS.FORECAST_DAYS_DEFAULT,
      ANALYTICS_LIMITS.FORECAST_DAYS_MIN,
      ANALYTICS_LIMITS.FORECAST_DAYS_MAX,
    );
    const referenceDate = options?.referenceDate ?? new Date();

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        timezone: true,
        dailyRolloverTime: true,
        maxDailyReviews: true,
        currentStreak: true,
        longestStreak: true,
        totalXp: true,
      },
    });

    const timezone = user?.timezone ?? DEFAULT_TIMEZONE;
    const dailyRolloverTime = user?.dailyRolloverTime ?? DEFAULT_ROLLOVER_TIME;
    const maxDailyReviews = user?.maxDailyReviews ?? 100;
    const currentStreak = user?.currentStreak ?? 0;
    const longestStreak = user?.longestStreak ?? 0;
    const totalXp = user?.totalXp ?? 0;

    const { todayBounds } = this.rolloverService.getStudyCycleContext(
      timezone,
      dailyRolloverTime,
      referenceDate,
    );

    const retentionRange = this.rolloverService.getStudyDayRangeBounds(
      timezone,
      dailyRolloverTime,
      -(safeDays - 1),
      0,
      referenceDate,
    );
    const activityRange = this.rolloverService.getStudyDayRangeBounds(
      timezone,
      dailyRolloverTime,
      -(ANALYTICS_LIMITS.ACTIVITY_DAYS - 1),
      0,
      referenceDate,
    );
    const focusRange = this.rolloverService.getStudyDayRangeBounds(
      timezone,
      dailyRolloverTime,
      -(ANALYTICS_LIMITS.FOCUS_WINDOW_LOOKBACK_DAYS - 1),
      0,
      referenceDate,
    );
    const forecastRange = this.rolloverService.getStudyDayRangeBounds(
      timezone,
      dailyRolloverTime,
      0,
      safeForecastDays - 1,
      referenceDate,
    );

    const earliestLookbackStart = new Date(
      Math.min(
        retentionRange.start.getTime(),
        activityRange.start.getTime(),
        focusRange.start.getTime(),
      ),
    );

    const activeForecastWhere = buildActiveForecastCardWhere(userId);

    // Exatamente 3 consultas enxutas apoiadas nos índices compostos (`userId, createdAt` e `userId, due`).
    const [reviewLogs, overdueCount, forecastCards] = await Promise.all([
      this.prisma.reviewLog.findMany({
        where: {
          userId,
          createdAt: {
            gte: earliestLookbackStart,
            lte: todayBounds.end,
          },
        },
        select: {
          createdAt: true,
          rating: true,
          reviewDurationMs: true,
          isFatiguedReview: true,
        },
      }),
      this.prisma.cardFSRSData.count({
        where: {
          ...activeForecastWhere,
          due: { lt: todayBounds.start },
        },
      }),
      this.prisma.cardFSRSData.findMany({
        where: {
          ...activeForecastWhere,
          due: {
            gte: todayBounds.start,
            lte: forecastRange.end,
          },
        },
        select: {
          due: true,
        },
      }),
    ]);

    const dailyBuckets = new Map<string, DailyLogAccumulator>();
    const focusWindowLogs: FocusWindowLogSample[] = [];
    const todayDateKey = retentionRange.todayDateKey;
    const todayBandsStudied = new Set<FocusWindowBand>();

    let reviewedToday = 0;
    let fatiguedReviewsToday = 0;

    for (const log of reviewLogs) {
      const dateKey = this.rolloverService.getLogicalDateKey(
        log.createdAt,
        timezone,
        dailyRolloverTime,
      );
      const localHour = this.rolloverService.getLocalHour(
        log.createdAt,
        timezone,
      );
      const passed = log.rating >= ANALYTICS_LIMITS.RETENTION_PASS_MIN_RATING;

      const bucket = dailyBuckets.get(dateKey) ?? {
        reviewCount: 0,
        passedCount: 0,
        fatiguedCount: 0,
      };
      bucket.reviewCount += 1;
      if (passed) {
        bucket.passedCount += 1;
      }
      if (log.isFatiguedReview) {
        bucket.fatiguedCount += 1;
      }
      dailyBuckets.set(dateKey, bucket);

      if (log.createdAt.getTime() >= focusRange.start.getTime()) {
        focusWindowLogs.push({
          localHour,
          rating: log.rating,
          reviewDurationMs: log.reviewDurationMs,
        });
      }

      if (dateKey === todayDateKey) {
        reviewedToday += 1;
        if (log.isFatiguedReview) {
          fatiguedReviewsToday += 1;
        }
        todayBandsStudied.add(classifyFocusWindowBand(localHour));
      }
    }

    const currentBand = classifyFocusWindowBand(
      this.rolloverService.getLocalHour(referenceDate, timezone),
    );
    const focusWindow = evaluateFocusWindowFromLogs(
      focusWindowLogs,
      currentBand,
    );
    const cacheKey = this.buildFocusWindowCacheKey(
      userId,
      timezone,
      dailyRolloverTime,
    );
    this.setFocusWindowCache(
      cacheKey,
      focusWindow.bestBand,
      referenceDate.getTime(),
    );

    const studiedInFocusWindowToday =
      focusWindow.bestBand !== null &&
      todayBandsStudied.has(focusWindow.bestBand);

    const isOverDailyGoal = reviewedToday > maxDailyReviews;
    const goalCompletionPercent =
      maxDailyReviews > 0
        ? Math.round((reviewedToday / maxDailyReviews) * 100)
        : 0;
    const isCrammingAlertActive = isOverDailyGoal || fatiguedReviewsToday > 0;

    // Alinha o cálculo exibido em `/stats` à mesma regra em tempo real de `StudyService.submitReview`:
    // o bônus `+0.25x` reflete se a janela ativa no momento coincide com a melhor faixa (`isCurrentlyInFocusWindow`).
    const multiplier = computeEffectiveMultiplier({
      streak: currentStreak,
      isInFocusWindow: focusWindow.isCurrentlyInFocusWindow,
      isCramming: isCrammingAlertActive,
    });

    // Consistência diária (28 dias): `metDailyGoal` reflete hábito diário ativo (`>= 1` revisão no ciclo,
    // alinhado a `StudyService.resolveStreak` e FOGG, 2009), evitando punir dias com poucos cartões devidos.
    let activeDaysLast28 = 0;
    const dailyActivity: DailyActivityPoint[] = activityRange.dateKeys.map(
      (date) => {
        const bucket = dailyBuckets.get(date);
        const reviewCount = bucket?.reviewCount ?? 0;
        const fatiguedCount = bucket?.fatiguedCount ?? 0;
        const metDailyGoal = reviewCount > 0;
        if (metDailyGoal) {
          activeDaysLast28 += 1;
        }
        return {
          date,
          reviewCount,
          fatiguedCount,
          metDailyGoal,
        };
      },
    );

    let totalReviewsInWindow = 0;
    let passedReviewsInWindow = 0;
    const dailyRetention: DailyRetentionPoint[] = retentionRange.dateKeys.map(
      (date) => {
        const bucket = dailyBuckets.get(date);
        const reviewCount = bucket?.reviewCount ?? 0;
        const passedCount = bucket?.passedCount ?? 0;
        totalReviewsInWindow += reviewCount;
        passedReviewsInWindow += passedCount;
        const retentionRatePercent =
          reviewCount > 0 ? Math.round((passedCount / reviewCount) * 100) : 0;

        return {
          date,
          reviewCount,
          passedCount,
          retentionRatePercent,
        };
      },
    );

    const overallRetentionRatePercent =
      totalReviewsInWindow > 0
        ? Math.round((passedReviewsInWindow / totalReviewsInWindow) * 100)
        : 0;

    const forecastBuckets = new Map<string, number>();
    for (const card of forecastCards) {
      const dueKey = this.rolloverService.getLogicalDateKey(
        card.due,
        timezone,
        dailyRolloverTime,
      );
      forecastBuckets.set(dueKey, (forecastBuckets.get(dueKey) ?? 0) + 1);
    }

    let totalNextDays = 0;
    const forecastDaysList: DailyForecastPoint[] = forecastRange.dateKeys.map(
      (date) => {
        const dueCount = forecastBuckets.get(date) ?? 0;
        totalNextDays += dueCount;
        return {
          date,
          dueCount,
        };
      },
    );

    return {
      todayProgress: {
        reviewedToday,
        maxDailyReviews,
        goalCompletionPercent,
        isOverDailyGoal,
        fatiguedReviewsToday,
        studiedInFocusWindowToday,
      },
      consistency: {
        currentStreak,
        longestStreak,
        totalXp,
        baseMultiplier: multiplier.baseMultiplier,
        focusWindowBonus: multiplier.focusWindowBonus,
        totalMultiplier: multiplier.totalMultiplier,
        isCrammingAlertActive,
        activeDaysLast28,
        dailyActivity,
      },
      retention: {
        windowDays: safeDays,
        totalReviews: totalReviewsInWindow,
        passedReviews: passedReviewsInWindow,
        overallRetentionRatePercent,
        dailyRetention,
      },
      forecast: {
        windowDays: safeForecastDays,
        overdueCount,
        totalNextDays,
        days: forecastDaysList,
      },
      focusWindow,
    };
  }

  /**
   * RN12 (uso interno do `StudyService.submitReview`):
   * Determina apenas a melhor faixa horária histórica do estudante para aplicar o bônus
   * `+0.25x` em tempo real sem executar as consultas extras do painel completo.
   */
  async resolveBestFocusBand(
    userId: string,
    userTimezone: string | null = DEFAULT_TIMEZONE,
    dailyRolloverTime: string | null = DEFAULT_ROLLOVER_TIME,
    referenceDate: Date = new Date(),
  ): Promise<FocusWindowBand | null> {
    const timezone = userTimezone?.trim() || DEFAULT_TIMEZONE;
    const rollover = dailyRolloverTime?.trim() || DEFAULT_ROLLOVER_TIME;
    const nowMs = referenceDate.getTime();
    const cacheKey = this.buildFocusWindowCacheKey(userId, timezone, rollover);
    const cached = this.focusWindowCache.get(cacheKey);

    // Só reutiliza o cache se ainda estiver dentro do TTL em relação a `referenceDate`
    if (cached && cached.expiresAtMs > nowMs) {
      return cached.bestBand;
    }

    const focusRange = this.rolloverService.getStudyDayRangeBounds(
      timezone,
      rollover,
      -(ANALYTICS_LIMITS.FOCUS_WINDOW_LOOKBACK_DAYS - 1),
      0,
      referenceDate,
    );

    const logs = await this.prisma.reviewLog.findMany({
      where: {
        userId,
        createdAt: {
          gte: focusRange.start,
          lte: focusRange.end,
        },
      },
      select: {
        createdAt: true,
        rating: true,
        reviewDurationMs: true,
      },
    });

    const samples: FocusWindowLogSample[] = logs.map((log) => ({
      localHour: this.rolloverService.getLocalHour(log.createdAt, timezone),
      rating: log.rating,
      reviewDurationMs: log.reviewDurationMs,
    }));

    const currentBand = classifyFocusWindowBand(
      this.rolloverService.getLocalHour(referenceDate, timezone),
    );

    const bestBand = evaluateFocusWindowFromLogs(samples, currentBand).bestBand;
    this.setFocusWindowCache(cacheKey, bestBand, nowMs);

    return bestBand;
  }
}
