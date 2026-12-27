import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CardState, Flashcard as PrismaFlashcard } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANONYMIZED_CONTENT_MARKERS,
  ENROLLMENT_STATUS,
} from '../common/constants/domain.constants';
import {
  DailyStudyEvaluation,
  DailyStudyPolicyService,
} from '../common/services/daily-study-policy.service';
import { RolloverService } from '../common/services/rollover.service';
import { NewCardsSuspensionReason } from './models/daily-study-policy.model';
import { FocusWindowBand } from './models/focus-window-band.enum';
import { StudyMode } from './models/study-mode.enum';
import { StudyAnalyticsService } from './study-analytics.service';
import { StudyService } from './study.service';

const makePolicyEvaluation = (
  overrides: Partial<DailyStudyEvaluation> = {},
): DailyStudyEvaluation => {
  const todayStart = new Date('2026-11-23T07:00:00.000Z');
  const rolloverThreshold = new Date('2026-11-24T06:59:59.999Z');

  return {
    baseNewCardLimit: 20,
    effectiveNewCardLimit: 20,
    newCardsSuspended: false,
    isConsolidationDay: false,
    fatiguedYesterday: false,
    yesterdayReviewCount: 0,
    yesterdayFatiguedCount: 0,
    yesterdayErrorRatePercent: 0,
    suspensionReason: NewCardsSuspensionReason.NONE,
    chaosDueCount: 0,
    maxDailyReviews: 100,
    timezone: 'America/Sao_Paulo',
    dailyRolloverTime: '04:00',
    todayBounds: { start: todayStart, end: rolloverThreshold },
    yesterdayBounds: {
      start: new Date('2026-11-22T07:00:00.000Z'),
      end: new Date('2026-11-23T06:59:59.999Z'),
    },
    logicalWeekday: 1,
    ...overrides,
  };
};

const makeFlashcard = (id: string, deckId: string): PrismaFlashcard => ({
  id,
  deckId,
  frontContent: `Pergunta ${id}`,
  backContent: `Resposta ${id}`,
  sourceContext: null,
  imageUrl: null,
  audioUrl: null,
  isPublished: true,
  isEditedAfterAi: false,
  aiModelSource: null,
  createdAt: new Date('2026-10-01T10:00:00.000Z'),
  updatedAt: new Date('2026-10-01T10:00:00.000Z'),
});

