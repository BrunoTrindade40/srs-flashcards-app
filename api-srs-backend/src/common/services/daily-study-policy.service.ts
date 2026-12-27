import { Injectable } from '@nestjs/common';
import { CardState, Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  ANONYMIZED_CONTENT_MARKERS,
  CONSOLIDATION_WEEKDAYS,
  DEFAULT_ROLLOVER_TIME,
  DEFAULT_TIMEZONE,
  ENROLLMENT_STATUS,
  FATIGUE_MODULATION,
} from '../constants/domain.constants';
import {
  DailyStudyPolicy,
  NewCardsSuspensionReason,
} from '../../study/models/daily-study-policy.model';
import { RolloverService, StudyDayBounds } from './rollover.service';

export interface EvaluateDailyPolicyOptions {
  includeChaosCount?: boolean;
  referenceDate?: Date;
}

export interface DailyStudyEvaluation extends DailyStudyPolicy {
  maxDailyReviews: number;
  timezone: string;
  dailyRolloverTime: string;
  todayBounds: StudyDayBounds;
  yesterdayBounds: StudyDayBounds;
  logicalWeekday: number;
}

/**
 * Seleciona os estados de `CardFSRSData` elegíveis na fila prioritária de revisões (Caminho 1).
 *
 * Explicação didática (decisão arquitetural RN09 / RN10):
 * - Em dias normais (`newCardsSuspended = false`), preservamos `[NEW, LEARNING, REVIEW, RELEARNING]`
 *   para que cartões resetados via `RN02` ou reativados após Leech (`RN07`) entrem imediatamente.
 * - Quando há suspensão ativa (`newCardsSuspended = true`), excluímos `CardState.NEW` junto com
 *   os cartões inéditos (`effectiveNewCardLimit = 0`), garantindo coerência rigorosa entre a
 *   mensagem de pausa exibida ao estudante e os cartões realmente apresentados.
 */
export const getEligibleDueStates = (
  newCardsSuspended: boolean,
): CardState[] =>
  newCardsSuspended
    ? [CardState.LEARNING, CardState.REVIEW, CardState.RELEARNING]
    : [
        CardState.NEW,
        CardState.LEARNING,
        CardState.REVIEW,
        CardState.RELEARNING,
      ];

/**
 * Filtro canônico compartilhado entre `chaosStudyQueue` (`StudyService`) e `chaosDueCount`
 * (`DailyStudyPolicyService`), evitando qualquer divergência entre o badge no Header e a sessão real.
 */
