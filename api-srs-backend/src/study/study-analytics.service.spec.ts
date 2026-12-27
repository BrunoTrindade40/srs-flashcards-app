import { CardState } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ANONYMIZED_CONTENT_MARKERS,
  ENROLLMENT_STATUS,
} from '../common/constants/domain.constants';
import { RolloverService } from '../common/services/rollover.service';
import { FocusWindowBand } from './models/focus-window-band.enum';
import {
  classifyFocusWindowBand,
  computeConsistencyBaseMultiplier,
  computeEffectiveMultiplier,
} from './study-analytics.helpers';
import { StudyAnalyticsService } from './study-analytics.service';

describe('StudyAnalyticsHelpers — RN11 & RN12 (Funções Puras)', () => {
  it('deve classificar corretamente as fronteiras das 4 faixas horárias locais (RN12)', () => {
    expect(classifyFocusWindowBand(5)).toBe(FocusWindowBand.LATE_NIGHT);
    expect(classifyFocusWindowBand(6)).toBe(FocusWindowBand.MORNING);
    expect(classifyFocusWindowBand(11)).toBe(FocusWindowBand.MORNING);
    expect(classifyFocusWindowBand(12)).toBe(FocusWindowBand.AFTERNOON);
    expect(classifyFocusWindowBand(17)).toBe(FocusWindowBand.AFTERNOON);
    expect(classifyFocusWindowBand(18)).toBe(FocusWindowBand.EVENING);
    expect(classifyFocusWindowBand(22)).toBe(FocusWindowBand.EVENING);
    expect(classifyFocusWindowBand(23)).toBe(FocusWindowBand.LATE_NIGHT);
    expect(classifyFocusWindowBand(0)).toBe(FocusWindowBand.LATE_NIGHT);
  });

  it('deve calcular faixas de multiplicador base por streak e aplicar bônus/freio anti-cramming (RN11 Opção 3A)', () => {
    expect(computeConsistencyBaseMultiplier(0)).toBe(1.0);
    expect(computeConsistencyBaseMultiplier(2)).toBe(1.0);
    expect(computeConsistencyBaseMultiplier(3)).toBe(1.25);
    expect(computeConsistencyBaseMultiplier(7)).toBe(1.5);
    expect(computeConsistencyBaseMultiplier(14)).toBe(1.75);
    expect(computeConsistencyBaseMultiplier(30)).toBe(2.0);

    expect(
      computeEffectiveMultiplier({
        streak: 7,
        isInFocusWindow: true,
        isCramming: false,
      }),
    ).toEqual({
      baseMultiplier: 1.5,
      focusWindowBonus: 0.25,
      totalMultiplier: 1.75,
    });

    // Acima de 100% da meta diária (`isCramming = true`), o total recua para 1.0x sem bônus
    expect(
      computeEffectiveMultiplier({
        streak: 30,
        isInFocusWindow: true,
        isCramming: true,
      }),
    ).toEqual({
      baseMultiplier: 2.0,
      focusWindowBonus: 0,
      totalMultiplier: 1.0,
    });
  });
});

