import { expect, type Page, type Route } from "@playwright/test";

export const E2E_USER_EMAIL = "estudante.e2e@uvv.br";
export const E2E_USER_PASSWORD = "SenhaSegura123";

type MockCardState = "NEW" | "LEARNING" | "REVIEW" | "RELEARNING" | "SUSPENDED";

export interface MockFlashcard {
  __typename: "Flashcard";
  id: string;
  frontContent: string;
  backContent: string;
  sourceContext: string | null;
  aiModelSource: string | null;
  isEditedAfterAi: boolean;
  due: string;
  state: MockCardState;
}

export interface MockDeck {
  __typename: "Deck";
  id: string;
  title: string;
  description: string | null;
  sourceLanguage: string | null;
  targetLanguage: string | null;
  isArchived: boolean;
}

export interface MockUserSettings {
  __typename: "User";
  id: string;
  name: string;
  currentStreak: number;
  dailyNewCardLimit: number;
  maxDailyReviews: number;
  timezone: string;
  dailyRolloverTime: string;
}

export interface RecordedReview {
  flashcardId: string;
  rating: number;
  reviewDurationMs: number;
  studyMode: string;
}

export interface MockPolicyOverrides {
  isConsolidationDay?: boolean;
  fatiguedYesterday?: boolean;
  yesterdayReviewCount?: number;
  yesterdayFatiguedCount?: number;
  yesterdayErrorRatePercent?: number;
  suspensionReason?: "NONE" | "FATIGUE" | "CONSOLIDATION_DAY" | "BOTH";
}

export type MockFocusWindowBand =
  "MORNING" | "AFTERNOON" | "EVENING" | "LATE_NIGHT";

export interface MockAnalyticsOverrides {
  reviewedTodayInitial?: number;
  maxDailyReviews?: number;
  bestBand?: MockFocusWindowBand | null;
  currentBand?: MockFocusWindowBand;
  isCurrentlyInFocusWindow?: boolean;
  studiedInFocusWindowToday?: boolean;
  overdueCount?: number;
}

export interface SetupMockBackendOptions {
  policyOverrides?: MockPolicyOverrides;
  analyticsOverrides?: MockAnalyticsOverrides;
}

export interface RecordedSettingsUpdate {
  dailyNewCardLimit: number;
  maxDailyReviews: number;
  timezone: string;
  dailyRolloverTime: string;
}

export interface MockBackendState {
  me: MockUserSettings;
  decks: MockDeck[];
  flashcardsByDeck: Record<string, MockFlashcard[]>;
  policy: {
    isConsolidationDay: boolean;
    fatiguedYesterday: boolean;
    yesterdayReviewCount: number;
    yesterdayFatiguedCount: number;
    yesterdayErrorRatePercent: number;
    suspensionReason: "NONE" | "FATIGUE" | "CONSOLIDATION_DAY" | "BOTH";
  };
  analytics: {
    reviewedToday: number;
    bestBand: MockFocusWindowBand | null;
    currentBand: MockFocusWindowBand;
    isCurrentlyInFocusWindow: boolean;
    studiedInFocusWindowToday: boolean;
    overdueCount: number;
  };
  submittedReviews: RecordedReview[];
  updatedSettings: RecordedSettingsUpdate[];
  logoutScopes: Array<string | null>;
  anonymized: boolean;
  recoverEmails: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getStringProp = (
  obj: Record<string, unknown> | undefined,
  key: string,
): string | null => {
  if (!obj) return null;
  const val = obj[key];
  return typeof val === "string" ? val : null;
};

const getNumberProp = (
  obj: Record<string, unknown> | undefined,
  key: string,
): number | null => {
  if (!obj) return null;
  const val = obj[key];
  return typeof val === "number" ? val : null;
};

const toBase64Url = (raw: string): string =>
  Buffer.from(raw, "utf8").toString("base64url");

/**
 * Gera um JWT estruturalmente válido para que `@supabase/supabase-js` aceite
 * e persista a sessão no navegador durante os testes E2E.
 */
export function createMockJwt(email: string, sub: string): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = toBase64Url(
    JSON.stringify({
      aud: "authenticated",
      exp: nowSeconds + 3600,
      iat: nowSeconds,
      sub,
      email,
      role: "authenticated",
    }),
  );
  return `${header}.${payload}.e2e-mock-signature`;
}

