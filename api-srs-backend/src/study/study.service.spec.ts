import { BadRequestException } from '@nestjs/common';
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
