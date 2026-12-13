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

export interface SetupMockBackendOptions {
  policyOverrides?: MockPolicyOverrides;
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

  return {
    me: {
      __typename: "User",
      id: "e2e-user-1",
      name: "Estudante E2E",
      currentStreak: 9,
      dailyNewCardLimit: 20,
      maxDailyReviews: 100,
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

      await fulfillJson(route, 200, {
        data: {
          submitReview: {
            __typename: "ReviewResult",
            state: resultingState,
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