const resolveSuspensionReason = (
  isConsolidationDay: boolean,
  fatiguedYesterday: boolean,
  explicitReason?: "NONE" | "FATIGUE" | "CONSOLIDATION_DAY" | "BOTH",
): "NONE" | "FATIGUE" | "CONSOLIDATION_DAY" | "BOTH" => {
  if (explicitReason) return explicitReason;
  if (isConsolidationDay && fatiguedYesterday) return "BOTH";
  if (isConsolidationDay) return "CONSOLIDATION_DAY";
  if (fatiguedYesterday) return "FATIGUE";
  return "NONE";
};

const createInitialState = (
  options?: SetupMockBackendOptions,
): MockBackendState => {
  const pastDueIso = new Date(Date.now() - 3600_000).toISOString();
  const overrides = options?.policyOverrides;
  const isConsolidationDay = overrides?.isConsolidationDay ?? false;
  const fatiguedYesterday = overrides?.fatiguedYesterday ?? false;
  const suspensionReason = resolveSuspensionReason(
    isConsolidationDay,
    fatiguedYesterday,
    overrides?.suspensionReason,
  );
  const analyticsOverrides = options?.analyticsOverrides;

  return {
    me: {
      __typename: "User",
      id: "e2e-user-1",
      name: "Estudante E2E",
      currentStreak: 9,
      dailyNewCardLimit: 20,
      maxDailyReviews: analyticsOverrides?.maxDailyReviews ?? 100,
      timezone: "America/Sao_Paulo",
      dailyRolloverTime: "04:00",
    },
    policy: {
      isConsolidationDay,
      fatiguedYesterday,
      yesterdayReviewCount: overrides?.yesterdayReviewCount ?? 0,
      yesterdayFatiguedCount: overrides?.yesterdayFatiguedCount ?? 0,
      yesterdayErrorRatePercent: overrides?.yesterdayErrorRatePercent ?? 0,
      suspensionReason,
    },
    analytics: {
      reviewedToday: analyticsOverrides?.reviewedTodayInitial ?? 12,
      bestBand:
        analyticsOverrides?.bestBand !== undefined
          ? analyticsOverrides.bestBand
          : "MORNING",
      currentBand: analyticsOverrides?.currentBand ?? "MORNING",
      isCurrentlyInFocusWindow:
        analyticsOverrides?.isCurrentlyInFocusWindow ?? true,
      studiedInFocusWindowToday:
        analyticsOverrides?.studiedInFocusWindowToday ?? true,
      overdueCount: analyticsOverrides?.overdueCount ?? 2,
    },
    decks: [
      {
        __typename: "Deck",
        id: "deck-e2e-1",
        title: "FSRS & Ciência Cognitiva",
        description: "Fundamentos da curva de esquecimento e modelo DSR.",
        sourceLanguage: "pt-BR",
        targetLanguage: "pt-BR",
        isArchived: false,
      },
      {
        __typename: "Deck",
        id: "deck-e2e-archived",
        title: "Baralho Arquivado E2E",
        description: "Conteúdo arquivado para validação do ciclo RF02.",
        sourceLanguage: "pt-BR",
        targetLanguage: "en-US",
        isArchived: true,
      },
    ],
    flashcardsByDeck: {
      "deck-e2e-1": [
        {
          __typename: "Flashcard",
          id: "card-e2e-1",
          frontContent:
            "Qual equação representa a recuperabilidade no **FSRS-6**?\n\n$$R(t, S) = (1 + F \\cdot t / S)^C$$",
          backContent:
            "Onde $S$ é a **estabilidade** em dias ($R = 90\\%$) e $t$ o tempo decorrido.",
          sourceContext: "YE et al. (2022) — FSRS",
          aiModelSource: null,
          isEditedAfterAi: false,
          due: pastDueIso,
          state: "NEW",
        },
        {
          __typename: "Flashcard",
          id: "card-e2e-2",
          frontContent:
            "O que o princípio de **Active Recall** preconiza antes de revelar a resposta?",
          backContent:
            "Exigir esforço ativo de recuperação da memória antes do feedback visual (KARPICKE & ROEDIGER, 2008).",
          sourceContext: "RF04 / Active Recall",
          aiModelSource: null,
          isEditedAfterAi: false,
          due: pastDueIso,
          state: "REVIEW",
        },
      ],
      "deck-e2e-archived": [
        {
          __typename: "Flashcard",
          id: "card-e2e-arch-1",
          frontContent: "Cartão arquivado de referência",
          backContent: "Deve manter dueCardsCount igual a 0.",
          sourceContext: "RF02",
          aiModelSource: null,
          isEditedAfterAi: false,
          due: pastDueIso,
          state: "REVIEW",
        },
      ],
    },
    submittedReviews: [],
    updatedSettings: [],
    logoutScopes: [],
    anonymized: false,
    recoverEmails: [],
  };
};

