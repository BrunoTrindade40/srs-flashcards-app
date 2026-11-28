import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CardState, Flashcard as PrismaFlashcard } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RolloverService } from '../common/services/rollover.service';
import { StudyService } from './study.service';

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
    user: { findUnique: jest.Mock };
    reviewLog: { groupBy: jest.Mock };
    cardFSRSData: { findMany: jest.Mock };
    flashcard: { findMany: jest.Mock };
  };
  let mockRollover: { getStudyDayBounds: jest.Mock };
  let service: StudyService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      enrollment: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enr-1' }),
      },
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

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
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
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      dailyNewCardLimit: 5,
      maxDailyReviews: 2,
      timezone: 'America/Sao_Paulo',
    });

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
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      dailyNewCardLimit: 10,
      maxDailyReviews: 10,
      timezone: 'America/Sao_Paulo',
    });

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
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      dailyNewCardLimit: 5,
      maxDailyReviews: 2,
      timezone: 'America/Sao_Paulo',
    });

    mockPrisma.reviewLog.groupBy
      .mockResolvedValueOnce([{ flashcardId: 'c1' }, { flashcardId: 'c2' }])
      .mockResolvedValueOnce([]);

    const queue = await service.dueFlashcards(userId, deckId);

    expect(queue).toEqual([]);
    expect(mockPrisma.cardFSRSData.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.flashcard.findMany).not.toHaveBeenCalled();
  });

  it('deve repassar o fuso horário e o dailyRolloverTime personalizados do usuário ao RolloverService (RN06)', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      dailyNewCardLimit: 10,
      maxDailyReviews: 50,
      timezone: 'Europe/Lisbon',
      dailyRolloverTime: '03:30',
    });

    await service.dueFlashcards(userId, deckId);

    expect(mockRollover.getStudyDayBounds).toHaveBeenCalledWith(
      'Europe/Lisbon',
      '03:30',
    );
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
  let mockRollover: { getStudyDayBounds: jest.Mock };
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

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue({
        start: new Date('2026-11-26T07:00:00.000Z'),
        end: new Date('2026-11-27T06:59:59.999Z'),
      }),
    };

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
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

    await expect(service.submitReview(userId, flashcardId, 1, 2500)).rejects.toThrow(
      BadRequestException,
    );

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

    expect(result).toEqual({ state: CardState.SUSPENDED });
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
    expect(upsertArgs.update.due).toEqual(
      new Date('2099-12-31T23:59:59.999Z'),
    );
  });
});

describe('StudyService — Telemetria Defensiva, Fadiga (RN08) e Streak', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const flashcardId = '33333333-3333-4333-8333-333333333333';

  let mockPrisma: {
    flashcard: { findFirst: jest.Mock };
    cardFSRSData: { findUnique: jest.Mock; upsert: jest.Mock };
    user: { findUnique: jest.Mock; update: jest.Mock };
    reviewLog: { count: jest.Mock; findFirst: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };
  let mockRollover: { getStudyDayBounds: jest.Mock };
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

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue({
        start: new Date('2026-11-26T07:00:00.000Z'),
        end: new Date('2026-11-27T06:59:59.999Z'),
      }),
    };

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
    );
  });

  it('deve aplicar grampo matemático de latência entre 0 e 60000 ms no ReviewLog (Base Canônica §1)', async () => {
    // 1ª chamada: usuário deixou a aba aberta por mais de 3 minutos -> teto máximo 60000 ms
    await service.submitReview(userId, flashcardId, 3, 185000);
    // 2ª chamada: anomalia negativa de relógio/cliente -> piso mínimo 0 ms
    await service.submitReview(userId, flashcardId, 3, -500);

    const createCalls = mockPrisma.reviewLog.create.mock
      .calls as unknown[][];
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

    const createCalls = mockPrisma.reviewLog.create.mock
      .calls as unknown[][];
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

    expect(updateArgs.data).toEqual({
      totalXp: { increment: 10 },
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

  it('deve rejeitar com ForbiddenException antes de tocar no banco quando rating estiver fora de 1..4', async () => {
    await expect(
      service.submitReview(userId, flashcardId, 5, 1500),
    ).rejects.toThrow(ForbiddenException);

    expect(mockPrisma.flashcard.findFirst).not.toHaveBeenCalled();
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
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
  let mockRollover: { getStudyDayBounds: jest.Mock };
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

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue({
        start: new Date('2026-11-27T07:00:00.000Z'),
        end: new Date('2026-11-28T06:59:59.999Z'),
      }),
    };

    service = new StudyService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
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

    expect(firstResult).toEqual({ state: CardState.LEARNING });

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

    expect(secondResult).toEqual({ state: CardState.REVIEW });

    const secondUpsertArgs = upsertCalls[1]?.[0] as {
      update: CardFsrsUpsertFields;
    };
    expect(secondUpsertArgs.update.learningSteps).toBe(0);
    expect(secondUpsertArgs.update.scheduledDays).toBeGreaterThanOrEqual(1);
  });

  it('deve graduar diretamente de NEW para CardState.REVIEW com learningSteps=0 ao avaliar com Rating.Easy (4)', async () => {
    const result = await service.submitReview(userId, flashcardId, 4, 1500);

    expect(result).toEqual({ state: CardState.REVIEW });

    const upsertCalls = mockPrisma.cardFSRSData.upsert.mock
      .calls as unknown[][];
    const upsertArgs = upsertCalls[0]?.[0] as {
      create: CardFsrsUpsertFields;
    };

    expect(upsertArgs.create.learningSteps).toBe(0);
    expect(upsertArgs.create.scheduledDays).toBeGreaterThanOrEqual(1);
  });
});
