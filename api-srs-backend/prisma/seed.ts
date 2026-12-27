import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import {
  DEFAULT_ROLLOVER_TIME,
  DEFAULT_TIMEZONE,
} from '../src/common/constants/domain.constants';
import {
  GeneratedSeedDataset,
  generateSeedDataset,
  SEED_DECK_TITLES,
} from './seed-generator';

export interface SeedCliOptions {
  email: string | null;
  reset: boolean;
  dryRun: boolean;
  help: boolean;
}

/**
 * Faz o parsing determinístico dos argumentos da linha de comando e da variável
 * de ambiente `SEED_USER_EMAIL`.
 *
 * Regra de precedência: `--email` (CLI) sobrescreve `SEED_USER_EMAIL` (.env).
 */
export function parseSeedCliArgs(
  argv: string[],
  envEmail: string | undefined = process.env.SEED_USER_EMAIL,
): SeedCliOptions {
  let cliEmail: string | null = null;
  let reset = false;
  let dryRun = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--reset') {
      reset = true;
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg.startsWith('--email=')) {
      const value = arg.slice('--email='.length).trim();
      cliEmail = value.length > 0 ? value : null;
    } else if (arg === '--email' && i + 1 < argv.length) {
      const next = argv[i + 1].trim();
      cliEmail = next.length > 0 ? next : null;
      i += 1;
    }
  }

  const normalizedEnv = envEmail?.trim();
  const rawEmail =
    cliEmail ??
    (normalizedEnv && normalizedEnv.length > 0 ? normalizedEnv : null);

  return {
    email: rawEmail ? rawEmail.toLowerCase() : null,
    reset,
    dryRun,
    help,
  };
}

const printUsageHelp = (): void => {
  console.log(
    [
      '',
      'Uso: npm run db:seed [-- --email=<email> | --reset | --dry-run | --help]',
      '',
      'Opções:',
      '  --email=<email>  E-mail do usuário já cadastrado em `users` (sobrescreve SEED_USER_EMAIL do .env)',
      '  --reset          Remove e recria apenas os baralhos [Seed TCC2] e sessões associadas desse usuário',
      '  --dry-run        Simula e exibe o relatório estatístico completo sem conectar ao PostgreSQL',
      '  --help, -h       Exibe esta ajuda',
      '',
    ].join('\n'),
  );
};

const printDatasetReport = (
  dataset: GeneratedSeedDataset,
  targetLabel: string,
): void => {
  const { summary, userStats } = dataset;
  console.log('');
  console.log(`=== Relatório do Seed TCC II (${targetLabel}) ===`);
  console.log(
    `Baralhos: ${String(summary.decksTotal)} (${String(summary.activeDecks)} ativos, ${String(summary.archivedDecks)} arquivado)`,
  );
  console.log(`Flashcards: ${String(summary.flashcardsTotal)}`);
  console.log(
    `Sessões de estudo: ${String(summary.studySessionsTotal)} | Logs FSRS-6: ${String(summary.reviewLogsTotal)}`,
  );
  console.log(
    `Streaks simulados: atual = ${String(userStats.currentStreak)} dias | maior = ${String(userStats.longestStreak)} dias | XP gerado = +${String(userStats.totalXpDelta)}`,
  );
  console.log(
    `Fadiga (RN08/RN09): ${String(summary.fatiguedReviewsTotal)} logs totais | ${String(summary.fatiguedReviewsYesterday)} ontem`,
  );
  console.log(
    `Estados finais: NEW=${String(summary.statesCount.NEW)} | LEARNING=${String(summary.statesCount.LEARNING)} | REVIEW=${String(summary.statesCount.REVIEW)} | RELEARNING=${String(summary.statesCount.RELEARNING)} | SUSPENDED=${String(summary.statesCount.SUSPENDED)}`,
  );
  console.log(
    `Fila nos baralhos ativos: atrasados=${String(summary.activeDueBuckets.overdue)} | hoje=${String(summary.activeDueBuckets.today)} | futuros=${String(summary.activeDueBuckets.future)} | novos=${String(summary.activeDueBuckets.newWithoutFsrs)} | suspensos=${String(summary.activeDueBuckets.suspended)}`,
  );
  console.log(
    `Janela de Foco (RN12): Manhã=${String(summary.focusWindow.MORNING.accuracyPercent)}% (${String(summary.focusWindow.MORNING.avgLatencyMs)}ms) | Tarde=${String(summary.focusWindow.AFTERNOON.accuracyPercent)}% (${String(summary.focusWindow.AFTERNOON.avgLatencyMs)}ms) | Noite=${String(summary.focusWindow.EVENING.accuracyPercent)}% (${String(summary.focusWindow.EVENING.avgLatencyMs)}ms) | Madrugada=${String(summary.focusWindow.LATE_NIGHT.accuracyPercent)}% (${String(summary.focusWindow.LATE_NIGHT.avgLatencyMs)}ms)`,
  );
  console.log('');
};

const isLocalDatabaseUrl = (connectionString: string): boolean => {
  try {
    const parsed = new URL(connectionString);
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1'
    );
  } catch {
    return (
      connectionString.includes('localhost') ||
      connectionString.includes('127.0.0.1')
    );
  }
};