const isNewCardsSuspendedInMock = (state: MockBackendState): boolean =>
  state.policy.isConsolidationDay || state.policy.fatiguedYesterday;

const countDueCards = (
  state: MockBackendState,
  deck: MockDeck,
  nowMs: number,
): number => {
  if (deck.isArchived) return 0;
  const suspendNew = isNewCardsSuspendedInMock(state);
  const cards = state.flashcardsByDeck[deck.id] ?? [];
  return cards.filter(
    (c) =>
      c.state !== "SUSPENDED" &&
      (!suspendNew || c.state !== "NEW") &&
      new Date(c.due).getTime() <= nowMs,
  ).length;
};

const collectChaosDueCards = (
  state: MockBackendState,
  nowMs: number,
): MockFlashcard[] => {
  const activeDeckIds = new Set(
    state.decks.filter((d) => !d.isArchived).map((d) => d.id),
  );
  const result: MockFlashcard[] = [];
  for (const [deckId, cards] of Object.entries(state.flashcardsByDeck)) {
    if (!activeDeckIds.has(deckId)) continue;
    for (const card of cards) {
      if (
        card.state !== "NEW" &&
        card.state !== "SUSPENDED" &&
        new Date(card.due).getTime() <= nowMs
      ) {
        result.push(card);
      }
    }
  }
  return result;
};

const fulfillJson = async (
  route: Route,
  status: number,
  body: unknown,
): Promise<void> => {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
};

/**
 * Configura interceptadores determinísticos para Supabase Auth e GraphQL
 * no Chromium real, mantendo isolamento completo do banco e das credenciais reais.
 */
