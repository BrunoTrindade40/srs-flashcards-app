import { CardState } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DailyStudyEvaluation,
  DailyStudyPolicyService,
} from '../common/services/daily-study-policy.service';
import { NewCardsSuspensionReason } from '../study/models/daily-study-policy.model';
import { DeckService } from './deck.service';

const makePolicyEvaluation = (
  overrides: Partial<DailyStudyEvaluation> = {},
): DailyStudyEvaluation => {
  const todayStart = new Date('2026-11-27T07:00:00.000Z');
  const rolloverThreshold = new Date('2026-11-28T06:59:59.999Z');

  return {
    baseNewCardLimit: 4,
    effectiveNewCardLimit: 4,
    newCardsSuspended: false,
    isConsolidationDay: false,
    fatiguedYesterday: false,
    yesterdayReviewCount: 0,
    yesterdayFatiguedCount: 0,
    yesterdayErrorRatePercent: 0,
    suspensionReason: NewCardsSuspensionReason.NONE,
    chaosDueCount: 0,
    maxDailyReviews: 6,
    timezone: 'America/Sao_Paulo',
    dailyRolloverTime: '04:00',
    todayBounds: { start: todayStart, end: rolloverThreshold },
    yesterdayBounds: {
      start: new Date('2026-11-26T07:00:00.000Z'),
      end: new Date('2026-11-27T06:59:59.999Z'),
    },
    logicalWeekday: 5,
    ...overrides,
  };
};

