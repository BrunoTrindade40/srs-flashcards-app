import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { GEMINI_FLASHCARD_MODEL } from '../common/constants/domain.constants';
import { FlashcardService } from './flashcard.service';

describe('FlashcardService (Batch IA & UC16)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const deckId = '22222222-2222-4222-8222-222222222222';
  const cardId = '33333333-3333-4333-8333-333333333333';

  let mockPrisma: {
    deck: { findUnique: jest.Mock };
    flashcard: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    cardFSRSData: { updateMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: FlashcardService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      deck: {
        findUnique: jest.fn().mockResolvedValue({
          creatorId: userId,
          isArchived: false,
        }),
      },
      flashcard: {
        create: jest.fn((args: { data: Record<string, unknown> }) => ({
          id: cardId,
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
          isPublished: true,
          imageUrl: null,
          audioUrl: null,
        })),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      cardFSRSData: {
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (arg: unknown) => {
        if (Array.isArray(arg)) {
          return Promise.all(arg);
        }
        if (typeof arg === 'function') {
          return (arg as (tx: typeof mockPrisma) => Promise<unknown>)(
            mockPrisma,
          );
        }
        return arg;
      }),
    };

    service = new FlashcardService(mockPrisma as unknown as PrismaService);
  });

  it('deve persistir rascunhos curados em lote preservando aiModelSource e isEditedAfterAi', async () => {
    const created = await service.createFlashcardsBatch(userId, {
      deckId,
      cards: [
        {
          frontContent: '  O que é FSRS?  ',
          backContent: 'Free Spaced Repetition Scheduler.',
          sourceContext: 'TCC - Cap. 1',
          aiModelSource: GEMINI_FLASHCARD_MODEL,
          isEditedAfterAi: false,
        },
        {
          frontContent: 'O que é Active Recall?',
          backContent: 'Recuperação ativa da memória antes de ver a resposta.',
          aiModelSource: GEMINI_FLASHCARD_MODEL,
          isEditedAfterAi: true,
        },
      ],
    });

    expect(created).toHaveLength(2);
    expect(mockPrisma.flashcard.create).toHaveBeenCalledTimes(2);
    expect(mockPrisma.flashcard.create).toHaveBeenNthCalledWith(1, {
      data: {
        deckId,
        frontContent: 'O que é FSRS?',
        backContent: 'Free Spaced Repetition Scheduler.',
        sourceContext: 'TCC - Cap. 1',
        isEditedAfterAi: false,
        aiModelSource: GEMINI_FLASHCARD_MODEL,
      },
    });
    expect(mockPrisma.flashcard.create).toHaveBeenNthCalledWith(2, {
      data: {
        deckId,
        frontContent: 'O que é Active Recall?',
        backContent: 'Recuperação ativa da memória antes de ver a resposta.',
        sourceContext: null,
        isEditedAfterAi: true,
        aiModelSource: GEMINI_FLASHCARD_MODEL,
      },
    });
  });

  it('deve lançar NotFoundException se o deck não existir no salvamento em lote', async () => {
    mockPrisma.deck.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.createFlashcardsBatch(userId, {
        deckId,
        cards: [{ frontContent: 'Pergunta', backContent: 'Resposta' }],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('deve bloquear criação em lote em deck arquivado ou de outro usuário', async () => {
    mockPrisma.deck.findUnique.mockResolvedValueOnce({
      creatorId: userId,
      isArchived: true,
    });

    await expect(
      service.createFlashcardsBatch(userId, {
        deckId,
        cards: [{ frontContent: 'Pergunta', backContent: 'Resposta' }],
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('deve marcar isEditedAfterAi=true automaticamente ao editar conteúdo de cartão gerado por IA (UC16)', async () => {
    mockPrisma.flashcard.findUnique.mockResolvedValueOnce({
      id: cardId,
      deckId,
      frontContent: 'Pergunta original IA',
      backContent: 'Resposta original IA',
      aiModelSource: GEMINI_FLASHCARD_MODEL,
      isEditedAfterAi: false,
      deck: { creatorId: userId, isArchived: false },
    });

    mockPrisma.flashcard.update.mockResolvedValueOnce({
      id: cardId,
      frontContent: 'Pergunta revisada pelo aluno',
      backContent: 'Resposta original IA',
      aiModelSource: GEMINI_FLASHCARD_MODEL,
      isEditedAfterAi: true,
    });

    await service.updateFlashcard(userId, {
      id: cardId,
      frontContent: 'Pergunta revisada pelo aluno',
      resetProgress: false,
    });

    expect(mockPrisma.flashcard.update).toHaveBeenCalledTimes(1);
    const updateCalls = mockPrisma.flashcard.update.mock.calls as unknown[][];
    const updateCallArgs = updateCalls[0]?.[0] as {
      where: { id: string };
      data: { frontContent: string; isEditedAfterAi: boolean };
    };
    expect(updateCallArgs.where).toEqual({ id: cardId });
    expect(updateCallArgs.data.frontContent).toBe(
      'Pergunta revisada pelo aluno',
    );
    expect(updateCallArgs.data.isEditedAfterAi).toBe(true);
  });
});