describe('StudyService — Fila Diária (RF04 / RN01)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const deckId = '22222222-2222-4222-8222-222222222222';
  const todayStart = new Date('2026-11-23T07:00:00.000Z');
  const rolloverThreshold = new Date('2026-11-24T06:59:59.999Z');

  let mockPrisma: {
    enrollment: { findFirst: jest.Mock };
    reviewLog: { groupBy: jest.Mock };
    cardFSRSData: { findMany: jest.Mock };
    flashcard: { findMany: jest.Mock };
  };
  let mockRollover: { getStudyDayBounds: jest.Mock };
  let mockDailyStudyPolicy: { evaluateForUser: jest.Mock };
  let mockStudyAnalytics: { resolveBestFocusBand: jest.Mock };
  let service: StudyService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      enrollment: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
      },
      reviewLog: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
      cardFSRSData: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      flashcard: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue({
        start: todayStart,
        end: rolloverThreshold,
      }),
    };

    mockDailyStudyPolicy = {
      evaluateForUser: jest.fn().mockResolvedValue(makePolicyEvaluation()),
    };

    mockStudyAnalytics = {
      resolveBestFocusBand: jest.fn().mockResolvedValue(null),
    };

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
      mockDailyStudyPolicy as unknown as DailyStudyPolicyService,
      mockStudyAnalytics as unknown as StudyAnalyticsService,
    );
  });

  it('deve incluir cartões graduados (CardState.REVIEW) na consulta de pendentes e excluir SUSPENDED', async () => {
    const graduatedCard = makeFlashcard('card-review-1', deckId);
    mockPrisma.cardFSRSData.findMany.mockResolvedValueOnce([
      { flashcard: graduatedCard },
    ]);

    const queue = await service.dueFlashcards(userId, deckId);

    expect(queue).toHaveLength(1);
    expect(queue[0]?.id).toBe('card-review-1');

    const calls = mockPrisma.cardFSRSData.findMany.mock.calls as unknown[][];
    const queryArgs = calls[0]?.[0] as {
      where: {
        state: { in: CardState[] };
        due: { lte: Date };
      };
      orderBy: { due: string };
      take: number;
      select: { flashcard: boolean };
    };

    expect(queryArgs.where.state.in).toEqual(
      expect.arrayContaining([
        CardState.NEW,
        CardState.LEARNING,
        CardState.REVIEW,
        CardState.RELEARNING,
      ]),
    );
    expect(queryArgs.where.state.in).not.toContain(CardState.SUSPENDED);
    expect(queryArgs.where.due.lte).toEqual(rolloverThreshold);
    expect(queryArgs.orderBy).toEqual({ due: 'asc' });
    expect(queryArgs.take).toBe(100);
    expect(queryArgs.select).toEqual({ flashcard: true });
  });

  it('deve respeitar o teto diário (RN01) e bloquear novos cartões quando revisões pendentes já preencherem a cota', async () => {
    mockDailyStudyPolicy.evaluateForUser.mockResolvedValueOnce(
      makePolicyEvaluation({
        baseNewCardLimit: 5,
        effectiveNewCardLimit: 5,
        maxDailyReviews: 2,
      }),
    );

    mockPrisma.cardFSRSData.findMany.mockResolvedValueOnce([
      { flashcard: makeFlashcard('overdue-1', deckId) },
      { flashcard: makeFlashcard('overdue-2', deckId) },
    ]);

    const queue = await service.dueFlashcards(userId, deckId);

    expect(queue).toHaveLength(2);
    // Com cota máxima = 2 e 2 revisões pendentes retornadas, nenhum cartão novo deve ser consultado.
    expect(mockPrisma.flashcard.findMany).not.toHaveBeenCalled();
  });

  it('deve descontar revisões já feitas hoje do limite restante e liberar apenas o saldo para novos cartões', async () => {
    mockDailyStudyPolicy.evaluateForUser.mockResolvedValueOnce(
      makePolicyEvaluation({
        baseNewCardLimit: 10,
        effectiveNewCardLimit: 10,
        maxDailyReviews: 10,
      }),
    );

    // 1ª chamada groupBy: 6 cartões distintos já revisados hoje -> saldo total = 4
    // 2ª chamada groupBy: 2 novos já introduzidos hoje -> saldo de novos = 8
    mockPrisma.reviewLog.groupBy
      .mockResolvedValueOnce([
        { flashcardId: 'a' },
        { flashcardId: 'b' },
        { flashcardId: 'c' },
        { flashcardId: 'd' },
        { flashcardId: 'e' },
        { flashcardId: 'f' },
      ])
      .mockResolvedValueOnce([{ flashcardId: 'a' }, { flashcardId: 'b' }]);

    // 1 cartão pendente retornado -> sobra espaço para 3 cartões novos (min(3, 8) = 3)
    mockPrisma.cardFSRSData.findMany.mockResolvedValueOnce([
      { flashcard: makeFlashcard('due-1', deckId) },
    ]);
    mockPrisma.flashcard.findMany.mockResolvedValueOnce([
      makeFlashcard('new-1', deckId),
      makeFlashcard('new-2', deckId),
      makeFlashcard('new-3', deckId),
    ]);

    const queue = await service.dueFlashcards(userId, deckId);

    expect(queue).toHaveLength(4);

    const reviewCalls = mockPrisma.cardFSRSData.findMany.mock
      .calls as unknown[][];
    const reviewArgs = reviewCalls[0]?.[0] as { take: number };
    expect(reviewArgs.take).toBe(4);

    const newCalls = mockPrisma.flashcard.findMany.mock.calls as unknown[][];
    const newArgs = newCalls[0]?.[0] as { take: number };
    expect(newArgs.take).toBe(3);
  });

  it('deve retornar fila vazia imediatamente se o teto diário já foi atingido hoje', async () => {
    mockDailyStudyPolicy.evaluateForUser.mockResolvedValueOnce(
      makePolicyEvaluation({
        baseNewCardLimit: 5,
        effectiveNewCardLimit: 5,
        maxDailyReviews: 2,
      }),
    );

    mockPrisma.reviewLog.groupBy
      .mockResolvedValueOnce([{ flashcardId: 'c1' }, { flashcardId: 'c2' }])
      .mockResolvedValueOnce([]);

    const queue = await service.dueFlashcards(userId, deckId);

    expect(queue).toEqual([]);
    expect(mockPrisma.cardFSRSData.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.flashcard.findMany).not.toHaveBeenCalled();
  });

  it('deve consumir a janela temporal personalizada (RN06) da DailyStudyPolicyService em dueFlashcards', async () => {
    const customStart = new Date('2026-11-23T03:30:00.000Z');
    const customEnd = new Date('2026-11-24T03:29:59.999Z');

    mockDailyStudyPolicy.evaluateForUser.mockResolvedValueOnce(
      makePolicyEvaluation({
        baseNewCardLimit: 10,
        effectiveNewCardLimit: 10,
        maxDailyReviews: 50,
        timezone: 'Europe/Lisbon',
        dailyRolloverTime: '03:30',
        todayBounds: { start: customStart, end: customEnd },
      }),
    );

    await service.dueFlashcards(userId, deckId);

    expect(mockDailyStudyPolicy.evaluateForUser).toHaveBeenCalledWith(userId);
    const groupByCalls = mockPrisma.reviewLog.groupBy.mock.calls as unknown[][];
    const firstGroupByArgs = groupByCalls[0]?.[0] as {
      where: { createdAt: { gte: Date } };
    };
    expect(firstGroupByArgs.where.createdAt.gte).toEqual(customStart);

    const findManyCalls = mockPrisma.cardFSRSData.findMany.mock
      .calls as unknown[][];
    const findManyArgs = findManyCalls[0]?.[0] as {
      where: { due: { lte: Date } };
    };
    expect(findManyArgs.where.due.lte).toEqual(customEnd);
  });

  it('deve suspender novos e excluir CardState.NEW da fila quando RN09/RN10 estiverem ativos (Caminho 1)', async () => {
    mockDailyStudyPolicy.evaluateForUser.mockResolvedValueOnce(
      makePolicyEvaluation({
        baseNewCardLimit: 20,
        effectiveNewCardLimit: 0,
        newCardsSuspended: true,
        isConsolidationDay: true,
        suspensionReason: NewCardsSuspensionReason.CONSOLIDATION_DAY,
      }),
    );

    const reviewCard = makeFlashcard('due-review-only', deckId);
    mockPrisma.cardFSRSData.findMany.mockResolvedValueOnce([
      { flashcard: reviewCard },
    ]);

    const queue = await service.dueFlashcards(userId, deckId);

    expect(queue).toEqual([reviewCard]);
    // Com effectiveNewCardLimit = 0, não consulta cartões inéditos nem o groupBy de novos introduzidos hoje
    expect(mockPrisma.reviewLog.groupBy).toHaveBeenCalledTimes(1);
    expect(mockPrisma.flashcard.findMany).not.toHaveBeenCalled();

    const calls = mockPrisma.cardFSRSData.findMany.mock.calls as unknown[][];
    const queryArgs = calls[0]?.[0] as {
      where: { state: { in: CardState[] } };
    };
    expect(queryArgs.where.state.in).toEqual([
      CardState.LEARNING,
      CardState.REVIEW,
      CardState.RELEARNING,
    ]);
    expect(queryArgs.where.state.in).not.toContain(CardState.NEW);
    expect(queryArgs.where.state.in).not.toContain(CardState.SUSPENDED);
  });

  it('deve delegar getDailyStudyPolicy com includeChaosCount=true e retornar o contrato GraphQL completo', async () => {
    mockDailyStudyPolicy.evaluateForUser.mockResolvedValueOnce(
      makePolicyEvaluation({
        effectiveNewCardLimit: 0,
        newCardsSuspended: true,
        fatiguedYesterday: true,
        yesterdayReviewCount: 15,
        yesterdayFatiguedCount: 2,
        yesterdayErrorRatePercent: 27,
        suspensionReason: NewCardsSuspensionReason.FATIGUE,
        chaosDueCount: 11,
      }),
    );

    const policy = await service.getDailyStudyPolicy(userId);

    expect(mockDailyStudyPolicy.evaluateForUser).toHaveBeenCalledWith(userId, {
      includeChaosCount: true,
    });
    expect(policy).toEqual({
      baseNewCardLimit: 20,
      effectiveNewCardLimit: 0,
      newCardsSuspended: true,
      isConsolidationDay: false,
      fatiguedYesterday: true,
      yesterdayReviewCount: 15,
      yesterdayFatiguedCount: 2,
      yesterdayErrorRatePercent: 27,
      suspensionReason: NewCardsSuspensionReason.FATIGUE,
      chaosDueCount: 11,
    });
  });
});

