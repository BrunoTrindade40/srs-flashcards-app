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
import { GqlAuthGuard, RequestWithUser } from '../src/auth/guards/gql-auth.guard';

interface GraphQLTestResponse {
  data?: {
    me?: {
      id: string;
      email: string;
      dailyNewCardLimit: number;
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
  });

  it('deve bloquear query privada (me) sem token JWT válido (RNF05)', async () => {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .send({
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
});
