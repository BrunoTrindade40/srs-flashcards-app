import { CardState } from '@prisma/client';
import {
  DEFAULT_ROLLOVER_TIME,
  DEFAULT_TIMEZONE,
  ENROLLMENT_STATUS,
} from './constants/domain.constants';
import { RolloverService } from './services/rollover.service';
import { parseSeedCliArgs } from '../../prisma/seed';
import {
  generateSeedDataset,
  SEED_DECK_TITLES,
  SEED_SUSPENDED_DUE_DATE,
} from '../../prisma/seed-generator';

describe('SeedGenerator & CLI (Massa de dados TCC II)', () => {
  const fixedReferenceDate = new Date('2026-12-07T15:00:00.000Z');
  const testUserId = '11111111-2222-4333-8444-555555555555';

  it('deve gerar 4 baralhos, 4 matrículas ativas, 40 flashcards (Markdown + LaTeX) e histórico consistente', () => {
    const dataset = generateSeedDataset({
      userId: testUserId,
      timezone: DEFAULT_TIMEZONE,
      dailyRolloverTime: DEFAULT_ROLLOVER_TIME,
      referenceDate: fixedReferenceDate,
    });

    expect(dataset.decks).toHaveLength(4);
    expect(dataset.decks.map((d) => d.title)).toEqual([...SEED_DECK_TITLES]);
    expect(dataset.decks.filter((d) => !d.isArchived)).toHaveLength(3);
    expect(dataset.decks.filter((d) => d.isArchived)).toHaveLength(1);

    expect(dataset.enrollments).toHaveLength(4);
    expect(
      dataset.enrollments.every(
        (e) => e.userId === testUserId && e.status === ENROLLMENT_STATUS.ACTIVE,
      ),
    ).toBe(true);

    expect(dataset.flashcards).toHaveLength(40);
    expect(
      dataset.flashcards.some(
        (f) => f.frontContent.includes('$') || f.backContent.includes('$'),
      ),
    ).toBe(true);
    expect(
      dataset.flashcards.some(
        (f) => f.frontContent.includes('**') || f.backContent.includes('```'),
      ),
    ).toBe(true);

    expect(dataset.reviewLogs.length).toBeGreaterThan(200);
    expect(dataset.studySessions.length).toBeGreaterThan(20);
  });

  it('deve ser 100% determinístico para a mesma data de referência', () => {
    const first = generateSeedDataset({
      userId: testUserId,
      referenceDate: fixedReferenceDate,
    });
    const second = generateSeedDataset({
      userId: testUserId,
      referenceDate: fixedReferenceDate,
    });

    expect(first.summary).toEqual(second.summary);
    expect(first.userStats).toEqual(second.userStats);
    expect(first.decks.map((d) => d.id)).toEqual(second.decks.map((d) => d.id));
    expect(first.flashcards.map((f) => f.id)).toEqual(
      second.flashcards.map((f) => f.id),
    );
    expect(first.reviewLogs.map((l) => l.id)).toEqual(
      second.reviewLogs.map((l) => l.id),
    );
  });

  it('deve respeitar invariantes do FSRS-6 e Leech Protection (RN07) nos cartões e logs', () => {
    const dataset = generateSeedDataset({
      userId: testUserId,
      referenceDate: fixedReferenceDate,
    });

    const suspendedCards = dataset.cardFsrsData.filter(
      (c) => c.state === CardState.SUSPENDED,
    );
    expect(suspendedCards).toHaveLength(2);

    for (const card of suspendedCards) {
      expect(card.lapses).toBeGreaterThanOrEqual(8);
      expect(card.learningSteps).toBe(0);
      expect(card.due).toBeDefined();
      expect(new Date(card.due ?? 0).toISOString()).toBe(
        SEED_SUSPENDED_DUE_DATE.toISOString(),
      );
    }

    // Garante que todos os logs permanecem na faixa FSRS 0..3 e com latência grampeada (RF05)
    for (const log of dataset.reviewLogs) {
      expect(log.state).toBeGreaterThanOrEqual(0);
      expect(log.state).toBeLessThanOrEqual(3);
      expect(log.reviewDurationMs).toBeGreaterThanOrEqual(0);
      expect(log.reviewDurationMs).toBeLessThanOrEqual(60000);
    }
  });

  it('deve distribuir a fila ativa com cartões NEW, atrasados, hoje e carga futura (RN01 / RF06)', () => {
    const dataset = generateSeedDataset({
      userId: testUserId,
      timezone: DEFAULT_TIMEZONE,
      dailyRolloverTime: DEFAULT_ROLLOVER_TIME,
      referenceDate: fixedReferenceDate,
    });

    const rolloverService = new RolloverService();
    const todayBounds = rolloverService.getStudyDayBounds(
      DEFAULT_TIMEZONE,
      DEFAULT_ROLLOVER_TIME,
      fixedReferenceDate,
    );

    const activeDeckIds = new Set(
      dataset.decks
        .filter((d) => !d.isArchived)
        .map((d) => d.id)
        .filter((id): id is string => typeof id === 'string'),
    );
    const activeFlashcardIds = dataset.flashcards
      .filter((f) => activeDeckIds.has(f.deckId))
      .map((f) => f.id)
      .filter((id): id is string => typeof id === 'string');
    const fsrsByCard = new Map(
      dataset.cardFsrsData.map((c) => [c.flashcardId, c]),
    );

    let newWithoutFsrs = 0;
    let overdue = 0;
    let today = 0;
    let future = 0;

    for (const cardId of activeFlashcardIds) {
      const fsrs = fsrsByCard.get(cardId);
      if (!fsrs) {
        newWithoutFsrs += 1;
        continue;
      }
      if (fsrs.state === CardState.SUSPENDED) {
        continue;
      }
      expect(fsrs.due).toBeDefined();
      const dueMs = new Date(fsrs.due ?? 0).getTime();
      if (dueMs < todayBounds.start.getTime()) {
        overdue += 1;
      } else if (dueMs <= todayBounds.end.getTime()) {
        today += 1;
      } else {
        future += 1;
      }
    }

    expect(newWithoutFsrs).toBe(6);
    expect(overdue).toBeGreaterThanOrEqual(5);
    expect(today).toBeGreaterThanOrEqual(6);
    expect(future).toBeGreaterThanOrEqual(10);
  });

  it('deve produzir sinais comportamentais da Fase 2 (RN08, RN09, RN11 e RN12)', () => {
    const dataset = generateSeedDataset({
      userId: testUserId,
      timezone: DEFAULT_TIMEZONE,
      dailyRolloverTime: DEFAULT_ROLLOVER_TIME,
      referenceDate: fixedReferenceDate,
    });

    expect(dataset.summary.fatiguedReviewsTotal).toBeGreaterThan(0);
    expect(dataset.summary.fatiguedReviewsYesterday).toBeGreaterThan(0);
    expect(dataset.userStats.currentStreak).toBe(9);
    expect(dataset.userStats.longestStreak).toBeGreaterThanOrEqual(18);
    expect(dataset.summary.focusWindow.EVENING.reviews).toBeGreaterThan(0);
    expect(dataset.summary.focusWindow.MORNING.accuracyPercent).toBeGreaterThan(
      dataset.summary.focusWindow.LATE_NIGHT.accuracyPercent,
    );
  });

  it('deve aplicar precedência de --email da CLI sobre SEED_USER_EMAIL no parser', () => {
    const fromEnv = parseSeedCliArgs(['--dry-run'], 'EnvUser@Exemplo.com ');
    expect(fromEnv).toEqual({
      email: 'envuser@exemplo.com',
      reset: false,
      dryRun: true,
      help: false,
    });

    const fromCli = parseSeedCliArgs(
      ['--email=CliUser@Exemplo.com', '--reset'],
      'env@exemplo.com',
    );
    expect(fromCli).toEqual({
      email: 'cliuser@exemplo.com',
      reset: true,
      dryRun: false,
      help: false,
    });
  });
});