describe('StudyService — Leech Protection (RN07) em submitReview', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const flashcardId = '33333333-3333-4333-8333-333333333333';

  let mockPrisma: {
    flashcard: { findFirst: jest.Mock };
    cardFSRSData: { findUnique: jest.Mock; upsert: jest.Mock };
    user: { findUnique: jest.Mock; update: jest.Mock };
    reviewLog: { count: jest.Mock; findFirst: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };
  let mockRollover: {
    getStudyDayBounds: jest.Mock;
    getStudyCycleContext: jest.Mock;
    getLocalHour: jest.Mock;
  };
  let mockDailyStudyPolicy: { evaluateForUser: jest.Mock };
  let mockStudyAnalytics: { resolveBestFocusBand: jest.Mock };
  let service: StudyService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      flashcard: {
        findFirst: jest.fn().mockResolvedValue({ id: flashcardId }),
      },
      cardFSRSData: {
        findUnique: jest.fn(),
        upsert: jest.fn().mockResolvedValue({}),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          fsrsWeights: null,
          timezone: 'America/Sao_Paulo',
          dailyRolloverTime: '04:00',
          currentStreak: 2,
          longestStreak: 5,
          maxDailyReviews: 100,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      reviewLog: {
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest.fn().mockResolvedValue({ id: 'log-today' }),
        create: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    const todayBounds = {
      start: new Date('2026-11-26T07:00:00.000Z'),
      end: new Date('2026-11-27T06:59:59.999Z'),
    };
    const yesterdayBounds = {
      start: new Date('2026-11-25T07:00:00.000Z'),
      end: new Date('2026-11-26T06:59:59.999Z'),
    };

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue(todayBounds),
      getStudyCycleContext: jest.fn().mockReturnValue({
        todayBounds,
        yesterdayBounds,
        logicalWeekday: 4,
      }),
      getLocalHour: jest.fn().mockReturnValue(9),
    };

    mockDailyStudyPolicy = {
      evaluateForUser: jest.fn().mockResolvedValue(makePolicyEvaluation()),
    };

    mockStudyAnalytics = {
      resolveBestFocusBand: jest.fn().mockResolvedValue(null),
    };

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
      mockDailyStudyPolicy as unknown as DailyStudyPolicyService,
      mockStudyAnalytics as unknown as StudyAnalyticsService,
    );
  });

  it('deve interceptar cartão já SUSPENDED antes de acionar ts-fsrs e lançar BadRequestException', async () => {
    mockPrisma.cardFSRSData.findUnique.mockResolvedValueOnce({
      id: 'fsrs-1',
      flashcardId,
      userId,
      state: CardState.SUSPENDED,
      lapses: 8,
      reps: 15,
      learningSteps: 0,
      stability: 1,
      difficulty: 8,
      elapsedDays: 0,
      scheduledDays: 0,
      lastReview: new Date('2026-11-20T12:00:00.000Z'),
      due: new Date('2099-12-31T23:59:59.999Z'),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.submitReview(userId, flashcardId, 1, 2500),
    ).rejects.toThrow(BadRequestException);

    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockPrisma.cardFSRSData.upsert).not.toHaveBeenCalled();
  });

  it('deve suspender o cartão (CardState.SUSPENDED e due=2099-12-31) ao atingir 8 lapsos (RN07)', async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Cartão graduado (REVIEW) com 7 lapsos anteriores: ao receber rating=1 (Again),
    // o ts-fsrs incrementa lapses para 8, disparando o limiar LEECH_THRESHOLD = 8.
    mockPrisma.cardFSRSData.findUnique.mockResolvedValueOnce({
      id: 'fsrs-2',
      flashcardId,
      userId,
      state: CardState.REVIEW,
      lapses: 7,
      reps: 14,
      learningSteps: 0,
      stability: 4.5,
      difficulty: 6.2,
      elapsedDays: 1,
      scheduledDays: 1,
      lastReview: yesterday,
      due: new Date(),
      createdAt: yesterday,
      updatedAt: yesterday,
    });

    const result = await service.submitReview(userId, flashcardId, 1, 3200);

    expect(result).toEqual({
      state: CardState.SUSPENDED,
      todayReviewCount: 2,
      maxDailyReviews: 100,
      appliedMultiplier: 1,
      isFatiguedReview: false,
    });
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);

    const upsertCalls = mockPrisma.cardFSRSData.upsert.mock
      .calls as unknown[][];
    const upsertArgs = upsertCalls[0]?.[0] as {
      update: {
        state: CardState;
        lapses: number;
        due: Date;
      };
    };

    expect(upsertArgs.update.state).toBe(CardState.SUSPENDED);
    expect(upsertArgs.update.lapses).toBe(8);
    expect(upsertArgs.update.due).toEqual(new Date('2099-12-31T23:59:59.999Z'));
  });
});

