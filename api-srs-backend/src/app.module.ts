import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { ThrottlerModule } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { join } from 'path';
import { PrismaModule } from '../prisma/prisma.module';
import {
  RATE_LIMIT_MEDIUM,
  RATE_LIMIT_SHORT,
} from './common/constants/domain.constants';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { GqlThrottlerGuard } from './common/guards/gql-throttler.guard';
// [STAND BY - FASE 3 / RF13]: Geração de Flashcards com IA não faz parte da Fase 1 (MVP)
// import { AiModule } from './ai/ai.module';
import { DeckModule } from './deck/deck.module';
import { FlashcardModule } from './flashcard/flashcard.module';
import { StudyModule } from './study/study.module';
import { UserModule } from './user/user.module';

@Module({
  imports: [
    // Carrega o .env e torna as variáveis globais antes de tudo
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env', // Garante que lê o arquivo na raiz
    }),
    // Base Canônica §17: Rate Limiting global com janelas curta e média calibradas para
    // proteger PostgreSQL e Supabase Auth sem bloquear sessões rápidas de estudo via teclado (UI04).
    ThrottlerModule.forRoot([RATE_LIMIT_SHORT, RATE_LIMIT_MEDIUM]),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      // CORREÇÃO: Desliga o Playground legado e injeta o Apollo Sandbox
      playground: false,
      plugins: [ApolloServerPluginLandingPageLocalDefault()],
      // Expõe `req` e `res` no contexto GraphQL: obrigatório para o GqlThrottlerGuard
      // identificar o IP do cliente e anexar cabeçalhos HTTP de Rate Limit (`X-RateLimit-*`).
      context: ({ req, res }: { req: Request; res: Response }) => ({
        req,
        res,
      }),
    }),
    PrismaModule,
    UserModule,
    DeckModule,
    FlashcardModule,
    StudyModule,
    // [STAND BY - FASE 3 / RF13]: Reativar na Fase 3
    // AiModule,
  ],
  providers: [
    // Base Canônica §17: Filtro global para mascarar exceções internas do Prisma (Data Masking)
    {
      provide: APP_FILTER,
      useClass: PrismaExceptionFilter,
    },
    // Base Canônica §17: Guard global de Rate Limiting adaptado para requisições GraphQL e HTTP
    {
      provide: APP_GUARD,
      useClass: GqlThrottlerGuard,
    },
  ],
})
export class AppModule {}
