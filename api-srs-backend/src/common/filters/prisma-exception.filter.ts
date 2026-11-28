import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ConflictException,
  HttpException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GqlContextType, GqlExceptionFilter } from '@nestjs/graphql';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

type PrismaException =
  | Prisma.PrismaClientKnownRequestError
  | Prisma.PrismaClientValidationError
  | Prisma.PrismaClientInitializationError
  | Prisma.PrismaClientUnknownRequestError
  | Prisma.PrismaClientRustPanicError;

/**
 * Filtro Global de Exceções do Prisma (Base Canônica §17 — Data Masking).
 *
 * Por que este filtro é obrigatório?
 * Exceções brutas do Prisma contêm nomes de tabelas, colunas, constraints e trechos de SQL.
 * Interceptá-las aqui evita vazamento de infraestrutura (Information Disclosure) para o cliente,
 * registrando os detalhes técnicos apenas nos logs internos do servidor.
 */
@Catch(
  Prisma.PrismaClientKnownRequestError,
  Prisma.PrismaClientValidationError,
  Prisma.PrismaClientInitializationError,
  Prisma.PrismaClientUnknownRequestError,
  Prisma.PrismaClientRustPanicError,
)
export class PrismaExceptionFilter implements GqlExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: PrismaException, host: ArgumentsHost): HttpException | void {
    const httpException = this.mapToHttpException(exception);

    // Em requisições GraphQL (@nestjs/graphql + Apollo Server 5), devolver a HttpException
    // faz o framework serializá-la com código e mensagem limpos no array `errors`.
    if (host.getType<GqlContextType>() === 'graphql') {
      return httpException;
    }

    // Fallback para eventuais endpoints HTTP REST (ex.: health check futuro)
    const response = host.switchToHttp().getResponse<Response>();
    const status = httpException.getStatus();
    response.status(status).json({
      statusCode: status,
      message: httpException.message,
    });
  }

  private mapToHttpException(exception: PrismaException): HttpException {
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      this.logger.error(
        `Erro Prisma conhecido [${exception.code}]: ${exception.message}`,
      );

      switch (exception.code) {
        case 'P2002':
          return new ConflictException(
            'Já existe um registro com os dados informados.',
          );
        case 'P2025':
          return new NotFoundException(
            'O registro solicitado não foi encontrado.',
          );
        case 'P2003':
          return new BadRequestException(
            'Referência inválida para um registro relacionado.',
          );
        case 'P2023':
          return new BadRequestException('Formato de identificador inválido.');
        case 'P2024':
        case 'P1001':
        case 'P1002':
          return new ServiceUnavailableException(
            'Serviço de dados temporariamente indisponível. Tente novamente em instantes.',
          );
        default:
          return new InternalServerErrorException(
            'Erro interno ao processar a solicitação.',
          );
      }
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      this.logger.error(`Erro de validação Prisma: ${exception.message}`);
      return new BadRequestException(
        'Os dados enviados são inválidos para esta operação.',
      );
    }

    if (exception instanceof Prisma.PrismaClientInitializationError) {
      this.logger.error(`Erro de inicialização Prisma: ${exception.message}`);
      return new ServiceUnavailableException(
        'Serviço de dados temporariamente indisponível. Tente novamente em instantes.',
      );
    }

    this.logger.error(`Erro inesperado Prisma: ${exception.message}`);
    return new InternalServerErrorException(
      'Erro interno ao processar a solicitação.',
    );
  }
}
