import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import {
  Flashcard as PrismaFlashcard,
  CardFSRSData,
  CardState,
  Prisma,
} from '@prisma/client';
import {
  createEmptyCard,
  FSRS,
  Card as FSRSCard,
  Grade,
  Rating,
  RecordLogItem,
} from 'ts-fsrs';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANONYMIZED_CONTENT_MARKERS,
  CHAOS_QUEUE_LIMITS,
  DEFAULT_ROLLOVER_TIME,
  DEFAULT_TIMEZONE,
  ENROLLMENT_STATUS,
} from '../common/constants/domain.constants';
import {
  buildChaosQueueWhere,
  DailyStudyPolicyService,
  getEligibleDueStates,
} from '../common/services/daily-study-policy.service';
import { RolloverService } from '../common/services/rollover.service';
import { toCardState, toFsrsState } from './models/card-state.mapper';
import { DailyStudyPolicy } from './models/daily-study-policy.model';
import { ReviewResult } from './models/review-result.model';
import { StudyMode } from './models/study-mode.enum';
import {
  classifyFocusWindowBand,
  computeEffectiveMultiplier,
} from './study-analytics.helpers';
import { StudyAnalyticsService } from './study-analytics.service';

// Base Canônica §2: Interfaces estruturais eliminam completamente uso de `any`
interface StreakDataPayload {
  isFirstStudyOfDay: boolean;
  current: number;
  longest: number;
}

interface StreakUserRecord {
  currentStreak: number;
  longestStreak: number;
}

// -----------------------------------------------------------------------------
// FUNÇÕES PURAS (Stateless) - Isolamento de Domínio e Otimização de Memória
// -----------------------------------------------------------------------------

const shuffleArray = <T>(array: T[]): T[] => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};

const RATING_XP_MAP: Record<number, number> = {
  1: 3,
  2: 5,
  3: 10,
  4: 15,
};

/**
 * Type Guard estrito para validar pesos FSRS-6 persistidos como JSON no PostgreSQL,
 * impedindo coerções inseguras ou `any` na instanciação do modelo estocástico (Base Canônica §2).
 */