async function runSeed(): Promise<void> {
  // Trava de segurança: impede execução acidental em ambiente de produção
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'Erro: o script de seed é exclusivo para desenvolvimento/TCC e está bloqueado com NODE_ENV=production.',
    );
    process.exitCode = 1;
    return;
  }

  const args = parseSeedCliArgs(process.argv.slice(2));

  if (args.help) {
    printUsageHelp();
    return;
  }

  if (args.dryRun) {
    const dryDataset = generateSeedDataset({
      userId: '00000000-0000-4000-8000-000000000000',
      timezone: DEFAULT_TIMEZONE,
      dailyRolloverTime: DEFAULT_ROLLOVER_TIME,
    });
    printDatasetReport(dryDataset, 'Simulação --dry-run sem escrita no banco');
    return;
  }

  if (!args.email) {
    console.error(
      [
        'Erro: e-mail do usuário alvo não informado.',
        'Defina SEED_USER_EMAIL no arquivo api-srs-backend/.env ou informe via linha de comando:',
        '  npm run db:seed -- --email="seu-email@exemplo.com"',
      ].join('\n'),
    );
    process.exitCode = 1;
    return;
  }

  const connectionString =
    process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    console.error(
      'Erro: DIRECT_URL ou DATABASE_URL ausente no ambiente (.env do backend).',
    );
    process.exitCode = 1;
    return;
  }

  // Reaproveita o mesmo padrão de SSL do `PrismaService` para Supabase remoto
  const pool = new Pool({
    connectionString,
    ...(isLocalDatabaseUrl(connectionString)
      ? {}
      : { ssl: { rejectUnauthorized: false } }),
  });

  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const user = await prisma.user.findUnique({
      where: { email: args.email },
      select: {
        id: true,
        email: true,
        isAnonymized: true,
        timezone: true,
        dailyRolloverTime: true,
        totalXp: true,
        longestStreak: true,
      },
    });

    if (!user || user.isAnonymized) {
      console.error(
        `Erro: nenhum usuário ativo encontrado em \`users\` para o e-mail "${args.email}".\n` +
          'Faça login pelo menos uma vez na aplicação web para sincronizar sua conta do Supabase Auth antes de rodar o seed.',
      );
      process.exitCode = 1;
      return;
    }

    const existingSeedDecks = await prisma.deck.findMany({
      where: {
        creatorId: user.id,
        title: { in: [...SEED_DECK_TITLES] },
      },
      select: { id: true, title: true },
    });

    if (existingSeedDecks.length > 0 && !args.reset) {
      console.log(
        `Aviso: o usuário "${user.email}" já possui ${String(existingSeedDecks.length)} baralho(s) [Seed TCC2].\n` +
          'Nenhuma alteração foi feita para evitar duplicatas. Execute com `--reset` para recriar apenas os dados do seed.',
      );
      return;
    }

    const dataset = generateSeedDataset({
      userId: user.id,
      timezone: user.timezone,
      dailyRolloverTime: user.dailyRolloverTime,
    });

    const existingSeedDeckIds = existingSeedDecks.map((deck) => deck.id);

    await prisma.$transaction(
      async (tx) => {
        if (args.reset && existingSeedDeckIds.length > 0) {
          // Coleta apenas as StudySessions associadas a logs de cartões do seed antes de remover os baralhos
          const seedSessionRefs = await tx.reviewLog.findMany({
            where: {
              userId: user.id,
              sessionId: { not: null },
              flashcard: {
                deckId: { in: existingSeedDeckIds },
              },
            },
            select: { sessionId: true },
            distinct: ['sessionId'],
          });

          const seedSessionIds = seedSessionRefs
            .map((ref) => ref.sessionId)
            .filter((id): id is string => id !== null);

          await tx.deck.deleteMany({
            where: {
              id: { in: existingSeedDeckIds },
              creatorId: user.id,
            },
          });

          if (seedSessionIds.length > 0) {
            await tx.studySession.deleteMany({
              where: {
                id: { in: seedSessionIds },
                userId: user.id,
              },
            });
          }
        }

        await tx.deck.createMany({ data: dataset.decks });
        await tx.enrollment.createMany({ data: dataset.enrollments });
        await tx.flashcard.createMany({ data: dataset.flashcards });
        await tx.studySession.createMany({ data: dataset.studySessions });
        await tx.cardFSRSData.createMany({ data: dataset.cardFsrsData });
        await tx.reviewLog.createMany({ data: dataset.reviewLogs });

        await tx.user.update({
          where: { id: user.id },
          data: {
            currentStreak: dataset.userStats.currentStreak,
            longestStreak: Math.max(
              user.longestStreak,
              dataset.userStats.longestStreak,
            ),
            totalXp: args.reset
              ? Math.max(user.totalXp, dataset.userStats.totalXpDelta)
              : { increment: dataset.userStats.totalXpDelta },
          },
        });
      },
      { timeout: 30000 },
    );

    printDatasetReport(dataset, `Persistido no PostgreSQL para ${user.email}`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

if (require.main === module) {
  runSeed().catch((err: unknown) => {
    console.error('Falha ao executar seed do banco de dados:', err);
    process.exitCode = 1;
  });
}