describe('StudyService — Telemetria Defensiva, Fadiga (RN08), Multiplicador (RN11/RN12) e Streak', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const flashcardId = '33333333-3333-4333-8333-333333333333';

  let mockPrisma: {
    flashcard: { findFirst: jest.Mock };
    cardFSRSData: { findUnique: jest.Mock; upsert: jest.Mock };
    user: { findUnique: jest.Mock; update: jest.Mock };
    reviewLog: { count: jest.Mock; findFirst: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };
  let mockRollover: {
    getStudyDayBounds: jest.Mock;
    getStudyCycleContext: jest.Mock;
    getLocalHour: jest.Mock;
  };
  let mockDailyStudyPolicy: { evaluateForUser: jest.Mock };
  let mockStudyAnalytics: { resolveBestFocusBand: jest.Mock };
  let service: StudyService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      flashcard: {
        findFirst: jest.fn().mockResolvedValue({ id: flashcardId }),
      },
      cardFSRSData: {
        // Simula cartão inédito (NEW) para exercitar criação limpa do primeiro registro FSRS
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          fsrsWeights: null,
          timezone: 'America/Sao_Paulo',
          dailyRolloverTime: '04:00',
          currentStreak: 4,
          longestStreak: 4,
          maxDailyReviews: 50,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      reviewLog: {
        count: jest.fn().mockResolvedValue(10),
        findFirst: jest.fn().mockResolvedValue({ id: 'log-today' }),
        create: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    const todayBounds = {
      start: new Date('2026-11-26T07:00:00.000Z'),
      end: new Date('2026-11-27T06:59:59.999Z'),
    };
    const yesterdayBounds = {
      start: new Date('2026-11-25T07:00:00.000Z'),
      end: new Date('2026-11-26T06:59:59.999Z'),
    };

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue(todayBounds),
      getStudyCycleContext: jest.fn().mockReturnValue({
        todayBounds,
        yesterdayBounds,
        logicalWeekday: 4,
      }),
      getLocalHour: jest.fn().mockReturnValue(9),
    };

    mockDailyStudyPolicy = {
      evaluateForUser: jest.fn().mockResolvedValue(makePolicyEvaluation()),
    };

    mockStudyAnalytics = {
      resolveBestFocusBand: jest.fn().mockResolvedValue(null),
    };

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
      mockDailyStudyPolicy as unknown as DailyStudyPolicyService,
      mockStudyAnalytics as unknown as StudyAnalyticsService,
    );
  });

  it('deve aplicar grampo matemático de latência entre 0 e 60000 ms no ReviewLog (Base Canônica §1)', async () => {
    // 1ª chamada: usuário deixou a aba aberta por mais de 3 minutos -> teto máximo 60000 ms
    await service.submitReview(userId, flashcardId, 3, 185000);
    // 2ª chamada: anomalia negativa de relógio/cliente -> piso mínimo 0 ms
    await service.submitReview(userId, flashcardId, 3, -500);

    const createCalls = mockPrisma.reviewLog.create.mock.calls as unknown[][];
    const firstLogArgs = createCalls[0]?.[0] as {
      data: { reviewDurationMs: number };
    };
    const secondLogArgs = createCalls[1]?.[0] as {
      data: { reviewDurationMs: number };
    };

    expect(firstLogArgs.data.reviewDurationMs).toBe(60000);
    expect(secondLogArgs.data.reviewDurationMs).toBe(0);
  });

  it('deve sinalizar isFatiguedReview conforme maxDailyReviews para proteger o treino FSRS-6 (RN08)', async () => {
    // Caso 1: atingiu exatamente o teto (50 >= 50) -> marca como revisão sob fadiga
    mockPrisma.reviewLog.count.mockResolvedValueOnce(50);
    await service.submitReview(userId, flashcardId, 3, 2500);

    // Caso 2: abaixo do teto (49 < 50) -> revisão orgânica normal
    mockPrisma.reviewLog.count.mockResolvedValueOnce(49);
    await service.submitReview(userId, flashcardId, 3, 2500);

    const createCalls = mockPrisma.reviewLog.create.mock.calls as unknown[][];
    const fatiguedLogArgs = createCalls[0]?.[0] as {
      data: { isFatiguedReview: boolean };
    };
    const normalLogArgs = createCalls[1]?.[0] as {
      data: { isFatiguedReview: boolean };
    };

    expect(fatiguedLogArgs.data.isFatiguedReview).toBe(true);
    expect(normalLogArgs.data.isFatiguedReview).toBe(false);
  });

  it('deve incrementar currentStreak e atualizar longestStreak na primeira revisão do dia após estudar ontem', async () => {
    // Ainda não estudou hoje (null), mas há registro no dia lógico anterior (ontem)
    mockPrisma.reviewLog.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'log-yesterday' });

    await service.submitReview(userId, flashcardId, 3, 2000);

    const updateCalls = mockPrisma.user.update.mock.calls as unknown[][];
    const updateArgs = updateCalls[0]?.[0] as {
      data: {
        totalXp: { increment: number };
        currentStreak?: number;
        longestStreak?: number;
      };
    };

    // RN11: currentStreak=5 (>= 3 -> 1.25x) sem Janela de Foco -> Math.round(10 * 1.25) = 13 XP
    expect(updateArgs.data).toEqual({
      totalXp: { increment: 13 },
      currentStreak: 5,
      longestStreak: 5,
    });
  });

  it('deve reiniciar currentStreak para 1 mantendo longestStreak quando houver quebra de sequência', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      fsrsWeights: null,
      timezone: 'America/Sao_Paulo',
      dailyRolloverTime: '04:00',
      currentStreak: 7,
      longestStreak: 12,
      maxDailyReviews: 50,
    });

    // Não estudou hoje nem ontem -> quebra de hábito diário reinicia ofensiva atual para 1
    mockPrisma.reviewLog.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    await service.submitReview(userId, flashcardId, 3, 2000);

    const updateCalls = mockPrisma.user.update.mock.calls as unknown[][];
    const updateArgs = updateCalls[0]?.[0] as {
      data: {
        totalXp: { increment: number };
        currentStreak?: number;
        longestStreak?: number;
      };
    };

    expect(updateArgs.data).toEqual({
      totalXp: { increment: 10 },
      currentStreak: 1,
      longestStreak: 12,
    });
  });

  it('deve usar yesterdayBounds.start de getStudyCycleContext no resolveStreak mantendo imunidade a DST (25h)', async () => {
    // Simula fim do Horário de Verão em America/New_York (01/11/2026):
    // hoje iniciou às 09:00Z (-05:00) e ontem iniciou às 08:00Z (-04:00) -> ciclo de 25h.
    const dstTodayStart = new Date('2026-11-01T09:00:00.000Z');
    const dstYesterdayStart = new Date('2026-10-31T08:00:00.000Z');

    mockRollover.getStudyCycleContext.mockReturnValueOnce({
      todayBounds: {
        start: dstTodayStart,
        end: new Date('2026-11-02T08:59:59.999Z'),
      },
      yesterdayBounds: {
        start: dstYesterdayStart,
        end: new Date('2026-11-01T08:59:59.999Z'),
      },
      logicalWeekday: 0,
    });

    mockPrisma.reviewLog.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'log-dst-yesterday' });

    await service.submitReview(userId, flashcardId, 3, 2000);

    const findFirstCalls = mockPrisma.reviewLog.findFirst.mock
      .calls as unknown[][];
    const yesterdayQueryArgs = findFirstCalls[1]?.[0] as {
      where: { createdAt: { gte: Date; lt: Date } };
    };

    expect(yesterdayQueryArgs.where.createdAt.gte).toEqual(dstYesterdayStart);
    expect(yesterdayQueryArgs.where.createdAt.lt).toEqual(dstTodayStart);
  });

  it('deve rejeitar com ForbiddenException antes de tocar no banco quando rating estiver fora de 1..4', async () => {
    await expect(
      service.submitReview(userId, flashcardId, 5, 1500),
    ).rejects.toThrow(ForbiddenException);

    expect(mockPrisma.flashcard.findFirst).not.toHaveBeenCalled();
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('deve validar em validateFlashcardAccess apenas cartão publicado, não anonimizado, em baralho ativo e matrícula ACTIVE', async () => {
    await service.submitReview(userId, flashcardId, 3, 2000);

    expect(mockPrisma.flashcard.findFirst).toHaveBeenCalledWith({
      where: {
        id: flashcardId,
        isPublished: true,
        frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
        deck: {
          isArchived: false,
          enrollments: {
            some: { userId, status: ENROLLMENT_STATUS.ACTIVE },
          },
        },
      },
    });
  });

  it('deve aplicar multiplicador RN11 + bônus Janela de Foco RN12 (1.75x) ao XP dentro da meta saudável', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      fsrsWeights: null,
      timezone: 'America/Sao_Paulo',
      dailyRolloverTime: '04:00',
      currentStreak: 7,
      longestStreak: 10,
      maxDailyReviews: 50,
    });
    mockPrisma.reviewLog.count.mockResolvedValueOnce(12);
    mockRollover.getLocalHour.mockReturnValueOnce(9); // MORNING
    mockStudyAnalytics.resolveBestFocusBand.mockResolvedValueOnce(
      FocusWindowBand.MORNING,
    );

    const result = await service.submitReview(userId, flashcardId, 3, 2500);

    const updateCalls = mockPrisma.user.update.mock.calls as unknown[][];
    const updateArgs = updateCalls[0]?.[0] as {
      data: { totalXp: { increment: number } };
    };

    // streak 7 (1.5x) + Janela de Foco (+0.25x) = 1.75x -> Math.round(10 * 1.75) = 18
    expect(updateArgs.data.totalXp).toEqual({ increment: 18 });
    expect(result).toEqual({
      state: CardState.LEARNING,
      todayReviewCount: 13,
      maxDailyReviews: 50,
      appliedMultiplier: 1.75,
      isFatiguedReview: false,
    });
  });

  it('deve acionar o freio anti-cramming RN11 (1.0x) ao atingir/ultrapassar a meta mesmo na Janela de Foco', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      fsrsWeights: null,
      timezone: 'America/Sao_Paulo',
      dailyRolloverTime: '04:00',
      currentStreak: 15,
      longestStreak: 20,
      maxDailyReviews: 50,
    });
    // Já atingiu 50 revisões hoje -> isFatiguedReview = true -> bônus suspenso (1.0x)
    mockPrisma.reviewLog.count.mockResolvedValueOnce(50);
    mockRollover.getLocalHour.mockReturnValueOnce(9);
    mockStudyAnalytics.resolveBestFocusBand.mockResolvedValueOnce(
      FocusWindowBand.MORNING,
    );

    const result = await service.submitReview(userId, flashcardId, 3, 2500);

    const updateCalls = mockPrisma.user.update.mock.calls as unknown[][];
    const updateArgs = updateCalls[0]?.[0] as {
      data: { totalXp: { increment: number } };
    };

    expect(updateArgs.data.totalXp).toEqual({ increment: 10 });
    expect(result).toEqual({
      state: CardState.LEARNING,
      todayReviewCount: 51,
      maxDailyReviews: 50,
      appliedMultiplier: 1.0,
      isFatiguedReview: true,
    });
  });
});