export const buildChaosQueueWhere = (
  userId: string,
  rolloverThreshold: Date,
): Prisma.CardFSRSDataWhereInput => ({
  userId,
  due: { lte: rolloverThreshold },
  state: { notIn: [CardState.NEW, CardState.SUSPENDED] },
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

@Injectable()
export class DailyStudyPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rolloverService: RolloverService,
  ) {}

  /**
   * SSOT de modulação diária de carga cognitiva (`RN09` + `RN10` + contagem `RF09`).
   *
   * Explicação didática:
   * - Centralizamos essa avaliação para que `StudyService.dueFlashcards` e
   *   `DeckService.computeDueCountsByDeck` tomem exatamente a mesma decisão sobre
   *   `effectiveNewCardLimit` e `eligibleDueStates` — impedindo que o Dashboard mostre
   *   `Iniciar Estudo (N)` diferente da quantidade real de cartões na sessão.
   * - A inspeção do dia lógico anterior (`RN09`) usa uma única agregação `groupBy` por
   *   `['rating', 'isFatiguedReview']` sobre o índice `@@index([userId, createdAt])`,
   *   retornando no máximo 8 linhas agregadas do PostgreSQL (`RNF04`).
   */
  async evaluateForUser(
    userId: string,
    options?: EvaluateDailyPolicyOptions,
  ): Promise<DailyStudyEvaluation> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        dailyNewCardLimit: true,
        maxDailyReviews: true,
        timezone: true,
        dailyRolloverTime: true,
      },
    });

    const baseNewCardLimit = user?.dailyNewCardLimit ?? 20;
    const maxDailyReviews = user?.maxDailyReviews ?? 100;
    const timezone = user?.timezone ?? DEFAULT_TIMEZONE;
    const dailyRolloverTime = user?.dailyRolloverTime ?? DEFAULT_ROLLOVER_TIME;

    const cycleContext = this.rolloverService.getStudyCycleContext(
      timezone,
      dailyRolloverTime,
      options?.referenceDate,
    );

    const [yesterdayAggregates, chaosDueCount] = await Promise.all([
      this.prisma.reviewLog.groupBy({
        by: ['rating', 'isFatiguedReview'],
        where: {
          userId,
          createdAt: {
            gte: cycleContext.yesterdayBounds.start,
            lt: cycleContext.todayBounds.start,
          },
        },
        _count: {
          _all: true,
        },
      }),
      options?.includeChaosCount === true
        ? this.prisma.cardFSRSData.count({
            where: buildChaosQueueWhere(userId, cycleContext.todayBounds.end),
          })
        : Promise.resolve(0),
    ]);

    let yesterdayReviewCount = 0;
    let yesterdayFatiguedCount = 0;
    let yesterdayErrorCount = 0;

    for (const row of yesterdayAggregates) {
      const count = row._count._all;
      yesterdayReviewCount += count;
      if (row.isFatiguedReview) {
        yesterdayFatiguedCount += count;
      }
      if (row.rating === FATIGUE_MODULATION.ERROR_RATING) {
        yesterdayErrorCount += count;
      }
    }

    const yesterdayErrorRate =
      yesterdayReviewCount > 0 ? yesterdayErrorCount / yesterdayReviewCount : 0;
    const yesterdayErrorRatePercent = Math.round(yesterdayErrorRate * 100);

    // RN09: Ativa por >= 1 revisão já marcada com fadiga (`RN08`) OU taxa de erro >= 40%
    // com amostra mínima de 10 revisões no dia lógico anterior (evita falsos positivos com 1-2 erros).
    const hasHighErrorRate =
      yesterdayReviewCount >= FATIGUE_MODULATION.MIN_REVIEWS_FOR_ERROR_RATE &&
      yesterdayErrorRate >= FATIGUE_MODULATION.ERROR_RATE_THRESHOLD;
    const fatiguedYesterday = yesterdayFatiguedCount >= 1 || hasHighErrorRate;

    // RN10: Dia de Consolidação fixado sistemicamente no calendário lógico (Domingo = 0).
    const isConsolidationDay = CONSOLIDATION_WEEKDAYS.some(
      (weekday) => weekday === cycleContext.logicalWeekday,
    );

    const newCardsSuspended = isConsolidationDay || fatiguedYesterday;
    const effectiveNewCardLimit = newCardsSuspended ? 0 : baseNewCardLimit;

    let suspensionReason: NewCardsSuspensionReason =
      NewCardsSuspensionReason.NONE;
    if (isConsolidationDay && fatiguedYesterday) {
      suspensionReason = NewCardsSuspensionReason.BOTH;
    } else if (isConsolidationDay) {
      suspensionReason = NewCardsSuspensionReason.CONSOLIDATION_DAY;
    } else if (fatiguedYesterday) {
      suspensionReason = NewCardsSuspensionReason.FATIGUE;
    }

    return {
      baseNewCardLimit,
      effectiveNewCardLimit,
      newCardsSuspended,
      isConsolidationDay,
      fatiguedYesterday,
      yesterdayReviewCount,
      yesterdayFatiguedCount,
      yesterdayErrorRatePercent,
      suspensionReason,
      chaosDueCount,
      maxDailyReviews,
      timezone,
      dailyRolloverTime,
      todayBounds: cycleContext.todayBounds,
      yesterdayBounds: cycleContext.yesterdayBounds,
      logicalWeekday: cycleContext.logicalWeekday,
    };
  }
}
