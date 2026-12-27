import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Test, TestingModule } from '@nestjs/testing';
import { User } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../prisma/prisma.service';
import { AppModule } from '../src/app.module';
import {
  GqlAuthGuard,
  RequestWithUser,
} from '../src/auth/guards/gql-auth.guard';
import { RolloverService } from '../src/common/services/rollover.service';

interface GraphQLTestResponse {
  data?: {
    me?: {
      id: string;
      email: string;
      dailyNewCardLimit: number;
    };
    dailyStudyPolicy?: {
      baseNewCardLimit: number;
      effectiveNewCardLimit: number;
      newCardsSuspended: boolean;
      isConsolidationDay: boolean;
      fatiguedYesterday: boolean;
      yesterdayReviewCount: number;
      yesterdayFatiguedCount: number;
      yesterdayErrorRatePercent: number;
      suspensionReason: string;
      chaosDueCount: number;
    };
    studyAnalytics?: {
      todayProgress: {
        reviewedToday: number;
        maxDailyReviews: number;
        goalCompletionPercent: number;
        isOverDailyGoal: boolean;
        fatiguedReviewsToday: number;
        studiedInFocusWindowToday: boolean;
      };
      consistency: {
        currentStreak: number;
        longestStreak: number;
        totalXp: number;
        baseMultiplier: number;
        focusWindowBonus: number;
        totalMultiplier: number;
        isCrammingAlertActive: boolean;
        activeDaysLast28: number;
        dailyActivity: Array<{
          date: string;
          reviewCount: number;
          fatiguedCount: number;
          metDailyGoal: boolean;
        }>;
      };
      retention: {
        windowDays: number;
        totalReviews: number;
        passedReviews: number;
        overallRetentionRatePercent: number;
        dailyRetention: Array<{
          date: string;
          reviewCount: number;
          passedCount: number;
          retentionRatePercent: number;
        }>;
      };
      forecast: {
        windowDays: number;
        overdueCount: number;
        totalNextDays: number;
        days: Array<{
          date: string;
          dueCount: number;
        }>;
      };
      focusWindow: {
        hasEnoughData: boolean;
        minReviewsRequired: number;
        bestBand: string | null;
        currentBand: string;
        isCurrentlyInFocusWindow: boolean;
        bands: Array<{
          band: string;
          reviewCount: number;
          passedCount: number;
          retentionRatePercent: number;
          avgLatencyMs: number;
          isEligible: boolean;
          isBest: boolean;
        }>;
      };
    };
  } | null;
  errors?: Array<{
    message: string;
    extensions?: {
      code?: string;
    };
  }>;
}