describe('StudyService — Progressão FSRS-6 e learningSteps (RN03)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const flashcardId = '33333333-3333-4333-8333-333333333333';

  interface CardFsrsUpsertFields {
    stability: number;
    difficulty: number;
    elapsedDays: number;
    scheduledDays: number;
    reps: number;
    lapses: number;
    learningSteps: number;
    state: CardState;
    lastReview: Date | undefined;
    due: Date;
  }

  let mockPrisma: {
    flashcard: { findFirst: jest.Mock };
    cardFSRSData: { findUnique: jest.Mock; upsert: jest.Mock };
    user: { findUnique: jest.Mock; update: jest.Mock };
    reviewLog: { count: jest.Mock; findFirst: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };
  let mockRollover: {
    getStudyDayBounds: jest.Mock;
    getStudyCycleContext: jest.Mock;
    getLocalHour: jest.Mock;
  };
  let mockDailyStudyPolicy: { evaluateForUser: jest.Mock };
  let mockStudyAnalytics: { resolveBestFocusBand: jest.Mock };
  let service: StudyService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      flashcard: {
        findFirst: jest.fn().mockResolvedValue({ id: flashcardId }),
      },
      cardFSRSData: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          fsrsWeights: null,
          timezone: 'America/Sao_Paulo',
          dailyRolloverTime: '04:00',
          currentStreak: 1,
          longestStreak: 1,
          maxDailyReviews: 100,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      reviewLog: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue({ id: 'log-today' }),
        create: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    const todayBounds = {
      start: new Date('2026-11-27T07:00:00.000Z'),
      end: new Date('2026-11-28T06:59:59.999Z'),
    };
    const yesterdayBounds = {
      start: new Date('2026-11-26T07:00:00.000Z'),
      end: new Date('2026-11-27T06:59:59.999Z'),
    };

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue(todayBounds),
      getStudyCycleContext: jest.fn().mockReturnValue({
        todayBounds,
        yesterdayBounds,
        logicalWeekday: 5,
      }),
      getLocalHour: jest.fn().mockReturnValue(9),
    };

    mockDailyStudyPolicy = {
      evaluateForUser: jest.fn().mockResolvedValue(makePolicyEvaluation()),
    };

    mockStudyAnalytics = {
      resolveBestFocusBand: jest.fn().mockResolvedValue(null),
    };

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
      mockDailyStudyPolicy as unknown as DailyStudyPolicyService,
      mockStudyAnalytics as unknown as StudyAnalyticsService,
    );
  });

  it('deve persistir learningSteps=1 no 1º Rating.Good de um cartão NEW e graduar para CardState.REVIEW no 2º Rating.Good', async () => {
    // 1ª revisão (NEW -> LEARNING step 1)
    const firstResult = await service.submitReview(
      userId,
      flashcardId,
      3,
      2000,
    );

    expect(firstResult).toEqual({
      state: CardState.LEARNING,
      todayReviewCount: 1,
      maxDailyReviews: 100,
      appliedMultiplier: 1,
      isFatiguedReview: false,
    });

    const upsertCalls = mockPrisma.cardFSRSData.upsert.mock
      .calls as unknown[][];
    const firstUpsertArgs = upsertCalls[0]?.[0] as {
      create: CardFsrsUpsertFields;
      update: CardFsrsUpsertFields;
    };

    expect(firstUpsertArgs.create.learningSteps).toBe(1);
    expect(firstUpsertArgs.update.learningSteps).toBe(1);

    // 2ª revisão intra-sessão utilizando exatamente o snapshot persistido na 1ª revisão
    mockPrisma.cardFSRSData.findUnique.mockResolvedValueOnce({
      id: 'fsrs-learning-1',
      flashcardId,
      userId,
      stability: firstUpsertArgs.create.stability,
      difficulty: firstUpsertArgs.create.difficulty,
      elapsedDays: firstUpsertArgs.create.elapsedDays,
      scheduledDays: firstUpsertArgs.create.scheduledDays,
      reps: firstUpsertArgs.create.reps,
      lapses: firstUpsertArgs.create.lapses,
      learningSteps: firstUpsertArgs.create.learningSteps,
      state: firstUpsertArgs.create.state,
      lastReview: firstUpsertArgs.create.lastReview ?? new Date(),
      due: firstUpsertArgs.create.due,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const secondResult = await service.submitReview(
      userId,
      flashcardId,
      3,
      2000,
    );

    expect(secondResult).toEqual({
      state: CardState.REVIEW,
      todayReviewCount: 1,
      maxDailyReviews: 100,
      appliedMultiplier: 1,
      isFatiguedReview: false,
    });

    const secondUpsertArgs = upsertCalls[1]?.[0] as {
      update: CardFsrsUpsertFields;
    };
    expect(secondUpsertArgs.update.learningSteps).toBe(0);
    expect(secondUpsertArgs.update.scheduledDays).toBeGreaterThanOrEqual(1);
  });

  it('deve graduar diretamente de NEW para CardState.REVIEW com learningSteps=0 ao avaliar com Rating.Easy (4)', async () => {
    const result = await service.submitReview(userId, flashcardId, 4, 1500);

    expect(result).toEqual({
      state: CardState.REVIEW,
      todayReviewCount: 1,
      maxDailyReviews: 100,
      appliedMultiplier: 1,
      isFatiguedReview: false,
    });

    const upsertCalls = mockPrisma.cardFSRSData.upsert.mock
      .calls as unknown[][];
    const upsertArgs = upsertCalls[0]?.[0] as {
      create: CardFsrsUpsertFields;
    };

    expect(upsertArgs.create.learningSteps).toBe(0);
    expect(upsertArgs.create.scheduledDays).toBeGreaterThanOrEqual(1);
  });
});

