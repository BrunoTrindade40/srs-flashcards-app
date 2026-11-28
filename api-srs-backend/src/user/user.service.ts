import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, User as PrismaUser } from '@prisma/client';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  LGPD_ANONYMIZED_CONTENT,
  LGPD_ANONYMIZED_EMAIL_DOMAIN,
  LGPD_TRANSACTION_TIMEOUT_MS,
} from '../common/constants/domain.constants';
import { UpdateUserSettingsInput } from './models/user.model';

@Injectable()
export class UserService implements OnModuleInit {
  private readonly logger = new Logger(UserService.name);
  // Cliente administrativo do Supabase usado EXCLUSIVAMENTE para operações
  // privilegiadas server-side (ex.: exclusão física de credenciais Auth na LGPD).
  // Mantido `null` quando a chave não está configurada para não derrubar o boot
  // das demais rotas do servidor.
  private supabaseAdmin: SupabaseClient | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Inicializa o cliente administrativo do Supabase no ciclo de vida do NestJS.
   * Prioriza `SUPABASE_SECRET_KEY` (`sb_secret_...`) e mantém fallback para o
   * nome legado (`SUPABASE_SERVICE_ROLE_KEY`).
   */
  onModuleInit(): void {
    const supabaseUrl = this.configService.get<string>('SUPABASE_URL');
    const supabaseSecretKey =
      this.configService.get<string>('SUPABASE_SECRET_KEY') ??
      this.configService.get<string>('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !supabaseSecretKey) {
      this.logger.warn(
        'SUPABASE_URL ou SUPABASE_SECRET_KEY ausente(s) no .env do backend. ' +
          'O fluxo de Anonimização Irreversível (RF15 / LGPD) permanecerá bloqueado até a configuração.',
      );
      return;
    }

    // `autoRefreshToken: false` e `persistSession: false` são obrigatórios no backend
    // porque o servidor Node.js atua de forma stateless (sem sessão persistida em navegador).
    this.supabaseAdmin = createClient(supabaseUrl, supabaseSecretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }

  /**
   * Sincroniza o usuário autenticado no Supabase Auth com a tabela `users` do PostgreSQL.
   *
   * Por que não chamamos `prisma.user.upsert()` diretamente em toda requisição?
   * 1. Performance (Fast-Path): na maioria das requisições autenticadas o registro já
   *    existe e nem `email` nem `name` mudaram — evitar `UPDATE` desnecessário poupa
   *    escrita e locks de linha no PostgreSQL.
   * 2. Idempotência contra Race Condition (`P2002`): no primeiro acesso após confirmação
   *    de e-mail, o frontend dispara queries paralelas (`GET_ME` e `GET_MY_DECKS`) que
   *    passam simultaneamente pelo `GqlAuthGuard`. Como `users` possui duas colunas
   *    `@unique` (`authId` e `email`), duas tentativas concorrentes de criação podem
   *    colidir em `users_email_key` (`P2002`). Ao capturar `P2002` e consultar novamente
   *    por `authId`, recuperamos o registro recém-criado pela requisição irmã sem falhar;
   *    se o `authId` ainda não existir, relançamos o erro (conflito genuíno de e-mail
   *    pertencente a outra conta) para o `PrismaExceptionFilter`.
   */
  async upsertUserByAuthId(
    authId: string,
    email: string,
    name: string,
  ): Promise<PrismaUser> {
    const existingUser = await this.prisma.user.findUnique({
      where: { authId },
    });

    if (
      existingUser &&
      existingUser.email === email &&
      existingUser.name === name
    ) {
      return existingUser;
    }

    try {
      // `return await` é obrigatório aqui para que rejeições do Prisma sejam
      // capturadas pelo bloco `catch` abaixo.
      return await this.prisma.user.upsert({
        where: { authId },
        update: { email, name }, // Mantém dados sincronizados com o Supabase
        create: {
          authId,
          email,
          name,
          // timezone, maxDailyReviews, etc., assumem o @default() do schema.prisma
        },
      });
    } catch (error: unknown) {
      // Recuperação idempotente apenas quando o conflito único (P2002) decorre
      // de uma requisição concorrente que acabou de criar este mesmo `authId`.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const concurrentUser = await this.prisma.user.findUnique({
          where: { authId },
        });

        if (concurrentUser) {
          this.logger.debug(
            `Race condition P2002 resolvida de forma idempotente no primeiro login (authId=${authId}).`,
          );
          return concurrentUser;
        }
      }