describe('GraphQL API (e2e — RF01 / RNF05 / RN01)', () => {
  let app: INestApplication<App>;

  const testUser: User = {
    id: '11111111-1111-4111-8111-111111111111',
    authId: 'auth-e2e-1',
    name: 'Estudante E2E',
    email: 'estudante.e2e@uvv.br',
    isAnonymized: false,
    timezone: 'America/Sao_Paulo',
    dailyRolloverTime: '04:00',
    totalXp: 0,
    fsrsWeights: null,
    dailyNewCardLimit: 20,
    maxDailyReviews: 100,
    currentStreak: 2,
    longestStreak: 5,
    createdAt: new Date('2026-11-01T12:00:00.000Z'),
    updatedAt: new Date('2026-11-01T12:00:00.000Z'),
    lastDataExportAt: null,
    lastNotificationSentAt: null,
  };

  const mockPrisma = {
    onModuleInit: jest.fn(),
    onModuleDestroy: jest.fn(),
    user: {
      findUnique: jest.fn().mockResolvedValue(testUser),
      update: jest.fn(),
    },
    reviewLog: {
      groupBy: jest.fn().mockResolvedValue([]),
      findMany: jest.fn().mockResolvedValue([]),
    },
    cardFSRSData: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };

  const mockAuthGuard: CanActivate = {
    canActivate(context: ExecutionContext): boolean {
      const gqlCtx = GqlExecutionContext.create(context);
      const ctx = gqlCtx.getContext<{ req: RequestWithUser }>();
      const authHeader = ctx.req.headers.authorization;

      if (authHeader !== 'Bearer test-valid-token') {
        throw new UnauthorizedException('Token ausente ou inválido.');
      }

      ctx.req.user = testUser;
      return true;
    },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideGuard(GqlAuthGuard)
      .useValue(mockAuthGuard)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue(testUser);
    mockPrisma.reviewLog.groupBy.mockResolvedValue([]);
    mockPrisma.reviewLog.findMany.mockResolvedValue([]);
    mockPrisma.cardFSRSData.count.mockResolvedValue(0);
    mockPrisma.cardFSRSData.findMany.mockResolvedValue([]);
  });

  it('deve bloquear query privada (me) sem token JWT válido (RNF05)', async () => {
    const response = await request(app.getHttpServer()).post('/graphql').send({
      query: '{ me { id email } }',
    });

    const body = JSON.parse(response.text) as GraphQLTestResponse;
    expect(body.data).toBeFalsy();
    expect(body.errors?.length).toBeGreaterThan(0);
    expect(body.errors?.[0]?.message).toContain('Token ausente ou inválido');
  });

  it('deve retornar os dados do estudante autenticado na query me (RF01)', async () => {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', 'Bearer test-valid-token')
      .send({
        query: '{ me { id email dailyNewCardLimit } }',
      })
      .expect(200);

    const body = JSON.parse(response.text) as GraphQLTestResponse;
    expect(body.errors).toBeUndefined();
    expect(body.data?.me).toEqual({
      id: testUser.id,
      email: testUser.email,
      dailyNewCardLimit: 20,
    });
  });

  it('deve bloquear payload inválido no ValidationPipe global antes do service (RN01 / §36)', async () => {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', 'Bearer test-valid-token')
      .send({
        query: `
          mutation {
            updateMySettings(data: { dailyNewCardLimit: -1 }) {
              id
            }
          }
        `,
      });

    const body = JSON.parse(response.text) as GraphQLTestResponse;
    expect(body.errors?.length).toBeGreaterThan(0);
    expect(mockPrisma.user.update).not.toHaveBeenCalled();
  });

  it('deve retornar a política diária SSOT (dailyStudyPolicy) com modulação RN09 e contagem RF09', async () => {
    mockPrisma.reviewLog.groupBy.mockResolvedValueOnce([
      { rating: 3, isFatiguedReview: true, _count: { _all: 2 } },
      { rating: 3, isFatiguedReview: false, _count: { _all: 6 } },
    ]);
    mockPrisma.cardFSRSData.count.mockResolvedValueOnce(7);

    const response = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', 'Bearer test-valid-token')
      .send({
        query: `
          {
            dailyStudyPolicy {
              baseNewCardLimit
              effectiveNewCardLimit
              newCardsSuspended
              isConsolidationDay
              fatiguedYesterday
              yesterdayReviewCount
              yesterdayFatiguedCount
              yesterdayErrorRatePercent
              suspensionReason
              chaosDueCount
            }
          }
        `,
      })
      .expect(200);

    const body = JSON.parse(response.text) as GraphQLTestResponse;
    expect(body.errors).toBeUndefined();
    expect(body.data?.dailyStudyPolicy).toMatchObject({
      baseNewCardLimit: 20,
      effectiveNewCardLimit: 0,
      newCardsSuspended: true,
      fatiguedYesterday: true,
      yesterdayReviewCount: 8,
      yesterdayFatiguedCount: 2,
      yesterdayErrorRatePercent: 0,
      chaosDueCount: 7,
    });
    expect(['FATIGUE', 'BOTH']).toContain(
      body.data?.dailyStudyPolicy?.suspensionReason,
    );
  });

  it('deve retornar studyAnalytics completo (RF06 / RN11 / RN12 / UI06) via GraphQL sem dependência do dia da semana', async () => {
    const rolloverService = new RolloverService();
    const now = new Date();
    const { todayBounds, yesterdayBounds } =
      rolloverService.getStudyCycleContext(
        testUser.timezone,
        testUser.dailyRolloverTime,
        now,
      );

    // Garante timestamps determinísticos dentro do ciclo lógico de hoje e ontem (independente de DST/weekday)
    const todaySafeLogAt = new Date(todayBounds.start.getTime() + 5 * 3600000); // rollover + 5h = 09:00 local
    const yesterdaySafeLogAt = new Date(
      yesterdayBounds.start.getTime() + 5 * 3600000,
    );
    const tomorrowSafeDueAt = new Date(
      todayBounds.end.getTime() + 12 * 3600000,
    );

    const sampleLogs = [
      ...Array.from({ length: 8 }, () => ({
        createdAt: todaySafeLogAt,
        rating: 3,
        reviewDurationMs: 2800,
        isFatiguedReview: false,
      })),
      ...Array.from({ length: 8 }, () => ({
        createdAt: yesterdaySafeLogAt,
        rating: 4,
        reviewDurationMs: 3100,
        isFatiguedReview: false,
      })),
    ];

    mockPrisma.reviewLog.findMany.mockResolvedValueOnce(sampleLogs);
    mockPrisma.cardFSRSData.count.mockResolvedValueOnce(3);
    mockPrisma.cardFSRSData.findMany.mockResolvedValueOnce([
      { due: tomorrowSafeDueAt },
    ]);

    const response = await request(app.getHttpServer())
      .post('/graphql')
      .set('Authorization', 'Bearer test-valid-token')
      .send({
        query: `
          {
            studyAnalytics(days: 14, forecastDays: 7) {
              todayProgress {
                reviewedToday
                maxDailyReviews
                goalCompletionPercent
                isOverDailyGoal
                fatiguedReviewsToday
                studiedInFocusWindowToday
              }
              consistency {
                currentStreak
                longestStreak
                totalXp
                baseMultiplier
                focusWindowBonus
                totalMultiplier
                isCrammingAlertActive
                activeDaysLast28
                dailyActivity {
                  date
                  reviewCount
                  fatiguedCount
                  metDailyGoal
                }
              }
              retention {
                windowDays
                totalReviews
                passedReviews
                overallRetentionRatePercent
                dailyRetention {
                  date
                  reviewCount
                  passedCount
                  retentionRatePercent
                }
              }
              forecast {
                windowDays
                overdueCount
                totalNextDays
                days {
                  date
                  dueCount
                }
              }
              focusWindow {
                hasEnoughData
                minReviewsRequired
                bestBand
                currentBand
                isCurrentlyInFocusWindow
                bands {
                  band
                  reviewCount
                  passedCount
                  retentionRatePercent
                  avgLatencyMs
                  isEligible
                  isBest
                }
              }
            }
          }
        `,
      })
      .expect(200);

    const body = JSON.parse(response.text) as GraphQLTestResponse;
    expect(body.errors).toBeUndefined();
    const analytics = body.data?.studyAnalytics;
    expect(analytics).toBeDefined();
    expect(analytics?.todayProgress.reviewedToday).toBe(8);
    expect(analytics?.todayProgress.studiedInFocusWindowToday).toBe(true);
    // Alinhado ao StudyService.submitReview: em E2E com relógio real, o bônus +0.25x acompanha `isCurrentlyInFocusWindow`
    const expectedFocusBonus = analytics?.focusWindow.isCurrentlyInFocusWindow
      ? 0.25
      : 0;
    expect(analytics?.consistency.focusWindowBonus).toBe(expectedFocusBonus);
    expect(analytics?.consistency.totalMultiplier).toBe(1 + expectedFocusBonus);
    expect(analytics?.consistency.dailyActivity).toHaveLength(28);
    expect(analytics?.retention.windowDays).toBe(14);
    expect(analytics?.retention.overallRetentionRatePercent).toBe(100);
    expect(analytics?.retention.dailyRetention).toHaveLength(14);
    expect(analytics?.forecast.windowDays).toBe(7);
    expect(analytics?.forecast.overdueCount).toBe(3);
    expect(analytics?.forecast.totalNextDays).toBe(1);
    expect(analytics?.forecast.days).toHaveLength(7);
    expect(analytics?.focusWindow.hasEnoughData).toBe(true);
    expect(analytics?.focusWindow.bestBand).toBe('MORNING');
    expect(analytics?.focusWindow.bands).toHaveLength(4);
  });
});
