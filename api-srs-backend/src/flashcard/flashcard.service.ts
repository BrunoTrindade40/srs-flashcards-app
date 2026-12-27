import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Flashcard as PrismaFlashcard, CardState } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANONYMIZED_CONTENT_MARKERS,
  ANONYMIZED_PAYLOAD,
} from '../common/constants/domain.constants';
import { CreateFlashcardInput } from './dto/create-flashcard.input';
import { CreateFlashcardsBatchInput } from './dto/create-flashcards-batch.input';
import { UpdateFlashcardInput } from './dto/update-flashcard.input';

@Injectable()
export class FlashcardService {
  constructor(private readonly prisma: PrismaService) {}

  async createFlashcard(
    userId: string,
    data: CreateFlashcardInput,
  ): Promise<PrismaFlashcard> {
    const deck = await this.prisma.deck.findUnique({
      where: { id: data.deckId },
      select: { creatorId: true, isArchived: true },
    });

    if (!deck) throw new NotFoundException('Deck não encontrado.');
    if (deck.creatorId !== userId || deck.isArchived) {
      throw new ForbiddenException(
        'Acesso negado. Você não é o proprietário ou o baralho foi excluído.',
      );
    }

    const { deckId, isEditedAfterAi, aiModelSource, ...cardData } = data;

    return this.prisma.flashcard.create({
      data: {
        ...cardData,
        deckId: deckId,
        isEditedAfterAi: isEditedAfterAi ?? false,
        aiModelSource: aiModelSource ?? null,
      },
    });
  }

  async createFlashcardsBatch(
    userId: string,
    data: CreateFlashcardsBatchInput,
  ): Promise<PrismaFlashcard[]> {
    const { deckId, cards } = data;

    const deck = await this.prisma.deck.findUnique({
      where: { id: deckId },
      select: { creatorId: true, isArchived: true },
    });

    if (!deck) throw new NotFoundException('Deck não encontrado.');
    if (deck.creatorId !== userId || deck.isArchived) {
      throw new ForbiddenException(
        'Acesso negado. Você não é o proprietário ou o baralho foi excluído.',
      );
    }

    return this.prisma.$transaction(
      cards.map((card) =>
        this.prisma.flashcard.create({
          data: {
            deckId,
            frontContent: card.frontContent.trim(),
            backContent: card.backContent.trim(),
            sourceContext: card.sourceContext?.trim()
              ? card.sourceContext.trim()
              : null,
            isEditedAfterAi: card.isEditedAfterAi ?? false,
            aiModelSource: card.aiModelSource?.trim()
              ? card.aiModelSource.trim()
              : null,
          },
        }),
      ),
    );
  }

  async getFlashcardsByDeck(
    userId: string,
    deckId: string,
  ): Promise<PrismaFlashcard[]> {
    const deck = await this.prisma.deck.findUnique({
      where: { id: deckId },
      select: { creatorId: true },
    });

    if (!deck || deck.creatorId !== userId) {
      throw new ForbiddenException('Acesso negado ao Deck.');
    }

    return this.prisma.flashcard.findMany({
      where: {
        deckId,
        frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
      },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });
  }

  async updateFlashcard(
    userId: string,
    data: UpdateFlashcardInput,
  ): Promise<PrismaFlashcard> {
    const existingCard = await this.prisma.flashcard.findUnique({
      where: { id: data.id },
      include: { deck: true },
    });

    if (
      !existingCard ||
      existingCard.deck.creatorId !== userId ||
      existingCard.deck.isArchived
    ) {
      throw new ForbiddenException(
        'Flashcard não encontrado, acesso negado ou baralho excluído.',
      );
    }

    if (
      ANONYMIZED_CONTENT_MARKERS.some(
        (marker) => marker === existingCard.frontContent,
      )
    ) {
      throw new ForbiddenException(
        'Não é possível modificar um flashcard submetido à anonimização.',
      );
    }

    const { id, resetProgress, ...updateData } = data;

    const hasContentChanged =
      (updateData.frontContent !== undefined &&
        updateData.frontContent !== existingCard.frontContent) ||
      (updateData.backContent !== undefined &&
        updateData.backContent !== existingCard.backContent);

    // UC16: Se o cartão foi gerado por IA e sofreu edição posterior, preserva/ativa a flag
    const resolvedIsEditedAfterAi =
      existingCard.aiModelSource !== null && hasContentChanged
        ? true
        : (updateData.isEditedAfterAi ?? existingCard.isEditedAfterAi);

    // 1. Transação Atômica: Modifica o texto e garante reativação de Leech / reset (RN02 + RN07)
    return this.prisma.$transaction(async (tx) => {
      const updatedCard = await tx.flashcard.update({
        where: { id },
        data: {
          ...updateData,
          isEditedAfterAi: resolvedIsEditedAfterAi,
        },
      });

      // 2. RN07 (Leech Protection): Se o estudante reformulou Frente ou Verso de um cartão
      // suspenso por excesso de falhas, forçamos a reativação automática para CardState.NEW
      // mesmo que resetProgress tenha sido enviado como false — evitando que o cartão
      // permaneça preso em SUSPENDED após ser corrigido.
      let shouldResetFsrs = Boolean(resetProgress);
      if (!shouldResetFsrs && hasContentChanged) {
        const currentFsrs = await tx.cardFSRSData.findUnique({
          where: {
            flashcardId_userId: {
              flashcardId: id,
              userId,
            },
          },
          select: { state: true },
        });

        if (currentFsrs?.state === CardState.SUSPENDED) {
          shouldResetFsrs = true;
        }
      }

      // 3. RN02 / RN07: Reinicia métricas estocásticas para CardState.NEW e zera lapsos/pesos
      // garantindo que o cartão retorne imediatamente à fila sem contaminar o modelo FSRS-6.
      if (shouldResetFsrs) {
        await tx.cardFSRSData.updateMany({
          where: {
            flashcardId: id,
            userId: userId,
          },
          data: {
            stability: 0,
            difficulty: 0,
            elapsedDays: 0,
            scheduledDays: 0,
            reps: 0,
            lapses: 0,
            learningSteps: 0,
            state: CardState.NEW, // Retorna ao estado primordial reconhecido pelo ts-fsrs
            lastReview: null,
            due: new Date(), // Enfileira instantaneamente para reaprendizado
          },
        });
      }

      return updatedCard;
    });
  }

  async anonymizeFlashcard(
    userId: string,
    id: string,
  ): Promise<PrismaFlashcard> {
    const flashcard = await this.prisma.flashcard.findUnique({
      where: { id },
      include: { deck: true },
    });

    if (
      !flashcard ||
      flashcard.deck.creatorId !== userId ||
      flashcard.deck.isArchived
    ) {
      throw new NotFoundException(
        'Flashcard não encontrado, acesso negado ou baralho já excluído.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.cardFSRSData.deleteMany({
        where: { flashcardId: id },
      });

      return tx.flashcard.update({
        where: { id },
        data: {
          frontContent: ANONYMIZED_PAYLOAD,
          backContent: ANONYMIZED_PAYLOAD,
          sourceContext: null,
          imageUrl: null,
          audioUrl: null,
          isPublished: false,
        },
      });
    });
  }
}
