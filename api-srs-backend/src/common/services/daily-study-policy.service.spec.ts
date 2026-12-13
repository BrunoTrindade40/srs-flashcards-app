import { CardState } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { NewCardsSuspensionReason } from '../../study/models/daily-study-policy.model';
import {
  DailyStudyPolicyService,
  getEligibleDueStates,
} from './daily-study-policy.service';
import { RolloverService } from './rollover.service';

describe('DailyStudyPolicyService — Modulação por Fadiga (RN09), Consolidação (RN10) e Chaos (RF09)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  // Sexta-feira 27/11/2026 14:00 em America/Sao_Paulo (dia útil normal)
  const fridayDate = new Date('2026-11-27T17:00:00.000Z');
  // Domingo 29/11/2026 14:00 em America/Sao_Paulo (RN10)
  const sundayDate = new Date('2026-11-29T17:00:00.000Z');
  // Segunda-feira 30/11/2026 02:30 em America/Sao_Paulo (antes do rollover 04:00 -> ainda Domingo lógico)
  const mondayBeforeRolloverDate = new Date('2026-11-30T05:30:00.000Z');

  let mockPrisma: {
    user: { findUnique: jest.Mock };
    reviewLog: { groupBy: jest.Mock };
    cardFSRSData: { count: jest.Mock };
  };
  let rolloverService: RolloverService;
  let service: DailyStudyPolicyService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          dailyNewCardLimit: 20,
          maxDailyReviews: 100,
          timezone: 'America/Sao_Paulo',
          dailyRolloverTime: '04:00',
        }),
      },
      reviewLog: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
      cardFSRSData: {
        count: jest.fn().mockResolvedValue(0),
      },
    };

    rolloverService = new RolloverService();
    service = new DailyStudyPolicyService(
      mockPrisma as unknown as PrismaService,
      rolloverService,
    );
  });

  it('deve liberar cota integral em dia normal sem fadiga ontem e omitir count do Modo Chaos quando includeChaosCount=false', async () => {
    mockPrisma.reviewLog.groupBy.mockResolvedValueOnce([
      { rating: 3, isFatiguedReview: false, _count: { _all: 8 } },
      { rating: 1, isFatiguedReview: false, _count: { _all: 2 } },
    ]);

    const result = await service.evaluateForUser(userId, {
      referenceDate: fridayDate,
    });

    expect(result.baseNewCardLimit).toBe(20);
    expect(result.effectiveNewCardLimit).toBe(20);
    expect(result.newCardsSuspended).toBe(false);
    expect(result.isConsolidationDay).toBe(false);
    expect(result.fatiguedYesterday).toBe(false);
    expect(result.yesterdayReviewCount).toBe(10);
    expect(result.yesterdayFatiguedCount).toBe(0);
    expect(result.yesterdayErrorRatePercent).toBe(20);
    expect(result.suspensionReason).toBe(NewCardsSuspensionReason.NONE);
    expect(result.chaosDueCount).toBe(0);
    expect(mockPrisma.cardFSRSData.count).not.toHaveBeenCalled();
  });

  it('deve suspender novos cartões no Domingo lógico (RN10), inclusive na madrugada de segunda antes do rollover', async () => {
    const sundayPolicy = await service.evaluateForUser(userId, {
      referenceDate: sundayDate,
    });
    expect(sundayPolicy.isConsolidationDay).toBe(true);
    expect(sundayPolicy.newCardsSuspended).toBe(true);
    expect(sundayPolicy.effectiveNewCardLimit).toBe(0);
    expect(sundayPolicy.suspensionReason).toBe(
      NewCardsSuspensionReason.CONSOLIDATION_DAY,
    );

    const mondayDawnPolicy = await service.evaluateForUser(userId, {
      referenceDate: mondayBeforeRolloverDate,
    });
    expect(mondayDawnPolicy.logicalWeekday).toBe(0);
    expect(mondayDawnPolicy.isConsolidationDay).toBe(true);
    expect(mondayDawnPolicy.effectiveNewCardLimit).toBe(0);
    expect(mondayDawnPolicy.suspensionReason).toBe(
      NewCardsSuspensionReason.CONSOLIDATION_DAY,
    );
  });

  it('deve suspender novos cartões por fadiga quando ontem houve >= 1 log com isFatiguedReview=true (RN09)', async () => {
    mockPrisma.reviewLog.groupBy.mockResolvedValueOnce([
      { rating: 3, isFatiguedReview: false, _count: { _all: 5 } },
      { rating: 3, isFatiguedReview: true, _count: { _all: 1 } },
    ]);

    const result = await service.evaluateForUser(userId, {
      referenceDate: fridayDate,
    });

    expect(result.fatiguedYesterday).toBe(true);
    expect(result.newCardsSuspended).toBe(true);
    expect(result.effectiveNewCardLimit).toBe(0);
    expect(result.yesterdayReviewCount).toBe(6);
    expect(result.yesterdayFatiguedCount).toBe(1);
    expect(result.suspensionReason).toBe(NewCardsSuspensionReason.FATIGUE);
  });

  it('deve suspender novos cartões quando a taxa de erro ontem atingir >= 40% em >= 10 revisões (RN09)', async () => {
    mockPrisma.reviewLog.groupBy.mockResolvedValueOnce([
      { rating: 1, isFatiguedReview: false, _count: { _all: 4 } },
      { rating: 3, isFatiguedReview: false, _count: { _all: 6 } },
    ]);

    const result = await service.evaluateForUser(userId, {
      referenceDate: fridayDate,
    });

    expect(result.fatiguedYesterday).toBe(true);
    expect(result.newCardsSuspended).toBe(true);
    expect(result.effectiveNewCardLimit).toBe(0);
    expect(result.yesterdayErrorRatePercent).toBe(40);
    expect(result.suspensionReason).toBe(NewCardsSuspensionReason.FATIGUE);
  });

  it('não deve ativar fadiga por taxa de erro quando houver menos de 10 revisões ou erro < 40%', async () => {
    // Caso 1: 9 revisões com 5 erros (56%), abaixo do mínimo de 10 revisões
    mockPrisma.reviewLog.groupBy.mockResolvedValueOnce([
      { rating: 1, isFatiguedReview: false, _count: { _all: 5 } },
      { rating: 3, isFatiguedReview: false, _count: { _all: 4 } },
    ]);
    const smallSample = await service.evaluateForUser(userId, {
      referenceDate: fridayDate,
    });
    expect(smallSample.fatiguedYesterday).toBe(false);
    expect(smallSample.yesterdayErrorRatePercent).toBe(56);
    expect(smallSample.suspensionReason).toBe(NewCardsSuspensionReason.NONE);

    // Caso 2: 10 revisões com 3 erros (30%)
    mockPrisma.reviewLog.groupBy.mockResolvedValueOnce([
      { rating: 1, isFatiguedReview: false, _count: { _all: 3 } },
      { rating: 3, isFatiguedReview: false, _count: { _all: 7 } },
    ]);
    const lowErrorRate = await service.evaluateForUser(userId, {
      referenceDate: fridayDate,
    });
    expect(lowErrorRate.fatiguedYesterday).toBe(false);
    expect(lowErrorRate.yesterdayErrorRatePercent).toBe(30);
    expect(lowErrorRate.suspensionReason).toBe(NewCardsSuspensionReason.NONE);
  });

  it('deve combinar suspensionReason=BOTH no Domingo após dia fatigado e contar chaosDueCount com filtros RF09/RN05', async () => {
    mockPrisma.reviewLog.groupBy.mockResolvedValueOnce([
      { rating: 3, isFatiguedReview: true, _count: { _all: 3 } },
    ]);
    mockPrisma.cardFSRSData.count.mockResolvedValueOnce(14);

    const result = await service.evaluateForUser(userId, {
      includeChaosCount: true,
      referenceDate: sundayDate,
    });

    expect(result.isConsolidationDay).toBe(true);
    expect(result.fatiguedYesterday).toBe(true);
    expect(result.newCardsSuspended).toBe(true);
    expect(result.effectiveNewCardLimit).toBe(0);
    expect(result.suspensionReason).toBe(NewCardsSuspensionReason.BOTH);
    expect(result.chaosDueCount).toBe(14);

    const countCalls = mockPrisma.cardFSRSData.count.mock.calls as unknown[][];
    const countArgs = countCalls[0]?.[0] as {
      where: {
        state: { notIn: CardState[] };
        flashcard: {
          isPublished: boolean;
          deck: { isArchived: boolean };
        };
      };
    };
    expect(countArgs.where.state.notIn).toEqual([
      CardState.NEW,
      CardState.SUSPENDED,
    ]);
    expect(countArgs.where.flashcard.isPublished).toBe(true);
    expect(countArgs.where.flashcard.deck.isArchived).toBe(false);
  });

  it('deve retornar estados elegíveis coerentes com o Caminho 1 (exclui CardState.NEW apenas sob suspensão)', () => {
    expect(getEligibleDueStates(false)).toEqual([
      CardState.NEW,
      CardState.LEARNING,
      CardState.REVIEW,
      CardState.RELEARNING,
    ]);
    expect(getEligibleDueStates(true)).toEqual([
      CardState.LEARNING,
      CardState.REVIEW,
      CardState.RELEARNING,
    ]);
  });
});