      throw error;
    }
  }

  async findByAuthId(authId: string): Promise<PrismaUser | null> {
    return this.prisma.user.findUnique({
      where: { authId },
    });
  }

  async findById(id: string): Promise<PrismaUser> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    return user;
  }

  async updateSettings(
    userId: string,
    data: UpdateUserSettingsInput,
  ): Promise<PrismaUser> {
    return this.prisma.user.update({
      where: { id: userId },
      data,
    });
  }

  /**
   * Anonimização Irreversível (RF15 / RNF08 / Base Canônica §41 — LGPD Art. 18, VI).
   *
   * Por que NÃO usamos Soft Delete (`isDeleted = true`) nem apenas um `update` in-place?
   * Porque a LGPD exige a remoção física dos Identificadores Pessoais (PIIs) e das
   * credenciais no Supabase Auth, preservando apenas a telemetria estatística anônima
   * (`ReviewLog` e `CardFSRSData`) utilizada na calibração do modelo estocástico FSRS-6
   * otimizado por gradiente descendente.
   *
   * Etapas executadas atomicamente dentro de `prisma.$transaction`:
   * 1. Cria um usuário "fantasma" com novo UUID randômico e PIIs zerados (`name: null`);
   * 2. Sanitiza textos de decks/cartões privados e transfere a posse dos Decks
   *    (`isArchived: true`, `isPublic: false`) para o fantasma — evitando que o
   *    `onDelete: Cascade` de `User -> Deck -> Flashcard` destrua `ReviewLog`/`CardFSRSData`;
   * 3. Transfere `CardFSRSData` e `ReviewLog` do usuário original para o UUID fantasma;
   * 4. Executa o Hard Delete físico do usuário original na tabela `users`;
   * 5. Executa o Hard Delete definitivo das credenciais no Supabase Auth (dentro do callback
   *    da transação para que qualquer falha na API externa dispare rollback no PostgreSQL).
   */
  async anonymizeUser(userId: string): Promise<boolean> {
    // Fail-Fast: aborta antes de abrir transação no banco se a chave administrativa não existir
    if (!this.supabaseAdmin) {
      this.logger.error(
        'Tentativa de anonimização LGPD abortada: cliente Supabase Admin não inicializado (SUPABASE_SECRET_KEY ausente).',
      );
      throw new InternalServerErrorException(
        'Serviço de exclusão definitiva temporariamente indisponível. Contate o suporte.',
      );
    }

    // Leitura enxuta (`select` estrito — Base Canônica §5) somente dos campos necessários
    const originalUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        authId: true,
        isAnonymized: true,
      },
    });

    if (!originalUser) {
      throw new NotFoundException('Usuário não encontrado.');
    }

    if (originalUser.isAnonymized) {
      throw new BadRequestException(
        'Esta conta já passou por anonimização irreversível.',
      );
    }

    const supabaseAdmin = this.supabaseAdmin;
    const ghostUuid = randomUUID();
    const ghostEmail = `anon-${ghostUuid}@${LGPD_ANONYMIZED_EMAIL_DOMAIN}`;
    const ghostAuthId = `anon_${ghostUuid}`;

    await this.prisma.$transaction(
      async (tx) => {
        // Etapa 1: Cria o registro fantasma desvinculado de qualquer dado pessoal (PII)
        const ghostUser = await tx.user.create({
          data: {
            id: ghostUuid,
            authId: ghostAuthId,
            email: ghostEmail,
            name: null,
            isAnonymized: true,
          },
          select: { id: true },
        });

        // Etapa 2A: Busca decks privados para sanitizar textos livres potencialmente pessoais
        // antes de reatribuir a posse estrutural ao usuário fantasma
        const privateDecks = await tx.deck.findMany({
          where: {
            creatorId: userId,
            isPublic: false,
          },
          select: { id: true },
        });

        const privateDeckIds = privateDecks.map((deck) => deck.id);

        if (privateDeckIds.length > 0) {
          // Limpa conteúdo de frente, verso, contexto e mídias dos cartões privados
          await tx.flashcard.updateMany({
            where: { deckId: { in: privateDeckIds } },
            data: {
              frontContent: LGPD_ANONYMIZED_CONTENT,
              backContent: LGPD_ANONYMIZED_CONTENT,
              sourceContext: null,
              imageUrl: null,
              audioUrl: null,
              isPublished: false,
            },
          });

          // Limpa título e descrição dos decks privados
          await tx.deck.updateMany({
            where: { id: { in: privateDeckIds } },
            data: {
              title: LGPD_ANONYMIZED_CONTENT,
              description: null,
            },
          });
        }

        // Etapa 2B: Transfere todos os decks criados pelo usuário para o fantasma e arquiva.
        // Isso neutraliza a cascata `User -> Deck -> Flashcard -> ReviewLog/CardFSRSData`
        // durante o Hard Delete da Etapa 4, preservando a integridade referencial da telemetria.
        await tx.deck.updateMany({
          where: { creatorId: userId },
          data: {
            creatorId: ghostUser.id,
            isArchived: true,
            isPublic: false,
          },
        });

        // Etapa 3: Transfere toda a telemetria FSRS-6 para o UUID randômico do usuário fantasma
        await tx.cardFSRSData.updateMany({
          where: { userId },
          data: { userId: ghostUser.id },
        });

        await tx.reviewLog.updateMany({
          where: { userId },
          data: { userId: ghostUser.id },
        });

        // Etapa 4: Hard Delete físico do usuário original na tabela `users`.
        // Vínculos pessoais restantes (Enrollment, StudySession, BiometricLog) são removidos
        // pelo CASCADE do PostgreSQL; ReviewLog.sessionId recebe null via SetNull.
        await tx.user.delete({
          where: { id: userId },
        });

        // Etapa 5: Hard Delete definitivo das credenciais no Supabase Auth.
        // O 2º parâmetro `false` (`shouldSoftDelete = false`) proíbe Soft Delete no provedor Auth.
        // Manter esta etapa dentro da transação garante rollback completo no banco em caso de erro.
        const { error: authDeleteError } =
          await supabaseAdmin.auth.admin.deleteUser(originalUser.authId, false);

        if (authDeleteError) {
          this.logger.error(
            `Falha ao excluir credenciais no Supabase Auth durante anonimização LGPD: ${authDeleteError.message}`,
          );
          throw new InternalServerErrorException(
            'Não foi possível concluir a exclusão da conta no provedor de autenticação. Tente novamente.',
          );
        }
      },
      {
        // Timeout estendido (15s) para suportar a chamada HTTP ao Supabase Auth dentro da transação
        timeout: LGPD_TRANSACTION_TIMEOUT_MS,
      },
    );

    return true;
  }
}
