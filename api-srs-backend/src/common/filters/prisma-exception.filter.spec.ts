import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaExceptionFilter } from './prisma-exception.filter';

describe('PrismaExceptionFilter — Data Masking (Base Canônica §17)', () => {
  let filter: PrismaExceptionFilter;

  const buildHost = (
    type: 'graphql' | 'http',
    mockStatus?: jest.Mock,
    mockJson?: jest.Mock,
  ): ArgumentsHost => {
    return {
      getType: () => type,
      switchToHttp: () => ({
        getResponse: () => ({
          status: mockStatus ?? jest.fn().mockReturnThis(),
          json: mockJson ?? jest.fn(),
        }),
      }),
    } as unknown as ArgumentsHost;
  };

  beforeEach(() => {
    jest.restoreAllMocks();
    // Silencia logs internos de erro durante os testes unitários sem perder a chamada real
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    filter = new PrismaExceptionFilter();
  });

  it('deve mascarar erros conhecidos do Prisma (P2002, P2025, P2003, P2023, P1001, P2024 e código genérico) sem vazar SQL ou nomes de colunas', () => {
    const gqlHost = buildHost('graphql');

    const cases: Array<{
      code: string;
      rawLeak: string;
      expectedClass: new (msg?: string) => Error;
    }> = [
      {
        code: 'P2002',
        rawLeak:
          'Unique constraint failed on the fields: (`email`) in table `users`',
        expectedClass: ConflictException,
      },
      {
        code: 'P2025',
        rawLeak:
          'An operation failed because it depends on one or more records in card_fsrs_data',
        expectedClass: NotFoundException,
      },
      {
        code: 'P2003',
        rawLeak: 'Foreign key constraint failed on field: `deckId`',
        expectedClass: BadRequestException,
      },
      {
        code: 'P2023',
        rawLeak: 'Inconsistent column data: Error creating UUID in `id`',
        expectedClass: BadRequestException,
      },
      {
        code: 'P1001',
        rawLeak: "Can't reach database server at `db.internal:5432`",
        expectedClass: ServiceUnavailableException,
      },
      {
        code: 'P2024',
        rawLeak: 'Timed out fetching a new connection from connection pool',
        expectedClass: ServiceUnavailableException,
      },
      {
        code: 'P9999',
        rawLeak: 'Secret internal schema detail SELECT * FROM users',
        expectedClass: InternalServerErrorException,
      },
    ];

    for (const item of cases) {
      const prismaError = new Prisma.PrismaClientKnownRequestError(
        item.rawLeak,
        {
          code: item.code,
          clientVersion: '7.10.1',
        },
      );

      const mapped = filter.catch(prismaError, gqlHost);
      expect(mapped).toBeInstanceOf(item.expectedClass);
      expect(mapped?.message).not.toContain(item.rawLeak);
      expect(mapped?.message).not.toContain('Prisma');
    }
  });

  it('deve converter PrismaClientValidationError em BadRequestException e PrismaClientInitializationError em ServiceUnavailableException', () => {
    const gqlHost = buildHost('graphql');

    const validationErr = new Prisma.PrismaClientValidationError(
      'Invalid `prisma.deck.create()` invocation in src/deck/deck.service.ts',
      { clientVersion: '7.10.1' },
    );
    const mappedValidation = filter.catch(validationErr, gqlHost);
    expect(mappedValidation).toBeInstanceOf(BadRequestException);
    expect(mappedValidation?.message).not.toContain('prisma.deck.create');

    const initErr = new Prisma.PrismaClientInitializationError(
      'FATAL: password authentication failed for user postgres',
      '7.10.1',
    );
    const mappedInit = filter.catch(initErr, gqlHost);
    expect(mappedInit).toBeInstanceOf(ServiceUnavailableException);
    expect(mappedInit?.message).not.toContain('password');

    const unknownErr = new Prisma.PrismaClientUnknownRequestError(
      'Panic SQL engine details',
      { clientVersion: '7.10.1' },
    );
    const mappedUnknown = filter.catch(unknownErr, gqlHost);
    expect(mappedUnknown).toBeInstanceOf(InternalServerErrorException);
    expect(mappedUnknown?.message).not.toContain('SQL engine');
  });

  it('deve responder com status HTTP e JSON sanitizado quando o contexto for HTTP REST', () => {
    const mockJson = jest.fn();
    const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
    const httpHost = buildHost('http', mockStatus, mockJson);

    const p2002 = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed on (`email`)',
      { code: 'P2002', clientVersion: '7.10.1' },
    );

    const result = filter.catch(p2002, httpHost);

    expect(result).toBeUndefined();
    expect(mockStatus).toHaveBeenCalledWith(409);
    expect(mockJson).toHaveBeenCalledWith({
      statusCode: 409,
      message: 'Já existe um registro com os dados informados.',
    });
  });
});