export async function setupMockBackend(
  page: Page,
  options?: SetupMockBackendOptions,
): Promise<MockBackendState> {
  const state = createInitialState(options);
  let deckCounter = 1;

  const mockAuthUser = {
    id: "e2e-auth-1",
    aud: "authenticated",
    role: "authenticated",
    email: E2E_USER_EMAIL,
    email_confirmed_at: "2026-10-01T12:00:00.000Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { name: "Estudante E2E" },
    created_at: "2026-10-01T12:00:00.000Z",
    updated_at: "2026-10-01T12:00:00.000Z",
  };

  await page.route("**/auth/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const method = request.method().toUpperCase();

    if (pathname.endsWith("/token") && method === "POST") {
      const nowSeconds = Math.floor(Date.now() / 1000);
      await fulfillJson(route, 200, {
        access_token: createMockJwt(E2E_USER_EMAIL, mockAuthUser.id),
        token_type: "bearer",
        expires_in: 3600,
        expires_at: nowSeconds + 3600,
        refresh_token: "e2e-refresh-token",
        user: mockAuthUser,
      });
      return;
    }

    if (pathname.endsWith("/recover") && method === "POST") {
      const parsed: unknown = request.postDataJSON();
      if (isRecord(parsed)) {
        const email = getStringProp(parsed, "email");
        if (email) {
          state.recoverEmails.push(email);
        }
      }
      await fulfillJson(route, 200, {});
      return;
    }

    if (pathname.endsWith("/user") && (method === "GET" || method === "PUT")) {
      await fulfillJson(route, 200, mockAuthUser);
      return;
    }

    if (pathname.endsWith("/logout") && method === "POST") {
      state.logoutScopes.push(url.searchParams.get("scope"));
      await route.fulfill({ status: 204, body: "" });
      return;
    }

    await fulfillJson(route, 200, {});
  });

  await page.route("**/graphql", async (route) => {
    const request = route.request();
    const rawBody: unknown = request.postDataJSON();
    if (!isRecord(rawBody)) {
      await fulfillJson(route, 400, {
        errors: [{ message: "Payload GraphQL inválido no mock E2E." }],
      });
      return;
    }

    const operationName = getStringProp(rawBody, "operationName") ?? "";
    const variables = isRecord(rawBody.variables)
      ? rawBody.variables
      : undefined;
    const nowMs = Date.now();

    if (operationName === "GetMe") {
      await fulfillJson(route, 200, { data: { me: state.me } });
      return;
    }

    if (operationName === "GetMyDecks") {
      const myDecks = state.decks.map((deck) => {
        const cards = state.flashcardsByDeck[deck.id] ?? [];
        return {
          ...deck,
          dueCardsCount: countDueCards(state, deck, nowMs),
          _count: {
            __typename: "DeckCount",
            flashcards: cards.length,
          },
        };
      });
      await fulfillJson(route, 200, { data: { myDecks } });
      return;
    }

    if (operationName === "GetDeckDetails") {
      const deckId = getStringProp(variables, "id") ?? "";
      const found = state.decks.find((d) => d.id === deckId);
      if (!found) {
        await fulfillJson(route, 200, {
          errors: [{ message: "Baralho não encontrado." }],
        });
        return;
      }
      const cards = state.flashcardsByDeck[found.id] ?? [];
      await fulfillJson(route, 200, {
        data: {
          deck: {
            ...found,
            dueCardsCount: countDueCards(state, found, nowMs),
            flashcards: cards,
          },
        },
      });
      return;
    }

    if (operationName === "CreateDeck") {
      const input =
        variables && isRecord(variables.data) ? variables.data : undefined;
      const title = getStringProp(input, "title") ?? "Novo Baralho";
      const description = getStringProp(input, "description");
      const sourceLanguage = getStringProp(input, "sourceLanguage") ?? "pt-BR";
      const targetLanguage = getStringProp(input, "targetLanguage");

      deckCounter += 1;
      const newDeck: MockDeck = {
        __typename: "Deck",
        id: `deck-e2e-created-${String(deckCounter)}`,
        title,
        description,
        sourceLanguage,
        targetLanguage,
        isArchived: false,
      };
      state.decks.unshift(newDeck);
      state.flashcardsByDeck[newDeck.id] = [];

      await fulfillJson(route, 200, {
        data: {
          createDeck: {
            ...newDeck,
            dueCardsCount: 0,
            _count: { __typename: "DeckCount", flashcards: 0 },
          },
        },
      });
      return;
    }

    if (operationName === "ToggleDeckArchive") {
      const deckId = getStringProp(variables, "id") ?? "";
      const found = state.decks.find((d) => d.id === deckId);
      if (!found) {
        await fulfillJson(route, 200, {
          errors: [{ message: "Baralho não encontrado." }],
        });
        return;
      }
      found.isArchived = !found.isArchived;
      await fulfillJson(route, 200, {
        data: {
          toggleDeckArchive: {
            ...found,
            dueCardsCount: countDueCards(state, found, nowMs),
          },
        },
      });
      return;
    }

    if (operationName === "GetDailyStudyPolicy") {
      const newCardsSuspended = isNewCardsSuspendedInMock(state);
      const chaosCards = collectChaosDueCards(state, nowMs);
      await fulfillJson(route, 200, {
        data: {
          dailyStudyPolicy: {
            __typename: "DailyStudyPolicy",
            baseNewCardLimit: state.me.dailyNewCardLimit,
            effectiveNewCardLimit: newCardsSuspended
              ? 0
              : state.me.dailyNewCardLimit,
            newCardsSuspended,
            isConsolidationDay: state.policy.isConsolidationDay,
            fatiguedYesterday: state.policy.fatiguedYesterday,
            yesterdayReviewCount: state.policy.yesterdayReviewCount,
            yesterdayFatiguedCount: state.policy.yesterdayFatiguedCount,
            yesterdayErrorRatePercent: state.policy.yesterdayErrorRatePercent,
            suspensionReason: state.policy.suspensionReason,
            chaosDueCount: chaosCards.length,
          },
        },
      });
      return;
    }

    if (operationName === "GetChaosStudyQueue") {
      const limit = getNumberProp(variables, "limit") ?? 50;
      const chaosCards = collectChaosDueCards(state, nowMs).slice(0, limit);
      await fulfillJson(route, 200, {
        data: {
          chaosStudyQueue: chaosCards.map((c) => ({
            __typename: "Flashcard",
            id: c.id,
            frontContent: c.frontContent,
            backContent: c.backContent,
            sourceContext: c.sourceContext,
            due: c.due,
            state: c.state,
          })),
        },
      });
      return;
    }

    if (operationName === "GetDueFlashcards") {
      const deckId = getStringProp(variables, "deckId") ?? "";
      const deck = state.decks.find((d) => d.id === deckId);
      const suspendNew = isNewCardsSuspendedInMock(state);
      const cards =
        deck && !deck.isArchived
          ? (state.flashcardsByDeck[deckId] ?? []).filter(
              (c) =>
                c.state !== "SUSPENDED" &&
                (!suspendNew || c.state !== "NEW") &&
                new Date(c.due).getTime() <= nowMs,
            )
          : [];

      await fulfillJson(route, 200, {
        data: {
          dueFlashcards: cards.map((c) => ({
            __typename: "Flashcard",
            id: c.id,
            frontContent: c.frontContent,
            backContent: c.backContent,
            sourceContext: c.sourceContext,
            due: c.due,
            state: c.state,
          })),
        },
      });
      return;
    }

    if (operationName === "GetStudyAnalytics") {
      const days = getNumberProp(variables, "days") ?? 30;
      const forecastDays = getNumberProp(variables, "forecastDays") ?? 14;
      const reviewedToday = state.analytics.reviewedToday;
      const maxDailyReviews = state.me.maxDailyReviews;
      const isOverDailyGoal = reviewedToday > maxDailyReviews;
      const fatiguedReviewsToday = isOverDailyGoal
        ? reviewedToday - maxDailyReviews
        : 0;
      const goalCompletionPercent =
        maxDailyReviews > 0
          ? Math.round((reviewedToday / maxDailyReviews) * 100)
          : 0;
      const baseMultiplier = 1.5;
      const focusWindowBonus =
        !isOverDailyGoal && state.analytics.studiedInFocusWindowToday
          ? 0.25
          : 0;
      const totalMultiplier = isOverDailyGoal
        ? 1.0
        : Number((baseMultiplier + focusWindowBonus).toFixed(2));

      const formatDayOffset = (offset: number): string =>
        new Date(Date.now() + offset * 86400_000).toISOString().slice(0, 10);

      const dailyActivity = Array.from({ length: 28 }, (_, idx) => {
        const offset = idx - 27;
        const reviewCount =
          offset === 0 ? reviewedToday : idx % 4 === 0 ? 0 : 12;
        return {
          __typename: "DailyActivityPoint",
          date: formatDayOffset(offset),
          reviewCount,
          fatiguedCount:
            offset === 0 && isOverDailyGoal ? fatiguedReviewsToday : 0,
          metDailyGoal: reviewCount > 0,
        };
      });

      const dailyRetention = Array.from({ length: days }, (_, idx) => ({
        __typename: "DailyRetentionPoint",
        date: formatDayOffset(idx - (days - 1)),
        reviewCount: idx % 2 === 0 ? 10 : 0,
        passedCount: idx % 2 === 0 ? 9 : 0,
        retentionRatePercent: idx % 2 === 0 ? 90 : 0,
      }));

      const forecastDaysList = Array.from(
        { length: forecastDays },
        (_, idx) => ({
          __typename: "DailyForecastPoint",
          date: formatDayOffset(idx),
          dueCount: idx === 0 ? 5 : 2,
        }),
      );

      const bestBand = state.analytics.bestBand;
      const hasEnoughData = bestBand !== null;
      const bandRows: MockFocusWindowBand[] = [
        "MORNING",
        "AFTERNOON",
        "EVENING",
        "LATE_NIGHT",
      ];

      await fulfillJson(route, 200, {
        data: {
          studyAnalytics: {
            __typename: "StudyAnalytics",
            todayProgress: {
              __typename: "TodayStudyProgress",
              reviewedToday,
              maxDailyReviews,
              goalCompletionPercent,
              isOverDailyGoal,
              fatiguedReviewsToday,
              studiedInFocusWindowToday:
                state.analytics.studiedInFocusWindowToday,
            },
            consistency: {
              __typename: "ConsistencyStats",
              currentStreak: state.me.currentStreak,
              longestStreak: 18,
              totalXp: 1450,
              baseMultiplier,
              focusWindowBonus,
              totalMultiplier,
              isCrammingAlertActive: isOverDailyGoal,
              activeDaysLast28: dailyActivity.filter((d) => d.metDailyGoal)
                .length,
              dailyActivity,
            },
            retention: {
              __typename: "RetentionStats",
              windowDays: days,
              totalReviews: 150,
              passedReviews: 135,
              overallRetentionRatePercent: 90,
              dailyRetention,
            },
            forecast: {
              __typename: "ReviewForecastStats",
              windowDays: forecastDays,
              overdueCount: state.analytics.overdueCount,
              totalNextDays: forecastDaysList.reduce(
                (acc, item) => acc + item.dueCount,
                0,
              ),
              days: forecastDaysList,
            },
            focusWindow: {
              __typename: "FocusWindowStats",
              hasEnoughData,
              minReviewsRequired: 15,
              bestBand,
              currentBand: state.analytics.currentBand,
              isCurrentlyInFocusWindow:
                state.analytics.isCurrentlyInFocusWindow,
              bands: bandRows.map((band) => ({
                __typename: "FocusWindowBandStat",
                band,
                reviewCount: band === "MORNING" ? 45 : 15,
                passedCount: band === "MORNING" ? 42 : 12,
                retentionRatePercent: band === "MORNING" ? 93 : 80,
                avgLatencyMs: band === "MORNING" ? 2800 : 5400,
                isEligible: true,
                isBest: bestBand === band,
              })),
            },
          },
        },
      });
      return;
    }

    if (operationName === "SubmitReview") {
      const flashcardId = getStringProp(variables, "flashcardId") ?? "";
      const rating = getNumberProp(variables, "rating") ?? 3;
      const reviewDurationMs =
        getNumberProp(variables, "reviewDurationMs") ?? 0;
      const studyMode = getStringProp(variables, "studyMode") ?? "STANDARD";

      state.submittedReviews.push({
        flashcardId,
        rating,
        reviewDurationMs,
        studyMode,
      });

      let targetCard: MockFlashcard | undefined;
      for (const cards of Object.values(state.flashcardsByDeck)) {
        const match = cards.find((c) => c.id === flashcardId);
        if (match) {
          targetCard = match;
          break;
        }
      }

      let resultingState: MockCardState = "REVIEW";
      if (targetCard) {
        if (rating <= 2) {
          resultingState =
            targetCard.state === "REVIEW" || targetCard.state === "RELEARNING"
              ? "RELEARNING"
              : "LEARNING";
          targetCard.due = new Date(Date.now() - 60_000).toISOString();
        } else if (rating === 3 && targetCard.state === "NEW") {
          // FSRS-6 com enable_short_term: true — NEW + Bom avança para LEARNING (Learn Ahead)
          resultingState = "LEARNING";
          targetCard.due = new Date(Date.now() - 60_000).toISOString();
        } else {
          resultingState = "REVIEW";
          targetCard.due = new Date(
            Date.now() + 4 * 24 * 3600_000,
          ).toISOString();
        }
        targetCard.state = resultingState;
      }

      state.analytics.reviewedToday += 1;
      const isFatiguedReview =
        state.analytics.reviewedToday > state.me.maxDailyReviews;
      const appliedMultiplier = isFatiguedReview
        ? 1.0
        : state.analytics.isCurrentlyInFocusWindow
          ? 1.75
          : 1.5;

      await fulfillJson(route, 200, {
        data: {
          submitReview: {
            __typename: "ReviewResult",
            state: resultingState,
            todayReviewCount: state.analytics.reviewedToday,
            maxDailyReviews: state.me.maxDailyReviews,
            appliedMultiplier,
            isFatiguedReview,
          },
        },
      });
      return;
    }

    if (operationName === "UpdateMySettings") {
      const input =
        variables && isRecord(variables.data) ? variables.data : undefined;
      const dailyNewCardLimit =
        getNumberProp(input, "dailyNewCardLimit") ?? state.me.dailyNewCardLimit;
      const maxDailyReviews =
        getNumberProp(input, "maxDailyReviews") ?? state.me.maxDailyReviews;
      const timezone = getStringProp(input, "timezone") ?? state.me.timezone;
      const dailyRolloverTime =
        getStringProp(input, "dailyRolloverTime") ?? state.me.dailyRolloverTime;

      const updatePayload: RecordedSettingsUpdate = {
        dailyNewCardLimit,
        maxDailyReviews,
        timezone,
        dailyRolloverTime,
      };
      state.updatedSettings.push(updatePayload);
      state.me = {
        ...state.me,
        ...updatePayload,
      };

      await fulfillJson(route, 200, {
        data: {
          updateMySettings: {
            __typename: "User",
            id: state.me.id,
            ...updatePayload,
          },
        },
      });
      return;
    }

    if (operationName === "AnonymizeMe") {
      state.anonymized = true;
      await fulfillJson(route, 200, {
        data: {
          anonymizeMe: true,
        },
      });
      return;
    }

    await fulfillJson(route, 200, {
      errors: [{ message: `Operação GraphQL não mockada: ${operationName}` }],
    });
  });

  return state;
}

/**
 * Executa o fluxo de login real pela tela `/login` usando o usuário E2E padrão.
 */
export async function loginAsTestStudent(page: Page): Promise<void> {
  await page.goto("/login");
  await page.locator("#email").fill(E2E_USER_EMAIL);
  await page.locator("#password").fill(E2E_USER_PASSWORD);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/dashboard");
  await expect(
    page.getByRole("heading", { name: /Olá, Estudante E2E/i }),
  ).toBeVisible();
}
