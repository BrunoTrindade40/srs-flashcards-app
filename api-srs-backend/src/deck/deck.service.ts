import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANONYMIZED_CONTENT_MARKERS,
  ENROLLMENT_STATUS,
} from '../common/constants/domain.constants';
import {
  DailyStudyPolicyService,
  getEligibleDueStates,
} from '../common/services/daily-study-policy.service';
import { CreateDeckInput } from './dto/create-deck.input';
import { UpdateDeckInput } from './dto/update-deck.input';

@Injectable()
export class DeckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly dailyStudyPolicyService: DailyStudyPolicyService,
  ) {}

  async findMyDecks(userId: string) {
    const decks = await this.prisma.deck.findMany({
      where: {
        OR: [
          {
            // RF02: o criador visualiza seus baralhos ativos e arquivados para poder gerenciá-los/desarquivá-los
            creatorId: userId,
            enrollments: {
              some: {
                userId: userId,
                status: ENROLLMENT_STATUS.ACTIVE,
              },
            },
          },
          {
            // Baralhos de terceiros (futura Fase 3) permanecem visíveis apenas enquanto ativos
            isArchived: false,
            enrollments: {
              some: {
                userId: userId,
                status: ENROLLMENT_STATUS.ACTIVE,
              },
            },
          },
        ],
      },
      include: {
        _count: {
          select: {
            flashcards: {
              where: {
                frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
              },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    // Calcula fila do dia apenas para baralhos ativos; baralhos arquivados sempre têm 0 cartões elegíveis
    const activeDeckIds = decks
      .filter((deck) => !deck.isArchived)
      .map((deck) => deck.id);
    const dueCounts = await this.computeDueCountsByDeck(userId, activeDeckIds);

    return decks.map((deck) => ({
      ...deck,
      dueCardsCount: deck.isArchived ? 0 : (dueCounts.get(deck.id) ?? 0),
    }));
  }

  async findById(id: string, userId: string) {
    const deck = await this.prisma.deck.findFirst({
      where: {
        id,
        OR: [
          // RF02: permite ao criador abrir baralhos arquivados para gerenciar/desarquivar
          { creatorId: userId },
          {
            isArchived: false,
            OR: [
              {
                enrollments: {
                  some: { userId, status: ENROLLMENT_STATUS.ACTIVE },
                },
              },
              { isPublic: true },
            ],
          },
        ],
      },
      include: {
        flashcards: {
          where: { frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] } },
          orderBy: { createdAt: 'desc' },
          // RNF04 (Opção A): limite defensivo alinhado a FlashcardService.getFlashcardsByDeck
          take: 1000,
        },
        _count: {
          select: {
            flashcards: {
              where: {
                frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
              },
            },
          },
        },
      },
    });

    if (!deck) {
      throw new NotFoundException(
        'Baralho não encontrado, privado ou acesso negado.',
      );
    }

    const dueCounts = deck.isArchived
      ? new Map<string, number>()
      : await this.computeDueCountsByDeck(userId, [deck.id]);
    return {
      ...deck,
      dueCardsCount: deck.isArchived ? 0 : (dueCounts.get(deck.id) ?? 0),
    };
  }

  async create(data: CreateDeckInput, userId: string) {
    const createdDeck = await this.prisma.deck.create({
      data: {
        ...data,
        creatorId: userId,
        enrollments: {
          create: {
            userId,
            status: 'ACTIVE',
          },
        },
      },
      include: {
        _count: {
          select: {
            flashcards: {
              where: {
                frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
              },
            },
          },
        },
      },
    });

    return {
      ...createdDeck,
      dueCardsCount: 0,
    };
  }

  /**
   * Refatorado: Remove a lógica destrutiva de anonimização.
   * Apenas executa atualizações léxicas e de metadados simples (SRP).
   */
  async update(data: UpdateDeckInput, userId: string) {
    const deck = await this.findById(data.id, userId);

    if (deck.creatorId !== userId) {
      throw new ForbiddenException(
        'Acesso Negado: Apenas o criador pode alterar o baralho.',
      );
    }

    const { id, ...updateData } = data;
    const payload: Prisma.DeckUpdateInput = { ...updateData };

    const updatedDeck = await this.prisma.deck.update({
      where: { id },
      data: payload,
      include: {
        _count: {
          select: {
            flashcards: {
              where: {
                frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
              },
            },
          },
        },
      },
    });

    return {
      ...updatedDeck,
      dueCardsCount: deck.dueCardsCount,
    };
  }

  /**
   * NOVO: Método dedicado exclusivamente para a inversão do estado lógico de Arquivamento.
   * Não afeta o conteúdo dos Flashcards ou a telemetria do FSRS.
   */
  async toggleArchive(deckId: string, userId: string) {
    // Zero Trust: Ignora o 'isArchived' false no findFirst para encontrar mesmo os arquivados
    const deck = await this.prisma.deck.findFirst({
      where: { id: deckId, creatorId: userId },
    });

    if (!deck) {
      throw new ForbiddenException(
        'Baralho não encontrado ou você não possui direitos de autor para arquivá-lo.',
      );
    }

    const updatedDeck = await this.prisma.deck.update({
      where: { id: deckId },
      data: { isArchived: !deck.isArchived },
      include: {
        _count: {
          select: {
            flashcards: {
              where: {
                frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
              },
            },
          },
        },
      },
    });

    const dueCardsCount = updatedDeck.isArchived
      ? 0
      : await this.countDueFlashcards(userId, deckId);

    return {
      ...updatedDeck,
      dueCardsCount,
    };
  }

  async remove(id: string, userId: string): Promise<boolean> {
    // Usamos findFirst direto para contornar o bloqueio de "isArchived: false" no findById
    const deck = await this.prisma.deck.findFirst({
      where: { id, creatorId: userId },
    });

    if (!deck) {
      throw new ForbiddenException(
        'Acesso Negado: Baralho inexistente ou permissão insuficiente.',
      );
    }

    await this.prisma.deck.delete({ where: { id } });
    return true;
  }

  async countFlashcards(deckId: string): Promise<number> {
    return this.prisma.flashcard.count({
      where: {
        deckId,
        frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
      },
    });
  }

  /**
   * Calcula a quantidade de flashcards elegíveis hoje para um único baralho,
   * espelhando integralmente a política SSOT de `StudyService.dueFlashcards` (RN01/RN06/RN07).
   */
  async countDueFlashcards(userId: string, deckId: string): Promise<number> {
    const dueCounts = await this.computeDueCountsByDeck(userId, [deckId]);
    return dueCounts.get(deckId) ?? 0;
  }

  /**
   * Calcula `dueCardsCount` em lote para N baralhos usando consultas agregadas em paralelo,
   * evitando N+1 queries no Dashboard e mantendo consistência estrita com `StudyService.dueFlashcards`
   * (RN01 / RN06 / RN07 / RN09 / RN10).
   */
  private async computeDueCountsByDeck(
    userId: string,
    deckIds: string[],
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (deckIds.length === 0) {
      return result;
    }

    // SSOT: consome o mesmo cálculo de política diária usado por `StudyService.dueFlashcards`.
    const policy = await this.dailyStudyPolicyService.evaluateForUser(userId);
    const { start: todayStart, end: rolloverThreshold } = policy.todayBounds;
    const eligibleDueStates = getEligibleDueStates(policy.newCardsSuspended);
    const canIntroduceNewCards = policy.effectiveNewCardLimit > 0;

    const [
      distinctCardsReviewedToday,
      newCardsIntroducedToday,
      dueReviewsByDeck,
      newCardsByDeck,
    ] = await Promise.all([
      this.prisma.reviewLog.groupBy({
        by: ['flashcardId'],
        where: { userId, createdAt: { gte: todayStart } },
      }),
      canIntroduceNewCards
        ? this.prisma.reviewLog.groupBy({
            by: ['flashcardId'],
            where: {
              userId,
              createdAt: { gte: todayStart },
              stabilityBefore: 0,
            },
          })
        : Promise.resolve([]),
      this.prisma.flashcard.groupBy({
        by: ['deckId'],
        where: {
          deckId: { in: deckIds },
          frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
          isPublished: true,
          fsrsData: {
            some: {
              userId,
              due: { lte: rolloverThreshold },
              state: {
                in: eligibleDueStates,
              },
            },
          },
        },
        _count: { _all: true },
      }),
      canIntroduceNewCards
        ? this.prisma.flashcard.groupBy({
            by: ['deckId'],
            where: {
              deckId: { in: deckIds },
              frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
              isPublished: true,
              fsrsData: { none: { userId } },
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);

    const remainingTotalQuota = Math.max(
      0,
      policy.maxDailyReviews - distinctCardsReviewedToday.length,
    );
    const remainingNewQuota = Math.max(
      0,
      policy.effectiveNewCardLimit - newCardsIntroducedToday.length,
    );

    const dueReviewMap = new Map<string, number>();
    for (const row of dueReviewsByDeck) {
      dueReviewMap.set(row.deckId, row._count._all);
    }

    const newCardMap = new Map<string, number>();
    for (const row of newCardsByDeck) {
      newCardMap.set(row.deckId, row._count._all);
    }

    for (const deckId of deckIds) {
      if (remainingTotalQuota === 0) {
        result.set(deckId, 0);
        continue;
      }

      const eligibleReviews = Math.min(
        dueReviewMap.get(deckId) ?? 0,
        remainingTotalQuota,
      );
      const remainingAfterReviews = Math.max(
        0,
        remainingTotalQuota - eligibleReviews,
      );
      const eligibleNew = Math.min(
        newCardMap.get(deckId) ?? 0,
        remainingAfterReviews,
        remainingNewQuota,
      );

      result.set(deckId, eligibleReviews + eligibleNew);
    }

    return result;
  }

  async enrollInDeck(deckId: string, userId: string): Promise<boolean> {
    const deck = await this.prisma.deck.findUnique({
      where: { id: deckId },
      select: { isArchived: true, isPublic: true, creatorId: true },
    });

    if (!deck || deck.isArchived) {
      throw new NotFoundException('Baralho não encontrado ou indisponível.');
    }

    if (!deck.isPublic && deck.creatorId !== userId) {
      throw new ForbiddenException(
        'Este baralho é privado e pertence a outro autor.',
      );
    }

    await this.prisma.enrollment.upsert({
      where: {
        userId_deckId: { userId, deckId },
      },
      update: {
        status: 'ACTIVE',
      },
      create: {
        userId,
        deckId,
        status: 'ACTIVE',
      },
    });

    return true;
  }

  async unenrollFromDeck(deckId: string, userId: string): Promise<boolean> {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_deckId: { userId, deckId } },
    });

    if (!enrollment) {
      throw new NotFoundException('Matrícula não encontrada.');
    }

    await this.prisma.enrollment.update({
      where: { userId_deckId: { userId, deckId } },
      data: { status: ENROLLMENT_STATUS.DROPPED },
    });

    return true;
  }
}
