import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { CardState } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANONYMIZED_PAYLOAD,
  GEMINI_FLASHCARD_MODEL,
  LGPD_ANONYMIZED_CONTENT,
} from '../common/constants/domain.constants';
import { FlashcardService } from './flashcard.service';

describe('FlashcardService (Batch IA, UC16 & Leech RN07)', () => {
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
    cardFSRSData: {
      findUnique: jest.Mock;
      updateMany: jest.Mock;
      deleteMany: jest.Mock;
    };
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
        findUnique: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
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

  it('deve reativar automaticamente um cartão SUSPENDED para NEW quando Frente ou Verso forem editados (RN07)', async () => {
    mockPrisma.flashcard.findUnique.mockResolvedValueOnce({
      id: cardId,
      deckId,
      frontContent: 'Pergunta confusa antiga',
      backContent: 'Resposta antiga',
      aiModelSource: null,
      isEditedAfterAi: false,
      deck: { creatorId: userId, isArchived: false },
    });

    mockPrisma.flashcard.update.mockResolvedValueOnce({
      id: cardId,
      frontContent: 'Pergunta reformulada com clareza',
      backContent: 'Resposta antiga',
    });

    // Simula cartão suspenso por excesso de lapsos (Leech Protection)
    mockPrisma.cardFSRSData.findUnique.mockResolvedValueOnce({
      state: CardState.SUSPENDED,
    });

    await service.updateFlashcard(userId, {
      id: cardId,
      frontContent: 'Pergunta reformulada com clareza',
      // Mesmo se o cliente enviar resetProgress=false, a reativação de Leech é obrigatória
      resetProgress: false,
    });

    expect(mockPrisma.cardFSRSData.findUnique).toHaveBeenCalledWith({
      where: {
        flashcardId_userId: {
          flashcardId: cardId,
          userId,
        },
      },
      select: { state: true },
    });

    expect(mockPrisma.cardFSRSData.updateMany).toHaveBeenCalledTimes(1);
    const fsrsUpdateCalls = mockPrisma.cardFSRSData.updateMany.mock
      .calls as unknown[][];
    const fsrsUpdateArgs = fsrsUpdateCalls[0]?.[0] as {
      where: { flashcardId: string; userId: string };
      data: {
        stability: number;
        difficulty: number;
        elapsedDays: number;
        scheduledDays: number;
        reps: number;
        lapses: number;
        learningSteps: number;
        state: CardState;
        lastReview: null;
        due: Date;
      };
    };

    expect(fsrsUpdateArgs.where).toEqual({ flashcardId: cardId, userId });
    expect(fsrsUpdateArgs.data.state).toBe(CardState.NEW);
    expect(fsrsUpdateArgs.data.lapses).toBe(0);
    expect(fsrsUpdateArgs.data.learningSteps).toBe(0);
    expect(fsrsUpdateArgs.data.stability).toBe(0);
    expect(fsrsUpdateArgs.data.difficulty).toBe(0);
    expect(fsrsUpdateArgs.data.reps).toBe(0);
    expect(fsrsUpdateArgs.data.lastReview).toBeNull();
    expect(fsrsUpdateArgs.data.due).toBeInstanceOf(Date);
  });

  it('não deve reativar cartão SUSPENDED quando apenas o sourceContext for alterado com resetProgress=false', async () => {
    mockPrisma.flashcard.findUnique.mockResolvedValueOnce({
      id: cardId,
      deckId,
      frontContent: 'Pergunta original',
      backContent: 'Resposta original',
      sourceContext: 'Capítulo 1',
      aiModelSource: null,
      isEditedAfterAi: false,
      deck: { creatorId: userId, isArchived: false },
    });

    mockPrisma.flashcard.update.mockResolvedValueOnce({
      id: cardId,
      frontContent: 'Pergunta original',
      backContent: 'Resposta original',
      sourceContext: 'Capítulo 2',
    });

    await service.updateFlashcard(userId, {
      id: cardId,
      sourceContext: 'Capítulo 2',
      resetProgress: false,
    });

    expect(mockPrisma.cardFSRSData.findUnique).not.toHaveBeenCalled();
    expect(mockPrisma.cardFSRSData.updateMany).not.toHaveBeenCalled();
  });

  it('deve marcar isPublished=false ao anonimizar flashcard e bloquear edição com LGPD_ANONYMIZED_CONTENT', async () => {
    mockPrisma.flashcard.findUnique.mockResolvedValueOnce({
      id: cardId,
      deckId,
      frontContent: 'Pergunta pessoal',
      backContent: 'Resposta pessoal',
      deck: { creatorId: userId, isArchived: false },
    });
    mockPrisma.flashcard.update.mockResolvedValueOnce({
      id: cardId,
      frontContent: ANONYMIZED_PAYLOAD,
      backContent: ANONYMIZED_PAYLOAD,
      isPublished: false,
    });

    const anonymized = await service.anonymizeFlashcard(userId, cardId);
    expect(anonymized.isPublished).toBe(false);
    expect(mockPrisma.flashcard.update).toHaveBeenCalledWith({
      where: { id: cardId },
      data: {
        frontContent: ANONYMIZED_PAYLOAD,
        backContent: ANONYMIZED_PAYLOAD,
        sourceContext: null,
        imageUrl: null,
        audioUrl: null,
        isPublished: false,
      },
    });

    mockPrisma.flashcard.findUnique.mockResolvedValueOnce({
      id: cardId,
      deckId,
      frontContent: LGPD_ANONYMIZED_CONTENT,
      backContent: LGPD_ANONYMIZED_CONTENT,
      deck: { creatorId: userId, isArchived: false },
    });

    await expect(
      service.updateFlashcard(userId, {
        id: cardId,
        frontContent: 'Tentativa de editar dado LGPD',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