describe('DeckService — Cálculo de dueCardsCount em lote (SSOT / RN01 / RN06 / RN07 / RN09 / RN10)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const deckId1 = '22222222-2222-4222-8222-222222222222';
  const deckId2 = '33333333-3333-4333-8333-333333333333';
  const rolloverThreshold = new Date('2026-11-28T06:59:59.999Z');

  let mockPrisma: {
    deck: { findMany: jest.Mock; findFirst: jest.Mock; update: jest.Mock };
    reviewLog: { groupBy: jest.Mock };
    flashcard: { groupBy: jest.Mock };
  };
  let mockDailyStudyPolicy: { evaluateForUser: jest.Mock };
  let service: DeckService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      deck: {
        findMany: jest.fn().mockResolvedValue([
          { id: deckId1, title: 'Baralho 1', _count: { flashcards: 9 } },
          { id: deckId2, title: 'Baralho 2', _count: { flashcards: 4 } },
        ]),
        findFirst: jest.fn().mockResolvedValue({
          id: deckId1,
          title: 'Baralho 1',
          flashcards: [],
          _count: { flashcards: 0 },
        }),
        update: jest.fn(),
      },
      reviewLog: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
      flashcard: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
    };

    mockDailyStudyPolicy = {
      evaluateForUser: jest.fn().mockResolvedValue(makePolicyEvaluation()),
    };

    service = new DeckService(
      mockPrisma as unknown as PrismaService,
      mockDailyStudyPolicy as unknown as DailyStudyPolicyService,
    );
  });

  it('deve calcular dueCardsCount em lote em findMyDecks respeitando cotas RN01 e excluindo CardState.SUSPENDED (RN07)', async () => {
    // 1 revisão já feita hoje e 1 cartão novo já introduzido hoje -> saldo total = 5, saldo novos = 3
    mockPrisma.reviewLog.groupBy
      .mockResolvedValueOnce([{ flashcardId: 'done-1' }])
      .mockResolvedValueOnce([{ flashcardId: 'done-1' }]);

    // 1ª chamada flashcard.groupBy: revisões vencidas por deck
    // 2ª chamada flashcard.groupBy: cartões novos por deck
    mockPrisma.flashcard.groupBy
      .mockResolvedValueOnce([
        { deckId: deckId1, _count: { _all: 4 } },
        { deckId: deckId2, _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([
        { deckId: deckId1, _count: { _all: 5 } },
        { deckId: deckId2, _count: { _all: 3 } },
      ]);

    const decks = await service.findMyDecks(userId);

    // deckId1: min(4, 5) revisões = 4 -> sobra 1 vaga para novos -> 4 + 1 = 5
    // deckId2: min(1, 5) revisões = 1 -> sobram 4 vagas, limitadas por remainingNewQuota (3) -> 1 + 3 = 4
    expect(decks[0]?.dueCardsCount).toBe(5);
    expect(decks[1]?.dueCardsCount).toBe(4);

    // Garante execução em lote sem N+1 (apenas 2 queries agregadas no total para N baralhos)
    expect(mockPrisma.flashcard.groupBy).toHaveBeenCalledTimes(2);

    const groupByCalls = mockPrisma.flashcard.groupBy.mock.calls as unknown[][];
    const reviewGroupArgs = groupByCalls[0]?.[0] as {
      where: {
        fsrsData: {
          some: {
            due: { lte: Date };
            state: { in: CardState[] };
          };
        };
      };
    };

    expect(reviewGroupArgs.where.fsrsData.some.due.lte).toEqual(
      rolloverThreshold,
    );
    expect(reviewGroupArgs.where.fsrsData.some.state.in).toEqual(
      expect.arrayContaining([
        CardState.NEW,
        CardState.LEARNING,
        CardState.REVIEW,
        CardState.RELEARNING,
      ]),
    );
    expect(reviewGroupArgs.where.fsrsData.some.state.in).not.toContain(
      CardState.SUSPENDED,
    );
  });

  it('deve retornar dueCardsCount=0 em findById quando o teto diário for atingido ou não houver fila', async () => {
    // Caso 1: teto diário (6) já esgotado hoje -> força dueCardsCount = 0
    mockPrisma.reviewLog.groupBy
      .mockResolvedValueOnce([
        { flashcardId: 'c1' },
        { flashcardId: 'c2' },
        { flashcardId: 'c3' },
        { flashcardId: 'c4' },
        { flashcardId: 'c5' },
        { flashcardId: 'c6' },
      ])
      .mockResolvedValueOnce([]);
    mockPrisma.flashcard.groupBy
      .mockResolvedValueOnce([{ deckId: deckId1, _count: { _all: 2 } }])
      .mockResolvedValueOnce([{ deckId: deckId1, _count: { _all: 3 } }]);

    const saturatedDeck = await service.findById(deckId1, userId);
    expect(saturatedDeck.dueCardsCount).toBe(0);

    // Caso 2: teto disponível, mas zero revisões vencidas e zero novos
    mockPrisma.reviewLog.groupBy
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    mockPrisma.flashcard.groupBy
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const upToDateDeck = await service.findById(deckId1, userId);
    expect(upToDateDeck.dueCardsCount).toBe(0);
  });

  it('deve consumir a janela temporal personalizada (RN06) da DailyStudyPolicyService', async () => {
    const customStart = new Date('2026-11-27T03:30:00.000Z');
    const customEnd = new Date('2026-11-28T03:29:59.999Z');

    mockDailyStudyPolicy.evaluateForUser.mockResolvedValueOnce(
      makePolicyEvaluation({
        baseNewCardLimit: 20,
        effectiveNewCardLimit: 20,
        maxDailyReviews: 100,
        timezone: 'Europe/Lisbon',
        dailyRolloverTime: '03:30',
        todayBounds: { start: customStart, end: customEnd },
      }),
    );

    await service.findById(deckId1, userId);

    expect(mockDailyStudyPolicy.evaluateForUser).toHaveBeenCalledWith(userId);
    const groupByCalls = mockPrisma.flashcard.groupBy.mock.calls as unknown[][];
    const firstGroupByArgs = groupByCalls[0]?.[0] as {
      where: { fsrsData: { some: { due: { lte: Date } } } };
    };
    expect(firstGroupByArgs.where.fsrsData.some.due.lte).toEqual(customEnd);
  });

  it('deve zerar cota de novos e excluir CardState.NEW em dueCardsCount quando RN09/RN10 estiverem ativos (Caminho 1)', async () => {
    mockDailyStudyPolicy.evaluateForUser.mockResolvedValueOnce(
      makePolicyEvaluation({
        baseNewCardLimit: 20,
        effectiveNewCardLimit: 0,
        newCardsSuspended: true,
        isConsolidationDay: true,
        suspensionReason: NewCardsSuspensionReason.CONSOLIDATION_DAY,
        maxDailyReviews: 100,
      }),
    );

    mockPrisma.flashcard.groupBy.mockResolvedValueOnce([
      { deckId: deckId1, _count: { _all: 3 } },
    ]);

    const decks = await service.findMyDecks(userId);

    expect(decks[0]?.dueCardsCount).toBe(3);
    expect(decks[1]?.dueCardsCount).toBe(0);

    // Quando effectiveNewCardLimit = 0, não executa groupBy de cartões inéditos nem de estabilidade zero
    expect(mockPrisma.reviewLog.groupBy).toHaveBeenCalledTimes(1);
    expect(mockPrisma.flashcard.groupBy).toHaveBeenCalledTimes(1);

    const groupByCalls = mockPrisma.flashcard.groupBy.mock.calls as unknown[][];
    const reviewGroupArgs = groupByCalls[0]?.[0] as {
      where: {
        fsrsData: {
          some: { state: { in: CardState[] } };
        };
      };
    };
    expect(reviewGroupArgs.where.fsrsData.some.state.in).toEqual([
      CardState.LEARNING,
      CardState.REVIEW,
      CardState.RELEARNING,
    ]);
    expect(reviewGroupArgs.where.fsrsData.some.state.in).not.toContain(
      CardState.NEW,
    );
  });

  it('deve incluir baralhos arquivados do criador em findMyDecks com dueCardsCount=0 e filtrar grupo apenas nos ativos (RF02)', async () => {
    mockPrisma.deck.findMany.mockResolvedValueOnce([
      {
        id: deckId1,
        title: 'Baralho Ativo',
        isArchived: false,
        _count: { flashcards: 2 },
      },
      {
        id: deckId2,
        title: 'Baralho Arquivado',
        isArchived: true,
        _count: { flashcards: 5 },
      },
    ]);
    mockPrisma.flashcard.groupBy
      .mockResolvedValueOnce([{ deckId: deckId1, _count: { _all: 2 } }])
      .mockResolvedValueOnce([]);

    const decks = await service.findMyDecks(userId);

    expect(decks).toHaveLength(2);
    expect(decks[0]?.dueCardsCount).toBe(2);
    expect(decks[1]?.dueCardsCount).toBe(0);

    const findManyCalls = mockPrisma.deck.findMany.mock.calls as unknown[][];
    const findManyArgs = findManyCalls[0]?.[0] as {
      where: { OR: Array<{ creatorId?: string; isArchived?: boolean }> };
    };
    expect(findManyArgs.where.OR).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ creatorId: userId }),
        expect.objectContaining({ isArchived: false }),
      ]),
    );

    const groupByCalls = mockPrisma.flashcard.groupBy.mock.calls as unknown[][];
    const firstGroupByArgs = groupByCalls[0]?.[0] as {
      where: { deckId: { in: string[] } };
    };
    expect(firstGroupByArgs.where.deckId.in).toEqual([deckId1]);
  });

  it('deve permitir ao criador abrir baralho arquivado em findById com dueCardsCount=0 e limite defensivo take=1000 (RF02 / RNF04)', async () => {
    mockPrisma.deck.findFirst.mockResolvedValueOnce({
      id: deckId1,
      title: 'Baralho Arquivado',
      isArchived: true,
      creatorId: userId,
      flashcards: [],
      _count: { flashcards: 0 },
    });

    const deck = await service.findById(deckId1, userId);

    expect(deck.isArchived).toBe(true);
    expect(deck.dueCardsCount).toBe(0);
    expect(mockPrisma.flashcard.groupBy).not.toHaveBeenCalled();

    const findFirstCalls = mockPrisma.deck.findFirst.mock.calls as unknown[][];
    const findFirstArgs = findFirstCalls[0]?.[0] as {
      where: { OR: Array<{ creatorId?: string; isArchived?: boolean }> };
      include: { flashcards: { take: number } };
    };
    expect(findFirstArgs.where.OR).toEqual(
      expect.arrayContaining([
        { creatorId: userId },
        expect.objectContaining({ isArchived: false }),
      ]),
    );
    expect(findFirstArgs.include.flashcards.take).toBe(1000);
  });

  it('deve alternar isArchived em toggleArchive zerando dueCardsCount ao arquivar e recalculando ao desarquivar (RF02)', async () => {
    // 1. Arquivar (false -> true)
    mockPrisma.deck.findFirst.mockResolvedValueOnce({
      id: deckId1,
      creatorId: userId,
      isArchived: false,
    });
    mockPrisma.deck.update.mockResolvedValueOnce({
      id: deckId1,
      creatorId: userId,
      isArchived: true,
      _count: { flashcards: 3 },
    });

    const archivedDeck = await service.toggleArchive(deckId1, userId);
    expect(archivedDeck.isArchived).toBe(true);
    expect(archivedDeck.dueCardsCount).toBe(0);

    // 2. Desarquivar (true -> false)
    mockPrisma.deck.findFirst.mockResolvedValueOnce({
      id: deckId1,
      creatorId: userId,
      isArchived: true,
    });
    mockPrisma.deck.update.mockResolvedValueOnce({
      id: deckId1,
      creatorId: userId,
      isArchived: false,
      _count: { flashcards: 3 },
    });
    mockPrisma.flashcard.groupBy
      .mockResolvedValueOnce([{ deckId: deckId1, _count: { _all: 2 } }])
      .mockResolvedValueOnce([]);

    const unarchivedDeck = await service.toggleArchive(deckId1, userId);
    expect(unarchivedDeck.isArchived).toBe(false);
    expect(unarchivedDeck.dueCardsCount).toBe(2);
  });
});
