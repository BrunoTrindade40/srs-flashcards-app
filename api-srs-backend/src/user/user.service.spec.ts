import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { PrismaService } from '../../prisma/prisma.service';
import {
  LGPD_ANONYMIZED_CONTENT,
  LGPD_ANONYMIZED_EMAIL_DOMAIN,
  LGPD_TRANSACTION_TIMEOUT_MS,
} from '../common/constants/domain.constants';
import { UserService } from './user.service';

// Mock global do SDK Supabase para impedir chamadas HTTP reais nos testes unitários
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(),
}));

describe('UserService — Anonimização Irreversível LGPD (RF15 / RNF08)', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const authId = 'auth-supabase-uuid-1';

  let mockDeleteUser: jest.Mock;
  let mockTx: {
    user: { create: jest.Mock; delete: jest.Mock };
    deck: { findMany: jest.Mock; updateMany: jest.Mock };
    flashcard: { updateMany: jest.Mock };
    cardFSRSData: { updateMany: jest.Mock };
    reviewLog: { updateMany: jest.Mock };
  };
  let mockPrisma: {
    user: { findUnique: jest.Mock };
    $transaction: jest.Mock;
  };
  let mockConfig: { get: jest.Mock };
  let service: UserService;

  const buildConfigMock = (envMap: Record<string, string | undefined>) => ({
    get: jest.fn((key: string) => envMap[key]),
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockDeleteUser = jest
      .fn()
      .mockResolvedValue({ data: { user: { id: authId } }, error: null });

    jest.mocked(createClient).mockReturnValue({
      auth: {
        admin: {
          deleteUser: mockDeleteUser,
        },
      },
    } as unknown as ReturnType<typeof createClient>);

    mockTx = {
      user: {
        create: jest.fn().mockImplementation(
          (args: { data: { id: string } }) =>
            Promise.resolve({ id: args.data.id }),
        ),
        delete: jest.fn().mockResolvedValue({ id: userId }),
      },
      deck: {
        findMany: jest.fn().mockResolvedValue([{ id: 'deck-priv-1' }]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      flashcard: {
        updateMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
      cardFSRSData: {
        updateMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
      reviewLog: {
        updateMany: jest.fn().mockResolvedValue({ count: 10 }),
      },
    };

    mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: userId,
          authId,
          isAnonymized: false,
        }),
      },
      $transaction: jest.fn(
        async (callback: (tx: typeof mockTx) => Promise<void>) => {
          await callback(mockTx);
        },
      ),
    };

    mockConfig = buildConfigMock({
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_SECRET_KEY: 'sb_secret_test_key',
    });

    service = new UserService(
      mockPrisma as unknown as PrismaService,
      mockConfig as unknown as ConfigService,
    );
    // Fora do container NestJS, o lifecycle hook precisa ser invocado manualmente
    service.onModuleInit();
  });

  it('deve executar as 5 etapas da anonimização atômica com sanitização de decks privados', async () => {
    const result = await service.anonymizeUser(userId);

    expect(result).toBe(true);

    // Garante que a transação utilizou o timeout estendido para chamada externa ao Supabase
    const txCalls = mockPrisma.$transaction.mock.calls as unknown[][];
    const txOptions = txCalls[0]?.[1] as { timeout: number };
    expect(txOptions.timeout).toBe(LGPD_TRANSACTION_TIMEOUT_MS);

    // Etapa 1: Verifica criação do usuário fantasma com UUID randômico e sem PII
    const createCalls = mockTx.user.create.mock.calls as unknown[][];
    const ghostCreateArgs = createCalls[0]?.[0] as {
      data: {
        id: string;
        authId: string;
        email: string;
        name: null;
        isAnonymized: boolean;
      };
    };
    const ghostId = ghostCreateArgs.data.id;

    expect(ghostCreateArgs.data.isAnonymized).toBe(true);
    expect(ghostCreateArgs.data.name).toBeNull();
    expect(ghostCreateArgs.data.email).toBe(
      `anon-${ghostId}@${LGPD_ANONYMIZED_EMAIL_DOMAIN}`,
    );
    expect(ghostCreateArgs.data.authId).toBe(`anon_${ghostId}`);
    expect(ghostId).not.toBe(userId);

    // Etapa 2A: Verifica sanitização de flashcards e decks privados
    expect(mockTx.flashcard.updateMany).toHaveBeenCalledWith({
      where: { deckId: { in: ['deck-priv-1'] } },
      data: {
        frontContent: LGPD_ANONYMIZED_CONTENT,
        backContent: LGPD_ANONYMIZED_CONTENT,
        sourceContext: null,
        imageUrl: null,
        audioUrl: null,
        isPublished: false,
      },
    });

    const deckUpdateCalls = mockTx.deck.updateMany.mock.calls as unknown[][];
    expect(deckUpdateCalls[0]?.[0]).toEqual({
      where: { id: { in: ['deck-priv-1'] } },
      data: {
        title: LGPD_ANONYMIZED_CONTENT,
        description: null,
      },
    });

    // Etapa 2B: Verifica transferência de posse dos decks (bloqueia CASCADE destrutivo)
    expect(deckUpdateCalls[1]?.[0]).toEqual({
      where: { creatorId: userId },
      data: {
        creatorId: ghostId,
        isArchived: true,
        isPublic: false,
      },
    });

    // Etapa 3: Verifica transferência da telemetria FSRS-6 para o UUID fantasma
    expect(mockTx.cardFSRSData.updateMany).toHaveBeenCalledWith({
      where: { userId },
      data: { userId: ghostId },
    });
    expect(mockTx.reviewLog.updateMany).toHaveBeenCalledWith({
      where: { userId },
      data: { userId: ghostId },
    });

    // Etapa 4: Verifica Hard Delete físico do registro original
    expect(mockTx.user.delete).toHaveBeenCalledWith({
      where: { id: userId },
    });

    // Etapa 5: Verifica Hard Delete definitivo no Supabase Auth (shouldSoftDelete = false)
    expect(mockDeleteUser).toHaveBeenCalledWith(authId, false);
  });

  it('deve concluir anonimização sem atualizar flashcards quando não houver decks privados', async () => {
    mockTx.deck.findMany.mockResolvedValueOnce([]);

    const result = await service.anonymizeUser(userId);

    expect(result).toBe(true);
    expect(mockTx.flashcard.updateMany).not.toHaveBeenCalled();
    expect(mockTx.deck.updateMany).toHaveBeenCalledTimes(1);
    expect(mockTx.cardFSRSData.updateMany).toHaveBeenCalledTimes(1);
    expect(mockTx.reviewLog.updateMany).toHaveBeenCalledTimes(1);
    expect(mockTx.user.delete).toHaveBeenCalledWith({ where: { id: userId } });
    expect(mockDeleteUser).toHaveBeenCalledWith(authId, false);
  });

  it('deve aceitar SUPABASE_SERVICE_ROLE_KEY como fallback legado quando SUPABASE_SECRET_KEY estiver ausente', async () => {
    const legacyConfig = buildConfigMock({
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_SECRET_KEY: undefined,
      SUPABASE_SERVICE_ROLE_KEY: 'legacy-service-role-jwt',
    });

    const legacyService = new UserService(
      mockPrisma as unknown as PrismaService,
      legacyConfig as unknown as ConfigService,
    );
    legacyService.onModuleInit();

    expect(createClient).toHaveBeenLastCalledWith(
      'https://project.supabase.co',
      'legacy-service-role-jwt',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );

    await expect(legacyService.anonymizeUser(userId)).resolves.toBe(true);
  });

  it('deve lançar erro dentro da transação (garantindo rollback) se o Supabase Auth falhar', async () => {
    mockDeleteUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: 'Supabase Auth unavailable' },
    });

    await expect(service.anonymizeUser(userId)).rejects.toThrow(
      InternalServerErrorException,
    );
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('deve aplicar Fail-Fast antes da transação quando a chave administrativa estiver ausente', async () => {
    const emptyConfig = buildConfigMock({
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_SECRET_KEY: undefined,
      SUPABASE_SERVICE_ROLE_KEY: undefined,
    });

    const unconfiguredService = new UserService(
      mockPrisma as unknown as PrismaService,
      emptyConfig as unknown as ConfigService,
    );
    unconfiguredService.onModuleInit();

    await expect(unconfiguredService.anonymizeUser(userId)).rejects.toThrow(
      InternalServerErrorException,
    );
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('deve rejeitar com NotFoundException quando usuário não existir e BadRequestException se já anonimizado', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    await expect(service.anonymizeUser(userId)).rejects.toThrow(
      NotFoundException,
    );

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: userId,
      authId,
      isAnonymized: true,
    });
    await expect(service.anonymizeUser(userId)).rejects.toThrow(
      BadRequestException,
    );

    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });
});