const isNumberArray = (
  value: Prisma.JsonValue | null | undefined,
): value is number[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((item): item is number => typeof item === 'number');

/**
 * Converte a nota numérica (1..4) da API GraphQL para o enum Grade tipado do ts-fsrs,
 * dispensando type assertions (`as Grade`) e garantindo validação determinística na fronteira.
 */
const toFsrsGrade = (rating: number): Grade => {
  switch (rating) {
    case 1:
      return Rating.Again;
    case 2:
      return Rating.Hard;
    case 3:
      return Rating.Good;
    case 4:
      return Rating.Easy;
    default:
      throw new ForbiddenException(
        'Avaliação inválida. Use 1 (Again) a 4 (Easy).',
      );
  }
};

const computeNextFsrsState = (
  grade: Grade,
  fsrsDataRecord: CardFSRSData | null,
  fsrsWeights: Prisma.JsonValue | null | undefined,
): RecordLogItem => {
  // Usa pesos FSRS-6 customizados quando válidos no JSON; caso contrário usa os pesos padrão
  const activeFsrs = isNumberArray(fsrsWeights)
    ? new FSRS({ w: fsrsWeights })
    : new FSRS({});

  const now = new Date();

  const currentFsrsCard: FSRSCard = !fsrsDataRecord
    ? createEmptyCard(now)
    : {
        due: fsrsDataRecord.due,
        stability: fsrsDataRecord.stability,
        difficulty: fsrsDataRecord.difficulty,
        elapsed_days: fsrsDataRecord.elapsedDays,
        scheduled_days: fsrsDataRecord.scheduledDays,
        reps: fsrsDataRecord.reps,
        lapses: fsrsDataRecord.lapses,
        state: toFsrsState(fsrsDataRecord.state), // CardState -> State (0-3)
        last_review: fsrsDataRecord.lastReview ?? undefined,
        // Restaura o passo atual de aprendizagem/reaprendizagem persistido no banco (FSRS-6)
        // para que o ts-fsrs avance corretamente de LEARNING (step 0 -> step 1 -> REVIEW).
        learning_steps: fsrsDataRecord.learningSteps,
      };

  return activeFsrs.next(currentFsrsCard, now, grade);
};

// -----------------------------------------------------------------------------
// SERVIÇO PRINCIPAL - Focado em Orquestração e Transações (SRP)
// -----------------------------------------------------------------------------

@Injectable()
export class StudyService {
  // 🔴 CRÍTICO CORRIGIDO: Fonte Única da Verdade para RN07 (Leech Protection)
  private readonly LEECH_THRESHOLD = 8;
  private readonly SUSPENDED_DUE_DATE = new Date('2099-12-31T23:59:59.999Z');

  constructor(
    private readonly prisma: PrismaService,
    private readonly rolloverService: RolloverService,
    private readonly dailyStudyPolicyService: DailyStudyPolicyService,
    private readonly studyAnalyticsService: StudyAnalyticsService,
  ) {}

  /**
   * RF09 + RN09 + RN10: Retorna a política diária SSOT de carga cognitiva do estudante,
   * incluindo o motivo de eventual suspensão de cartões novos e a contagem elegível do Modo Chaos.
   */
  async getDailyStudyPolicy(userId: string): Promise<DailyStudyPolicy> {
    const evaluation = await this.dailyStudyPolicyService.evaluateForUser(
      userId,
      { includeChaosCount: true },
    );

    return {
      baseNewCardLimit: evaluation.baseNewCardLimit,
      effectiveNewCardLimit: evaluation.effectiveNewCardLimit,
      newCardsSuspended: evaluation.newCardsSuspended,
      isConsolidationDay: evaluation.isConsolidationDay,
      fatiguedYesterday: evaluation.fatiguedYesterday,
      yesterdayReviewCount: evaluation.yesterdayReviewCount,
      yesterdayFatiguedCount: evaluation.yesterdayFatiguedCount,
      yesterdayErrorRatePercent: evaluation.yesterdayErrorRatePercent,
      suspensionReason: evaluation.suspensionReason,
      chaosDueCount: evaluation.chaosDueCount,
    };
  }

  /**
   * RF04 + RN01 + RN09 + RN10: Construção rigorosa da Fila de Estudos diária.
   *
   * Explicação didática da ordem de prioridade (RN01 — Daily Capping):
   * 1) Delegamos a leitura do ciclo lógico (`RN06`) e a avaliação de suspensão (`RN09`/`RN10`)
   *    ao `DailyStudyPolicyService` (SSOT idêntico ao do `DeckService`).
   * 2) Contamos quantos cartões distintos o aluno já revisou hoje para saber quanto ainda cabe no teto diário (`maxDailyReviews`).
   * 3) Buscamos primeiro os cartões com revisão pendente (`due <= rolloverThreshold`), ordenados do mais atrasado para o mais recente (`due: asc`),
   *    incluindo `REVIEW` e respeitando o Caminho 1 (exclui `CardState.NEW` quando `newCardsSuspended = true`).
   * 4) Apenas se ainda sobrar espaço no teto diário e na cota efetiva de novos (`effectiveNewCardLimit`), buscamos cartões inéditos.
   * 5) Por fim, embaralhamos a seleção final (Interleaving) para evitar memorização pela ordem fixa dos cartões.
   */
  async dueFlashcards(
    userId: string,
    deckId: string,
  ): Promise<PrismaFlashcard[]> {
    await this.validateEnrollmentAccess(userId, deckId);

    const policy = await this.dailyStudyPolicyService.evaluateForUser(userId);
    const { start: todayStart, end: rolloverThreshold } = policy.todayBounds;

    // Consultamos em paralelo (Promise.all) os contadores de atividade do dia lógico atual.
    // Quando `effectiveNewCardLimit === 0` (RN09/RN10), evitamos o `groupBy` extra de novos.
    const [distinctCardsReviewedToday, newCardsIntroducedToday] =
      await Promise.all([
        this.prisma.reviewLog.groupBy({
          by: ['flashcardId'],
          where: { userId, createdAt: { gte: todayStart } },
        }),
        policy.effectiveNewCardLimit > 0
          ? this.prisma.reviewLog.groupBy({
              by: ['flashcardId'],
              where: {
                userId,
                createdAt: { gte: todayStart },
                stabilityBefore: 0,
              },
            })
          : Promise.resolve([]),
      ]);

    // RN01: Quanto ainda falta para atingir o teto saudável de revisões hoje.
    // Nunca deixamos esse número ficar negativo com Math.max(0, ...).
    const remainingTotalQuota = Math.max(
      0,
      policy.maxDailyReviews - distinctCardsReviewedToday.length,
    );

    if (remainingTotalQuota === 0) {
      return [];
    }

    // 1º e 2º na prioridade (RN01 + Caminho 1 RN09/RN10): Atrasados primeiro, depois Agendados para Hoje.
    const eligibleDueStates = getEligibleDueStates(policy.newCardsSuspended);
    const dueReviewCards = await this.fetchDueReviewCards(
      userId,
      deckId,
      rolloverThreshold,
      remainingTotalQuota,
      eligibleDueStates,
    );

    // 3º na prioridade (RN01): Cartões Novos só entram no espaço restante e respeitando `effectiveNewCardLimit`.
    const remainingQuotaAfterReviews = Math.max(
      0,
      remainingTotalQuota - dueReviewCards.length,
    );
    const remainingNewQuota = Math.max(
      0,
      policy.effectiveNewCardLimit - newCardsIntroducedToday.length,
    );
    const allowedNewCards = Math.min(
      remainingQuotaAfterReviews,
      remainingNewQuota,
    );

    const newCards = await this.fetchNewCards(userId, deckId, allowedNewCards);

    // Interleaving (RN01): a prioridade atua na SELEÇÃO; na EXIBIÇÃO embaralhamos
    // para evitar que o cérebro decore a sequência em vez do conceito.
    return shuffleArray([...dueReviewCards, ...newCards]);
  }

  /**
   * RF05: Avaliação de Retenção (FSRS) + Transação Atômica + Gamificação + Fadiga (RN08)
   */
  async submitReview(
    userId: string,
    flashcardId: string,
    rating: number,
    reviewDurationMs: number,
    studyMode: StudyMode = StudyMode.STANDARD,
  ): Promise<ReviewResult> {
    const grade = toFsrsGrade(rating);

    const sanitizedDurationMs = Math.max(
      0,
      Math.min(Math.round(reviewDurationMs), 60000),
    );
    await this.validateFlashcardAccess(flashcardId, userId);

    // 1. Coleta inicial de registros e projeção estrita de usuário
    const [fsrsDataRecord, userRecord] = await Promise.all([
      this.prisma.cardFSRSData.findUnique({
        where: { flashcardId_userId: { flashcardId, userId } },
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        // 🟡 ALERTA CORRIGIDO: Inclusão de maxDailyReviews e dailyRolloverTime na projeção (RN06 / RN08)
        select: {
          fsrsWeights: true,
          timezone: true,
          dailyRolloverTime: true,
          currentStreak: true,
          longestStreak: true,
          maxDailyReviews: true,
        },
      }),
    ]);

    // Interceptação pré-FSRS (RN07 — Leech Protection):
    // A biblioteca ts-fsrs compreende apenas os estados cognitivos 0..3.
    // Se o cartão já estiver suspenso (CardState.SUSPENDED), bloqueamos antes de
    // invocar toFsrsState/computeNextFsrsState para impedir erro 500 interno e orientar
    // o estudante a reformular Frente ou Verso para reativá-lo.
    if (fsrsDataRecord?.state === CardState.SUSPENDED) {
      throw new BadRequestException(
        'Este cartão está suspenso (Leech Protection). Edite a frente ou o verso no baralho para reativá-lo.',
      );
    }

    const now = new Date();
    const userTz = userRecord?.timezone ?? DEFAULT_TIMEZONE;
    const userRolloverTime =
      userRecord?.dailyRolloverTime ?? DEFAULT_ROLLOVER_TIME;
    // RN06 / RN11: usa o contexto completo imune a DST para alinhar o cálculo de streak
    // exatamente à mesma janela lógica de "ontem" adotada pelo DailyStudyPolicyService.
    const { todayBounds, yesterdayBounds } =
      this.rolloverService.getStudyCycleContext(userTz, userRolloverTime, now);

    // 2. 🔵 SUGESTÃO APLICADA: Delegação de I/O em paralelo para otimização de latência
    const [streakData, todayReviewCount, bestFocusBand] = await Promise.all([
      this.resolveStreak(
        userId,
        userRecord,
        todayBounds.start,
        yesterdayBounds.start,
      ),
      this.prisma.reviewLog.count({
        where: { userId, createdAt: { gte: todayBounds.start } },
      }),
      this.studyAnalyticsService.resolveBestFocusBand(
        userId,
        userTz,
        userRolloverTime,
        now,
      ),
    ]);

    // 3. 🟡 ALERTA CORRIGIDO: Cálculo matemático da Fadiga Cognitiva (RN08) e Multiplicador (RN11 / RN12 — Opção 3A)
    const maxDailyReviews = userRecord?.maxDailyReviews ?? 100;
    const isFatiguedReview = todayReviewCount >= maxDailyReviews;
    const currentBand = classifyFocusWindowBand(
      this.rolloverService.getLocalHour(now, userTz),
    );
    const isInFocusWindow =
      bestFocusBand !== null && bestFocusBand === currentBand;
    const multiplier = computeEffectiveMultiplier({
      streak: streakData.current,
      isInFocusWindow,
      isCramming: isFatiguedReview,
    });
    const baseXp = RATING_XP_MAP[rating] ?? 0;
    const gainedXp = Math.round(baseXp * multiplier.totalMultiplier);

    // Cálculo Matemático Puro
    const reviewResult = computeNextFsrsState(
      grade,
      fsrsDataRecord,
      userRecord?.fsrsWeights,
    );
    const nextState = reviewResult.card;

    // 4. Orquestração da Transação
    // executeReviewTransaction já aplica leech protection internamente;
    // agora ele retorna o estado EFETIVO (pós-leech) — fonte única da verdade.
    const effectiveState = await this.executeReviewTransaction(
      userId,
      flashcardId,
      rating,
      sanitizedDurationMs,
      nextState,
      fsrsDataRecord,
      gainedXp,
      streakData,
      isFatiguedReview,
      studyMode,
    );

    return {
      state: effectiveState,
      todayReviewCount: todayReviewCount + 1,
      maxDailyReviews,
      appliedMultiplier: multiplier.totalMultiplier,
      isFatiguedReview,
    };
  }

  /**
   * RF09 / RN05 (UC10) — Modo Chaos (Interleaving Global)
   *
   * Explicação didática:
   * - Mistura cartões vencidos de todos os baralhos ativos do estudante, mantendo `isPublished: true`,
   *   excluindo `NEW` (cartões nunca vistos exigem contexto inicial do baralho) e `SUSPENDED` (`RN07`).
   * - Grampeamos `limit` entre 1 e 100 (`CHAOS_QUEUE_LIMITS`) para prevenir abuso de payload (`RNF04`)
   *   e reutilizamos `buildChaosQueueWhere` para manter paridade absoluta com `chaosDueCount`.
   */
  async getChaosStudyQueue(
    userId: string,
    limit: number = CHAOS_QUEUE_LIMITS.DEFAULT,
  ): Promise<PrismaFlashcard[]> {
    const normalizedLimit = Number.isFinite(limit)
      ? Math.round(limit)
      : CHAOS_QUEUE_LIMITS.DEFAULT;
    const safeLimit = Math.max(
      CHAOS_QUEUE_LIMITS.MIN,
      Math.min(normalizedLimit, CHAOS_QUEUE_LIMITS.MAX),
    );

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { timezone: true, dailyRolloverTime: true },
    });

    const chaosTz = user?.timezone ?? DEFAULT_TIMEZONE;
    const chaosRolloverTime = user?.dailyRolloverTime ?? DEFAULT_ROLLOVER_TIME;
    const { end: rolloverThreshold } = this.rolloverService.getStudyDayBounds(
      chaosTz,
      chaosRolloverTime,
    );

    const dueFsrsRecords = await this.prisma.cardFSRSData.findMany({
      where: buildChaosQueueWhere(userId, rolloverThreshold),
      select: { flashcard: true },
      orderBy: { due: 'asc' },
      take: safeLimit,
    });

    return shuffleArray(dueFsrsRecords.map((r) => r.flashcard));
  }

  // -----------------------------------------------------------------------------
  // MÉTODOS PRIVADOS AUXILIARES (Delegação e Legibilidade)
  // -----------------------------------------------------------------------------

  private async validateEnrollmentAccess(
    userId: string,
    deckId: string,
  ): Promise<void> {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { userId, deckId, status: 'ACTIVE', deck: { isArchived: false } },
    });
    if (!enrollment)
      throw new ForbiddenException(
        'Acesso negado: Matrícula inativa ou Baralho arquivado.',
      );
  }

  /**
   * Valida autorização do estudante para submeter revisão: exige matrícula ativa,
   * baralho não arquivado, cartão publicado e conteúdo não anonimizado.
   */
  private async validateFlashcardAccess(
    flashcardId: string,
    userId: string,
  ): Promise<void> {
    const flashcard = await this.prisma.flashcard.findFirst({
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
    if (!flashcard)
      throw new ForbiddenException(
        'Cartão não encontrado, arquivado, rascunho ou matrícula inativa.',
      );
  }

  /**
   * Seleciona cartões já registrados em `CardFSRSData` cujo vencimento (`due`)
   * está dentro do ciclo de estudo atual (`due <= threshold`).
   *
   * Explicação didática:
   * - Em dias normais, inclui `[NEW, LEARNING, REVIEW, RELEARNING]`; em dias com suspensão
   *   (`RN09`/`RN10`), `eligibleStates` exclui `CardState.NEW` (Caminho 1) e sempre exclui `SUSPENDED` (`RN07`).
   * - `orderBy: { due: 'asc' }` garante que cartões atrasados (datas mais antigas)
   *   venham antes dos cartões agendados para hoje, e `take: limit` aplica o teto diário (RN01)
   *   diretamente no PostgreSQL (evitando sobrecarga de memória no NestJS — RNF04).
   * - `select: { flashcard: true }` evita overfetching (Base Canônica §5).
   */
  private async fetchDueReviewCards(
    userId: string,
    deckId: string,
    threshold: Date,
    limit: number,
    eligibleStates: CardState[],
  ): Promise<PrismaFlashcard[]> {
    if (limit <= 0 || eligibleStates.length === 0) return [];

    const dueFsrsRecords = await this.prisma.cardFSRSData.findMany({
      where: {
        userId,
        due: { lte: threshold },
        state: {
          in: eligibleStates,
        },
        flashcard: {
          deckId,
          frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
          isPublished: true,
        },
      },
      orderBy: { due: 'asc' },
      take: limit,
      select: { flashcard: true },
    });

    return dueFsrsRecords.map((record) => record.flashcard);
  }

  /**
   * Seleciona cartões inéditos (que ainda não possuem registro em `CardFSRSData` para este usuário),
   * respeitando o saldo de cota já calculado em `dueFlashcards` (RN01).
   */
  private async fetchNewCards(
    userId: string,
    deckId: string,
    allowedNewCards: number,
  ): Promise<PrismaFlashcard[]> {
    if (allowedNewCards <= 0) return [];

    return this.prisma.flashcard.findMany({
      where: {
        deckId,
        frontContent: { notIn: [...ANONYMIZED_CONTENT_MARKERS] },
        isPublished: true,
        fsrsData: { none: { userId } },
      },
      orderBy: { createdAt: 'asc' },
      take: allowedNewCards,
    });
  }

  private async resolveStreak(
    userId: string,
    userRecord: StreakUserRecord | null,
    todayStart: Date,
    yesterdayStart: Date,
  ): Promise<StreakDataPayload> {
    let current = userRecord?.currentStreak ?? 0;
    let longest = userRecord?.longestStreak ?? 0;
    let isFirstStudyOfDay = false;

    const hasStudiedToday = await this.prisma.reviewLog.findFirst({
      where: { userId, createdAt: { gte: todayStart } },
      select: { id: true },
    });

    if (!hasStudiedToday) {
      isFirstStudyOfDay = true;
      // Utiliza `yesterdayStart` vindo do RolloverService (imune a DST) em vez de subtrair 86.400.000 ms
      const hasStudiedYesterday = await this.prisma.reviewLog.findFirst({
        where: { userId, createdAt: { gte: yesterdayStart, lt: todayStart } },
        select: { id: true },
      });

      current = hasStudiedYesterday ? current + 1 : 1;
      if (current > longest) longest = current;
    }

    return { isFirstStudyOfDay, current, longest };
  }

  private async executeReviewTransaction(
    userId: string,
    flashcardId: string,
    rating: number,
    durationMs: number,
    nextState: FSRSCard,
    prevData: CardFSRSData | null,
    gainedXp: number,
    streakData: StreakDataPayload, // Tipagem Estrutural aplicada
    isFatiguedReview: boolean, // Recebimento estrito com tipagem forte
    studyMode: StudyMode,
  ): Promise<CardState> {
    // Análise de Cartões Parasitas
    const isLeech = nextState.lapses >= this.LEECH_THRESHOLD;

    // Suspensão Lógica ("Far Future"): Respeita a restrição de não-nulidade do Schema
    const effectiveDue = isLeech ? this.SUSPENDED_DUE_DATE : nextState.due;
    const effectiveState: CardState = isLeech
      ? CardState.SUSPENDED // 4 era mágico; agora é o enum
      : toCardState(nextState.state); // State (0-3) -> CardState
    const effectiveLearningSteps = isLeech ? 0 : nextState.learning_steps;

    await this.prisma.$transaction([
      this.prisma.cardFSRSData.upsert({
        where: { flashcardId_userId: { flashcardId, userId } },
        update: {
          stability: nextState.stability,
          difficulty: nextState.difficulty,
          elapsedDays: nextState.elapsed_days,
          scheduledDays: nextState.scheduled_days,
          reps: nextState.reps,
          lapses: nextState.lapses,
          learningSteps: effectiveLearningSteps,
          state: effectiveState,
          lastReview: nextState.last_review,
          due: effectiveDue,
        },
        create: {
          flashcardId,
          userId,
          stability: nextState.stability,
          difficulty: nextState.difficulty,
          elapsedDays: nextState.elapsed_days,
          scheduledDays: nextState.scheduled_days,
          reps: nextState.reps,
          lapses: nextState.lapses,
          learningSteps: effectiveLearningSteps,
          state: effectiveState,
          lastReview: nextState.last_review,
          due: effectiveDue,
        },
      }),
      this.prisma.reviewLog.create({
        data: {
          flashcardId,
          userId,
          rating,
          reviewDurationMs: durationMs,
          studyMode,
          state: prevData
            ? toFsrsState(prevData.state)
            : toFsrsState(CardState.NEW), // ✅ ANTES: CardState.NEW (string) em campo Int
          stabilityBefore: prevData?.stability ?? 0,
          stabilityAfter: nextState.stability,
          difficultyBefore: prevData?.difficulty ?? 0,
          difficultyAfter: nextState.difficulty,
          elapsedDays: nextState.elapsed_days,
          scheduledDays: nextState.scheduled_days,
          due: prevData?.due ?? new Date(),
          version: 1,
          reps: nextState.reps,
          lapses: nextState.lapses,
          // 🔴 APLICAÇÃO CRÍTICA DO STATUS DE EXAUSTÃO
          isFatiguedReview,
        },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          totalXp: { increment: gainedXp },
          ...(streakData.isFirstStudyOfDay && {
            currentStreak: streakData.current,
            longestStreak: streakData.longest,
          }),
        },
      }),
    ]);
    return effectiveState;
  }
}