describe('StudyAnalyticsService — Telemetria SSOT (RF06 / RN11 / RN12)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const rolloverService = new RolloverService();

  let mockPrisma: {
    user: { findUnique: jest.Mock };
    reviewLog: { findMany: jest.Mock };
    cardFSRSData: { count: jest.Mock; findMany: jest.Mock };
  };
  let service: StudyAnalyticsService;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          timezone: 'America/Sao_Paulo',
          dailyRolloverTime: '04:00',
          maxDailyReviews: 100,
          currentStreak: 7,
          longestStreak: 14,
          totalXp: 420,
        }),
      },
      reviewLog: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      cardFSRSData: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    service = new StudyAnalyticsService(
      mockPrisma as unknown as PrismaService,
      rolloverService,
    );
  });

  it('deve retornar estrutura íntegra para conta vazia sem falso positivo de Janela de Foco', async () => {
    const ref = new Date('2026-12-10T12:00:00.000Z'); // 09:00 em America/Sao_Paulo

    const analytics = await service.getStudyAnalytics(userId, {
      referenceDate: ref,
    });

    expect(analytics.todayProgress).toEqual({
      reviewedToday: 0,
      maxDailyReviews: 100,
      goalCompletionPercent: 0,
      isOverDailyGoal: false,
      fatiguedReviewsToday: 0,
      studiedInFocusWindowToday: false,
    });
    expect(analytics.consistency.dailyActivity).toHaveLength(28);
    expect(analytics.consistency.activeDaysLast28).toBe(0);
    expect(analytics.consistency.totalMultiplier).toBe(1.5);
    expect(analytics.retention.dailyRetention).toHaveLength(30);
    expect(analytics.retention.overallRetentionRatePercent).toBe(0);
    expect(analytics.forecast.days).toHaveLength(14);
    expect(analytics.forecast.overdueCount).toBe(0);
    expect(analytics.focusWindow.hasEnoughData).toBe(false);
    expect(analytics.focusWindow.bestBand).toBeNull();
    expect(analytics.focusWindow.currentBand).toBe(FocusWindowBand.MORNING);
    expect(analytics.focusWindow.isCurrentlyInFocusWindow).toBe(false);
  });

  it('deve calcular retenção, atividade (28d), eleição RN12 por menor latência em empate, bônus +0.25x e forecast', async () => {
    // 2026-12-10 09:00 em America/Sao_Paulo (-03:00) = 12:00Z
    const ref = new Date('2026-12-10T12:00:00.000Z');

    // Simula empate de retenção 100% entre MORNING (8 logs, média 3000ms) e AFTERNOON (8 logs, média 7500ms)
    // além de EVENING com apenas 3 logs (< piso 5 da faixa, mesmo se fosse rápida) e 1 estudo de madrugada (02:30 locais)
    // que pertence ao dia lógico anterior (2026-12-09).
    const logs = [
      // 8 logs MORNING (hoje 09:00..09:07 local -> 12:00Z..12:07Z) -> média 3000ms
      ...Array.from({ length: 8 }, (_, idx) => ({
        createdAt: new Date(`2026-12-10T12:0${idx}:00.000Z`),
        rating: 3,
        reviewDurationMs: 3000,
        isFatiguedReview: false,
      })),
      // 8 logs AFTERNOON (ontem 14:00..14:07 local -> 17:00Z..17:07Z) -> média 7500ms
      ...Array.from({ length: 8 }, (_, idx) => ({
        createdAt: new Date(`2026-12-09T17:0${idx}:00.000Z`),
        rating: 4,
        reviewDurationMs: 7500,
        isFatiguedReview: false,
      })),
      // 3 logs EVENING (< 5 da faixa -> inelegível) com 1 erro (rating=1) na madrugada de 10/12 02:30 local (05:30Z -> dia lógico 09/12)
      {
        createdAt: new Date('2026-12-09T22:00:00.000Z'), // 19:00 local (EVENING) dia 09
        rating: 3,
        reviewDurationMs: 2000,
        isFatiguedReview: false,
      },
      {
        createdAt: new Date('2026-12-09T22:05:00.000Z'), // 19:05 local (EVENING) dia 09
        rating: 3,
        reviewDurationMs: 2000,
        isFatiguedReview: false,
      },
      {
        createdAt: new Date('2026-12-10T05:30:00.000Z'), // 02:30 local (LATE_NIGHT) -> dia lógico 2026-12-09!
        rating: 1,
        reviewDurationMs: 12000,
        isFatiguedReview: false,
      },
    ];

    mockPrisma.reviewLog.findMany.mockResolvedValueOnce(logs);
    mockPrisma.cardFSRSData.count.mockResolvedValueOnce(4); // 4 atrasados
    mockPrisma.cardFSRSData.findMany.mockResolvedValueOnce([
      { due: new Date('2026-12-10T15:00:00.000Z') }, // hoje (12:00 local)
      { due: new Date('2026-12-11T05:30:00.000Z') }, // 11/12 02:30 local -> ainda pertence ao dia lógico 2026-12-10!
      { due: new Date('2026-12-12T15:00:00.000Z') }, // dia lógico 2026-12-12
    ]);

    const analytics = await service.getStudyAnalytics(userId, {
      days: 7,
      forecastDays: 7,
      referenceDate: ref,
    });

    // Verificações de Janela de Foco (RN12)
    expect(analytics.focusWindow.hasEnoughData).toBe(true);
    expect(analytics.focusWindow.bestBand).toBe(FocusWindowBand.MORNING);
    expect(analytics.focusWindow.isCurrentlyInFocusWindow).toBe(true);
    const eveningBand = analytics.focusWindow.bands.find(
      (b) => b.band === FocusWindowBand.EVENING,
    );
    expect(eveningBand?.isEligible).toBe(false);

    // Progresso hoje e multiplicador Opção 3A (streak 7 -> 1.5x + 0.25x Janela de Foco = 1.75x)
    expect(analytics.todayProgress).toEqual({
      reviewedToday: 8,
      maxDailyReviews: 100,
      goalCompletionPercent: 8,
      isOverDailyGoal: false,
      fatiguedReviewsToday: 0,
      studiedInFocusWindowToday: true,
    });
    expect(analytics.consistency.baseMultiplier).toBe(1.5);
    expect(analytics.consistency.focusWindowBonus).toBe(0.25);
    expect(analytics.consistency.totalMultiplier).toBe(1.75);
    expect(analytics.consistency.isCrammingAlertActive).toBe(false);
    expect(analytics.consistency.activeDaysLast28).toBe(2); // dias lógicos 09 e 10

    // Retenção: 19 logs na janela de 7 dias, 18 aprovados (rating >= 2) -> round(18/19*100) = 95%
    expect(analytics.retention.windowDays).toBe(7);
    expect(analytics.retention.totalReviews).toBe(19);
    expect(analytics.retention.passedReviews).toBe(18);
    expect(analytics.retention.overallRetentionRatePercent).toBe(95);

    const day09Retention = analytics.retention.dailyRetention.find(
      (d) => d.date === '2026-12-09',
    );
    expect(day09Retention).toEqual({
      date: '2026-12-09',
      reviewCount: 11, // 8 afternoon + 2 evening + 1 madrugada de 10/12 antes das 04:00!
      passedCount: 10,
      retentionRatePercent: 91,
    });

    // Forecast (RF06): 4 atrasados + 2 em 2026-12-10 (por causa do rollover 04:00!) + 1 em 2026-12-12
    expect(analytics.forecast.overdueCount).toBe(4);
    expect(analytics.forecast.totalNextDays).toBe(3);
    expect(analytics.forecast.days[0]).toEqual({
      date: '2026-12-10',
      dueCount: 2,
    });
    expect(analytics.forecast.days[2]).toEqual({
      date: '2026-12-12',
      dueCount: 1,
    });

    // Verifica que o filtro de forecast exclui NEW/SUSPENDED e baralhos arquivados/rascunhos
    const countCalls = mockPrisma.cardFSRSData.count.mock.calls as unknown[][];
    const countWhere = (
      countCalls[0]?.[0] as {
        where: {
          state: { in: CardState[] };
          flashcard: {
            frontContent: { notIn: string[] };
            isPublished: boolean;
            deck: {
              isArchived: boolean;
              enrollments: { some: { userId: string; status: string } };
            };
          };
        };
      }
    ).where;
    expect(countWhere.state.in).toEqual([
      CardState.LEARNING,
      CardState.REVIEW,
      CardState.RELEARNING,
    ]);
    expect(countWhere.flashcard.frontContent.notIn).toEqual([
      ...ANONYMIZED_CONTENT_MARKERS,
    ]);
    expect(countWhere.flashcard.isPublished).toBe(true);
    expect(countWhere.flashcard.deck.isArchived).toBe(false);
    expect(countWhere.flashcard.deck.enrollments.some).toEqual({
      userId,
      status: ENROLLMENT_STATUS.ACTIVE,
    });
  });

  it('deve ativar alerta anti-cramming e suspender bônus acima de 100% da meta e grampear janelas inválidas', async () => {
    const ref = new Date('2026-12-10T12:00:00.000Z');
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      timezone: 'America/Sao_Paulo',
      dailyRolloverTime: '04:00',
      maxDailyReviews: 10,
      currentStreak: 15,
      longestStreak: 15,
      totalXp: 900,
    });

    // 11 revisões hoje (> maxDailyReviews 10 -> isOverDailyGoal = true)
    const todayLogs = Array.from({ length: 11 }, (_, idx) => ({
      createdAt: new Date(
        `2026-12-10T12:${String(idx).padStart(2, '0')}:00.000Z`,
      ),
      rating: 3,
      reviewDurationMs: 2500,
      isFatiguedReview: idx === 10,
    }));
    // + 5 revisões ontem para alcançar o piso global de 15 na Janela de Foco
    const yesterdayLogs = Array.from({ length: 5 }, (_, idx) => ({
      createdAt: new Date(
        `2026-12-09T12:${String(idx).padStart(2, '0')}:00.000Z`,
      ),
      rating: 3,
      reviewDurationMs: 2800,
      isFatiguedReview: false,
    }));

    mockPrisma.reviewLog.findMany.mockResolvedValueOnce([
      ...todayLogs,
      ...yesterdayLogs,
    ]);

    const analytics = await service.getStudyAnalytics(userId, {
      days: 999,
      forecastDays: -3,
      referenceDate: ref,
    });

    expect(analytics.retention.windowDays).toBe(90);
    expect(analytics.forecast.windowDays).toBe(7);
    expect(analytics.todayProgress.isOverDailyGoal).toBe(true);
    expect(analytics.todayProgress.goalCompletionPercent).toBe(110);
    expect(analytics.todayProgress.studiedInFocusWindowToday).toBe(true);
    expect(analytics.consistency.isCrammingAlertActive).toBe(true);
    expect(analytics.consistency.baseMultiplier).toBe(1.75);
    expect(analytics.consistency.focusWindowBonus).toBe(0);
    expect(analytics.consistency.totalMultiplier).toBe(1.0);
  });

  it('deve resolver resolveBestFocusBand retornando a melhor faixa ou null quando insuficiente e respeitar TTL do cache', async () => {
    const ref = new Date('2026-12-10T12:00:00.000Z');
    mockPrisma.reviewLog.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(
        Array.from({ length: 16 }, (_, idx) => ({
          createdAt: new Date(
            `2026-12-10T18:${String(idx).padStart(2, '0')}:00.000Z`, // 15:00 local -> AFTERNOON
          ),
          rating: 4,
          reviewDurationMs: 3200,
        })),
      );

    const insufficient = await service.resolveBestFocusBand(
      userId,
      'America/Sao_Paulo',
      '04:00',
      ref,
    );
    service.invalidateFocusWindowCache(userId);
    const afternoonBest = await service.resolveBestFocusBand(
      userId,
      'America/Sao_Paulo',
      '04:00',
      ref,
    );

    expect(insufficient).toBeNull();
    expect(afternoonBest).toBe(FocusWindowBand.AFTERNOON);

    // 2ª chamada dentro do TTL (5 min) reutiliza o cache sem consultar novamente o PostgreSQL
    const cachedBest = await service.resolveBestFocusBand(
      userId,
      'America/Sao_Paulo',
      '04:00',
      new Date(ref.getTime() + 2 * 60_000),
    );
    expect(cachedBest).toBe(FocusWindowBand.AFTERNOON);
    expect(mockPrisma.reviewLog.findMany).toHaveBeenCalledTimes(2);

    // Após expirar os 5 minutos (> TTL), consulta o banco novamente
    mockPrisma.reviewLog.findMany.mockResolvedValueOnce([]);
    const refreshedAfterTtl = await service.resolveBestFocusBand(
      userId,
      'America/Sao_Paulo',
      '04:00',
      new Date(ref.getTime() + 6 * 60_000),
    );
    expect(refreshedAfterTtl).toBeNull();
    expect(mockPrisma.reviewLog.findMany).toHaveBeenCalledTimes(3);
  });

  it('deve aplicar focusWindowBonus (+0.25x) em /stats mesmo antes da 1ª revisão do dia quando isCurrentlyInFocusWindow=true', async () => {
    // 09:00 local (MORNING), sem revisões hoje, mas com histórico suficiente elegendo MORNING
    const ref = new Date('2026-12-10T12:00:00.000Z');
    const yesterdayMorningLogs = Array.from({ length: 16 }, (_, idx) => ({
      createdAt: new Date(
        `2026-12-09T12:${String(idx).padStart(2, '0')}:00.000Z`,
      ),
      rating: 4,
      reviewDurationMs: 2900,
      isFatiguedReview: false,
    }));

    mockPrisma.reviewLog.findMany.mockResolvedValueOnce(yesterdayMorningLogs);

    const analytics = await service.getStudyAnalytics(userId, {
      referenceDate: ref,
    });

    expect(analytics.todayProgress.reviewedToday).toBe(0);
    expect(analytics.todayProgress.studiedInFocusWindowToday).toBe(false);
    expect(analytics.focusWindow.isCurrentlyInFocusWindow).toBe(true);
    expect(analytics.consistency.baseMultiplier).toBe(1.5);
    expect(analytics.consistency.focusWindowBonus).toBe(0.25);
    expect(analytics.consistency.totalMultiplier).toBe(1.75);
  });
});
