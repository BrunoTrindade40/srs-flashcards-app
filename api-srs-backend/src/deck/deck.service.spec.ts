import { CardState } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RolloverService } from '../common/services/rollover.service';
import { DeckService } from './deck.service';

describe('DeckService — Cálculo de dueCardsCount em lote (SSOT / RN01 / RN06 / RN07)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const deckId1 = '22222222-2222-4222-8222-222222222222';
  const deckId2 = '33333333-3333-4333-8333-333333333333';
  const todayStart = new Date('2026-11-27T07:00:00.000Z');
  const rolloverThreshold = new Date('2026-11-28T06:59:59.999Z');

  let mockPrisma: {
    deck: { findMany: jest.Mock; findFirst: jest.Mock };
    user: { findUnique: jest.Mock };
    reviewLog: { groupBy: jest.Mock };
    flashcard: { groupBy: jest.Mock };
  };
  let mockRollover: { getStudyDayBounds: jest.Mock };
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
      },
      user: {
        findUnique: jest.fn().mockResolvedValue({
          dailyNewCardLimit: 4,
          maxDailyReviews: 6,
          timezone: 'America/Sao_Paulo',
          dailyRolloverTime: '04:00',
        }),
      },
      reviewLog: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
      flashcard: {
        groupBy: jest.fn().mockResolvedValue([]),
      },
    };

    mockRollover = {
      getStudyDayBounds: jest.fn().mockReturnValue({
        start: todayStart,
        end: rolloverThreshold,
      }),
    };

    service = new DeckService(
      mockPrisma as unknown as PrismaService,
      mockRollover as unknown as RolloverService,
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

  it('deve repassar timezone e dailyRolloverTime personalizados do usuário ao RolloverService (RN06)', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      dailyNewCardLimit: 20,
      maxDailyReviews: 100,
      timezone: 'Europe/Lisbon',
      dailyRolloverTime: '03:30',
    });

    await service.findById(deckId1, userId);

    expect(mockRollover.getStudyDayBounds).toHaveBeenCalledWith(
      'Europe/Lisbon',
      '03:30',
    );
  });
});