describe('StudyService — Modo Chaos (RF09 / RN05)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const deckId = '22222222-2222-4222-8222-222222222222';
  const flashcardId = '33333333-3333-4333-8333-333333333333';
  const todayStart = new Date('2026-11-27T07:00:00.000Z');
  const rolloverThreshold = new Date('2026-11-28T06:59:59.999Z');

  let mockPrisma: {
    user: { findUnique: jest.Mock; update: jest.Mock };
    cardFSRSData: {
      findMany: jest.Mock;
      findUnique: jest.Mock;
      upsert: jest.Mock;
    };
    flashcard: { findFirst: jest.Mock };
    reviewLog: { count: jest.Mock; findFirst: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };
  let mockRollover: {
    getStudyDayBounds: jest.Mock;
    getStudyCycleContext: jest.Mock;
    getLocalHour: jest.Mock;
  };
  let mockDailyStudyPolicy: { evaluateForUser: jest.Mock };
  let mockStudyAnalytics: { resolveBestFocusBand: jest.Mock };
  let service: StudyService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          fsrsWeights: null,
          timezone: 'America/Sao_Paulo',
          dailyRolloverTime: '04:00',
          currentStreak: 3,
          longestStreak: 5,
          maxDailyReviews: 100,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      cardFSRSData: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
      },
      flashcard: {
        findFirst: jest.fn().mockResolvedValue({ id: flashcardId }),
      },
      reviewLog: {
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest.fn().mockResolvedValue({ id: 'log-today' }),
        create: jest.fn().mockResolvedValue({}),
      },
      $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
    };

    const todayBounds = {
      start: todayStart,
      end: rolloverThreshold,
    };
    const yesterdayBounds = {
      start: new Date('2026-11-26T07:00:00.000Z'),
      end: new Date('2026-11-27T06:59:59.999Z'),
    };

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue(todayBounds),
      getStudyCycleContext: jest.fn().mockReturnValue({
        todayBounds,
        yesterdayBounds,
        logicalWeekday: 5,
      }),
      getLocalHour: jest.fn().mockReturnValue(9),
    };

    mockDailyStudyPolicy = {
      evaluateForUser: jest.fn().mockResolvedValue(makePolicyEvaluation()),
    };

    mockStudyAnalytics = {
      resolveBestFocusBand: jest.fn().mockResolvedValue(null),
    };

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
      mockDailyStudyPolicy as unknown as DailyStudyPolicyService,
      mockStudyAnalytics as unknown as StudyAnalyticsService,
    );
  });

  it('deve consultar getChaosStudyQueue com isPublished=true, select enxuto e grampo defensivo de limit (1..100)', async () => {
    const chaosCard = makeFlashcard('chaos-1', deckId);
    mockPrisma.cardFSRSData.findMany
      .mockResolvedValueOnce([{ flashcard: chaosCard }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const queue = await service.getChaosStudyQueue(userId, 999);
    await service.getChaosStudyQueue(userId, -5);
    await service.getChaosStudyQueue(userId, Number.NaN);

    expect(queue).toEqual([chaosCard]);

    const calls = mockPrisma.cardFSRSData.findMany.mock.calls as unknown[][];
    const firstArgs = calls[0]?.[0] as {
      where: {
        due: { lte: Date };
        state: { notIn: CardState[] };
        flashcard: {
          isPublished: boolean;
          deck: { isArchived: boolean };
        };
      };
      select: { flashcard: boolean };
      take: number;
    };
    const secondArgs = calls[1]?.[0] as { take: number };
    const thirdArgs = calls[2]?.[0] as { take: number };

    expect(firstArgs.where.due.lte).toEqual(rolloverThreshold);
    expect(firstArgs.where.state.notIn).toEqual([
      CardState.NEW,
      CardState.SUSPENDED,
    ]);
    expect(firstArgs.where.flashcard.isPublished).toBe(true);
    expect(firstArgs.where.flashcard.deck.isArchived).toBe(false);
    expect(firstArgs.select).toEqual({ flashcard: true });
    expect(firstArgs.take).toBe(100);
    expect(secondArgs.take).toBe(1);
    expect(thirdArgs.take).toBe(50);
  });

  it('deve gravar studyMode=CHAOS no ReviewLog quando informado e manter STANDARD como padrão', async () => {
    await service.submitReview(userId, flashcardId, 3, 2500, StudyMode.CHAOS);
    await service.submitReview(userId, flashcardId, 3, 2500);

    const createCalls = mockPrisma.reviewLog.create.mock.calls as unknown[][];
    const chaosArgs = createCalls[0]?.[0] as { data: { studyMode: string } };
    const standardArgs = createCalls[1]?.[0] as {
      data: { studyMode: string };
    };

    expect(chaosArgs.data.studyMode).toBe('CHAOS');
    expect(standardArgs.data.studyMode).toBe('STANDARD');
  });
});
