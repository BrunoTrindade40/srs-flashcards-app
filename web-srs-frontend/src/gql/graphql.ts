/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  /** A date-time string at UTC, such as 2019-12-03T09:54:33Z, compliant with the date-time format. */
  DateTime: { input: any; output: any; }
};

/** Estado FSRS do card após leech protection. NEW · LEARNING · REVIEW · RELEARNING · SUSPENDED (leech). */
export type CardState =
  | 'LEARNING'
  | 'NEW'
  | 'RELEARNING'
  | 'REVIEW'
  | 'SUSPENDED';

/** Métricas de consistência (streak), multiplicador comportamental (RN11) e alerta anti-cramming. */
export type ConsistencyStats = {
  __typename?: 'ConsistencyStats';
  activeDaysLast28: Scalars['Int']['output'];
  baseMultiplier: Scalars['Float']['output'];
  currentStreak: Scalars['Int']['output'];
  dailyActivity: Array<DailyActivityPoint>;
  focusWindowBonus: Scalars['Float']['output'];
  isCrammingAlertActive: Scalars['Boolean']['output'];
  longestStreak: Scalars['Int']['output'];
  totalMultiplier: Scalars['Float']['output'];
  totalXp: Scalars['Int']['output'];
};

export type CreateDeckInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  sourceLanguage?: InputMaybe<Scalars['String']['input']>;
  targetLanguage?: InputMaybe<Scalars['String']['input']>;
  title: Scalars['String']['input'];
};

export type CreateFlashcardInput = {
  aiModelSource?: InputMaybe<Scalars['String']['input']>;
  audioUrl?: InputMaybe<Scalars['String']['input']>;
  backContent: Scalars['String']['input'];
  deckId: Scalars['String']['input'];
  frontContent: Scalars['String']['input'];
  imageUrl?: InputMaybe<Scalars['String']['input']>;
  isEditedAfterAi?: InputMaybe<Scalars['Boolean']['input']>;
  sourceContext?: InputMaybe<Scalars['String']['input']>;
};

/** Ponto diário de volume de revisões na trilha de consistência. */
export type DailyActivityPoint = {
  __typename?: 'DailyActivityPoint';
  date: Scalars['String']['output'];
  fatiguedCount: Scalars['Int']['output'];
  metDailyGoal: Scalars['Boolean']['output'];
  reviewCount: Scalars['Int']['output'];
};

/** Ponto diário da carga futura de revisões agendadas. */
export type DailyForecastPoint = {
  __typename?: 'DailyForecastPoint';
  date: Scalars['String']['output'];
  dueCount: Scalars['Int']['output'];
};

/** Ponto diário de taxa de retenção positiva (ratings 2..4). */
export type DailyRetentionPoint = {
  __typename?: 'DailyRetentionPoint';
  date: Scalars['String']['output'];
  passedCount: Scalars['Int']['output'];
  retentionRatePercent: Scalars['Int']['output'];
  reviewCount: Scalars['Int']['output'];
};

/** Política diária SSOT de carga cognitiva (RN09, RN10 e contagem do Modo Chaos RF09). */
export type DailyStudyPolicy = {
  __typename?: 'DailyStudyPolicy';
  baseNewCardLimit: Scalars['Int']['output'];
  chaosDueCount: Scalars['Int']['output'];
  effectiveNewCardLimit: Scalars['Int']['output'];
  fatiguedYesterday: Scalars['Boolean']['output'];
  isConsolidationDay: Scalars['Boolean']['output'];
  newCardsSuspended: Scalars['Boolean']['output'];
  suspensionReason: NewCardsSuspensionReason;
  yesterdayErrorRatePercent: Scalars['Int']['output'];
  yesterdayFatiguedCount: Scalars['Int']['output'];
  yesterdayReviewCount: Scalars['Int']['output'];
};

/** Modelo principal do baralho de estudos */
export type Deck = {
  __typename?: 'Deck';
  _count?: Maybe<DeckCount>;
  /** Timestamp de criação do registo */
  createdAt: Scalars['DateTime']['output'];
  /** Vínculo com o identificador único do utilizador criador */
  creatorId: Scalars['ID']['output'];
  /** Descrição opcional do propósito do baralho */
  description?: Maybe<Scalars['String']['output']>;
  dueCardsCount: Scalars['Int']['output'];
  /** Lista de flashcards pertencentes a este baralho */
  flashcards?: Maybe<Array<Flashcard>>;
  /** Identificador único do baralho (UUID) */
  id: Scalars['ID']['output'];
  /** Sinalizador de arquivamento lógico do baralho */
  isArchived: Scalars['Boolean']['output'];
  /** Idioma de origem do conteúdo */
  sourceLanguage?: Maybe<Scalars['String']['output']>;
  /** Idioma alvo do aprendizado */
  targetLanguage?: Maybe<Scalars['String']['output']>;
  /** Título identificador do baralho */
  title: Scalars['String']['output'];
  /** Timestamp da última modificação do registo */
  updatedAt: Scalars['DateTime']['output'];
};

/** Agregador de contagem de relações do baralho */
export type DeckCount = {
  __typename?: 'DeckCount';
  /** Quantidade total de flashcards associados a este baralho */
  flashcards: Scalars['Int']['output'];
};

export type Flashcard = {
  __typename?: 'Flashcard';
  aiModelSource?: Maybe<Scalars['String']['output']>;
  audioUrl?: Maybe<Scalars['String']['output']>;
  backContent: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  deckId: Scalars['String']['output'];
  /** Data agendada pelo FSRS */
  due?: Maybe<Scalars['DateTime']['output']>;
  frontContent: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  imageUrl?: Maybe<Scalars['String']['output']>;
  isEditedAfterAi: Scalars['Boolean']['output'];
  isPublished: Scalars['Boolean']['output'];
  sourceContext?: Maybe<Scalars['String']['output']>;
  /** Estado FSRS do card: NEW · LEARNING · REVIEW · RELEARNING · SUSPENDED (leech) */
  state?: Maybe<CardState>;
  updatedAt: Scalars['DateTime']['output'];
};

/** Faixa horária local do estudante para ancoragem temporal e Janela de Foco (RN12). */
export type FocusWindowBand =
  | 'AFTERNOON'
  | 'EVENING'
  | 'LATE_NIGHT'
  | 'MORNING';

/** Desempenho agregado em uma faixa horária específica (RN12). */
export type FocusWindowBandStat = {
  __typename?: 'FocusWindowBandStat';
  avgLatencyMs: Scalars['Int']['output'];
  band: FocusWindowBand;
  isBest: Scalars['Boolean']['output'];
  isEligible: Scalars['Boolean']['output'];
  passedCount: Scalars['Int']['output'];
  retentionRatePercent: Scalars['Int']['output'];
  reviewCount: Scalars['Int']['output'];
};

/** Diagnóstico da Janela de Foco de maior eficiência cognitiva (RN12). */
export type FocusWindowStats = {
  __typename?: 'FocusWindowStats';
  bands: Array<FocusWindowBandStat>;
  bestBand?: Maybe<FocusWindowBand>;
  currentBand: FocusWindowBand;
  hasEnoughData: Scalars['Boolean']['output'];
  isCurrentlyInFocusWindow: Scalars['Boolean']['output'];
  minReviewsRequired: Scalars['Int']['output'];
};

export type Mutation = {
  __typename?: 'Mutation';
  anonymizeMe: Scalars['Boolean']['output'];
  createDeck: Deck;
  createFlashcard: Flashcard;
  enrollInDeck: Scalars['Boolean']['output'];
  removeDeck: Scalars['Boolean']['output'];
  removeFlashcard: Flashcard;
  submitReview: ReviewResult;
  toggleDeckArchive: Deck;
  unenrollFromDeck: Scalars['Boolean']['output'];
  updateDeck: Deck;
  updateFlashcard: Flashcard;
  updateMySettings: User;
};


export type MutationCreateDeckArgs = {
  data: CreateDeckInput;
};


export type MutationCreateFlashcardArgs = {
  data: CreateFlashcardInput;
};


export type MutationEnrollInDeckArgs = {
  deckId: Scalars['ID']['input'];
};


export type MutationRemoveDeckArgs = {
  id: Scalars['ID']['input'];
};


export type MutationRemoveFlashcardArgs = {
  id: Scalars['ID']['input'];
};


export type MutationSubmitReviewArgs = {
  flashcardId: Scalars['ID']['input'];
  rating: Scalars['Int']['input'];
  reviewDurationMs?: Scalars['Int']['input'];
  studyMode?: InputMaybe<StudyMode>;
};


export type MutationToggleDeckArchiveArgs = {
  id: Scalars['ID']['input'];
};


export type MutationUnenrollFromDeckArgs = {
  deckId: Scalars['ID']['input'];
};


export type MutationUpdateDeckArgs = {
  data: UpdateDeckInput;
};


export type MutationUpdateFlashcardArgs = {
  data: UpdateFlashcardInput;
};


export type MutationUpdateMySettingsArgs = {
  data: UpdateUserSettingsInput;
};

/** Motivo ativo para suspensão automática de cartões novos no ciclo diário (RN09 / RN10). */
export type NewCardsSuspensionReason =
  | 'BOTH'
  | 'CONSOLIDATION_DAY'
  | 'FATIGUE'
  | 'NONE';

export type Query = {
  __typename?: 'Query';
  chaosStudyQueue: Array<Flashcard>;
  dailyStudyPolicy: DailyStudyPolicy;
  deck: Deck;
  deckFlashcards: Array<Flashcard>;
  dueFlashcards: Array<Flashcard>;
  me: User;
  myDecks: Array<Deck>;
  studyAnalytics: StudyAnalytics;
};


export type QueryChaosStudyQueueArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryDeckArgs = {
  id: Scalars['ID']['input'];
};


export type QueryDeckFlashcardsArgs = {
  deckId: Scalars['ID']['input'];
};


export type QueryDueFlashcardsArgs = {
  deckId: Scalars['ID']['input'];
};


export type QueryStudyAnalyticsArgs = {
  days?: InputMaybe<Scalars['Int']['input']>;
  forecastDays?: InputMaybe<Scalars['Int']['input']>;
};

/** Resumo e série histórica de taxa de retenção (RF06). */
export type RetentionStats = {
  __typename?: 'RetentionStats';
  dailyRetention: Array<DailyRetentionPoint>;
  overallRetentionRatePercent: Scalars['Int']['output'];
  passedReviews: Scalars['Int']['output'];
  totalReviews: Scalars['Int']['output'];
  windowDays: Scalars['Int']['output'];
};

/** Carga de revisões atrasadas e projeção para os próximos dias (RF06). */
export type ReviewForecastStats = {
  __typename?: 'ReviewForecastStats';
  days: Array<DailyForecastPoint>;
  overdueCount: Scalars['Int']['output'];
  totalNextDays: Scalars['Int']['output'];
  windowDays: Scalars['Int']['output'];
};

export type ReviewResult = {
  __typename?: 'ReviewResult';
  appliedMultiplier: Scalars['Float']['output'];
  isFatiguedReview: Scalars['Boolean']['output'];
  maxDailyReviews: Scalars['Int']['output'];
  state: CardState;
  todayReviewCount: Scalars['Int']['output'];
};

/** Contrato consolidado SSOT do Dashboard de Estatísticas (RF06), Multiplicador (RN11) e Janela de Foco (RN12). */
export type StudyAnalytics = {
  __typename?: 'StudyAnalytics';
  consistency: ConsistencyStats;
  focusWindow: FocusWindowStats;
  forecast: ReviewForecastStats;
  retention: RetentionStats;
  todayProgress: TodayStudyProgress;
};

/** Modo de execução da revisão: STANDARD (baralho único) ou CHAOS (intercalado global). */
export type StudyMode =
  | 'CHAOS'
  | 'STANDARD';

/** Progresso quantitativo do ciclo diário atual para suporte à meta (RN11) e microcopy afetivo (UI06). */
export type TodayStudyProgress = {
  __typename?: 'TodayStudyProgress';
  fatiguedReviewsToday: Scalars['Int']['output'];
  goalCompletionPercent: Scalars['Int']['output'];
  isOverDailyGoal: Scalars['Boolean']['output'];
  maxDailyReviews: Scalars['Int']['output'];
  reviewedToday: Scalars['Int']['output'];
  studiedInFocusWindowToday: Scalars['Boolean']['output'];
};

export type UpdateDeckInput = {
  description?: InputMaybe<Scalars['String']['input']>;
  /** ID do baralho que sofrerá a mutação */
  id: Scalars['ID']['input'];
  isArchived?: InputMaybe<Scalars['Boolean']['input']>;
  sourceLanguage?: InputMaybe<Scalars['String']['input']>;
  targetLanguage?: InputMaybe<Scalars['String']['input']>;
  title?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateFlashcardInput = {
  aiModelSource?: InputMaybe<Scalars['String']['input']>;
  audioUrl?: InputMaybe<Scalars['String']['input']>;
  backContent?: InputMaybe<Scalars['String']['input']>;
  deckId?: InputMaybe<Scalars['String']['input']>;
  frontContent?: InputMaybe<Scalars['String']['input']>;
  id: Scalars['String']['input'];
  imageUrl?: InputMaybe<Scalars['String']['input']>;
  isEditedAfterAi?: InputMaybe<Scalars['Boolean']['input']>;
  resetProgress?: InputMaybe<Scalars['Boolean']['input']>;
  sourceContext?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateUserSettingsInput = {
  dailyNewCardLimit?: InputMaybe<Scalars['Int']['input']>;
  dailyRolloverTime?: InputMaybe<Scalars['String']['input']>;
  maxDailyReviews?: InputMaybe<Scalars['Int']['input']>;
  timezone?: InputMaybe<Scalars['String']['input']>;
};

export type User = {
  __typename?: 'User';
  createdAt: Scalars['DateTime']['output'];
  currentStreak: Scalars['Int']['output'];
  dailyNewCardLimit: Scalars['Int']['output'];
  dailyRolloverTime?: Maybe<Scalars['String']['output']>;
  email: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  isAnonymized: Scalars['Boolean']['output'];
  lastDataExportAt?: Maybe<Scalars['DateTime']['output']>;
  lastNotificationSentAt?: Maybe<Scalars['DateTime']['output']>;
  longestStreak: Scalars['Int']['output'];
  maxDailyReviews: Scalars['Int']['output'];
  name?: Maybe<Scalars['String']['output']>;
  timezone: Scalars['String']['output'];
  totalXp: Scalars['Int']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type GetMyDecksQueryVariables = Exact<{ [key: string]: never; }>;


export type GetMyDecksQuery = { __typename?: 'Query', myDecks: Array<{ __typename?: 'Deck', id: string, title: string, description?: string | null, sourceLanguage?: string | null, targetLanguage?: string | null, isArchived: boolean, dueCardsCount: number, _count?: { __typename?: 'DeckCount', flashcards: number } | null }> };

export type GetDeckDetailsQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type GetDeckDetailsQuery = { __typename?: 'Query', deck: { __typename?: 'Deck', id: string, title: string, description?: string | null, sourceLanguage?: string | null, targetLanguage?: string | null, isArchived: boolean, dueCardsCount: number, flashcards?: Array<{ __typename?: 'Flashcard', id: string, frontContent: string, backContent: string, sourceContext?: string | null, aiModelSource?: string | null, isEditedAfterAi: boolean, state?: CardState | null }> | null } };

export type CreateDeckMutationVariables = Exact<{
  data: CreateDeckInput;
}>;


export type CreateDeckMutation = { __typename?: 'Mutation', createDeck: { __typename?: 'Deck', id: string, title: string, description?: string | null, sourceLanguage?: string | null, targetLanguage?: string | null, isArchived: boolean, dueCardsCount: number, _count?: { __typename?: 'DeckCount', flashcards: number } | null } };

export type UpdateDeckMutationVariables = Exact<{
  data: UpdateDeckInput;
}>;


export type UpdateDeckMutation = { __typename?: 'Mutation', updateDeck: { __typename?: 'Deck', id: string, title: string, description?: string | null, sourceLanguage?: string | null, targetLanguage?: string | null, isArchived: boolean } };

export type ToggleDeckArchiveMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type ToggleDeckArchiveMutation = { __typename?: 'Mutation', toggleDeckArchive: { __typename?: 'Deck', id: string, title: string, description?: string | null, sourceLanguage?: string | null, targetLanguage?: string | null, isArchived: boolean, dueCardsCount: number } };

export type DeleteDeckMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type DeleteDeckMutation = { __typename?: 'Mutation', removeDeck: boolean };

export type CreateFlashcardMutationVariables = Exact<{
  data: CreateFlashcardInput;
}>;


export type CreateFlashcardMutation = { __typename?: 'Mutation', createFlashcard: { __typename?: 'Flashcard', id: string, frontContent: string, backContent: string, sourceContext?: string | null, imageUrl?: string | null, audioUrl?: string | null, aiModelSource?: string | null, isEditedAfterAi: boolean, state?: CardState | null } };

export type UpdateFlashcardMutationVariables = Exact<{
  data: UpdateFlashcardInput;
}>;


export type UpdateFlashcardMutation = { __typename?: 'Mutation', updateFlashcard: { __typename?: 'Flashcard', id: string, frontContent: string, backContent: string, sourceContext?: string | null, imageUrl?: string | null, audioUrl?: string | null, aiModelSource?: string | null, isEditedAfterAi: boolean, state?: CardState | null } };

export type RemoveFlashcardMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type RemoveFlashcardMutation = { __typename?: 'Mutation', removeFlashcard: { __typename?: 'Flashcard', id: string } };

export type GetMeQueryVariables = Exact<{ [key: string]: never; }>;


export type GetMeQuery = { __typename?: 'Query', me: { __typename?: 'User', id: string, name?: string | null, currentStreak: number, dailyNewCardLimit: number, maxDailyReviews: number, timezone: string, dailyRolloverTime?: string | null } };

export type UpdateMySettingsMutationVariables = Exact<{
  data: UpdateUserSettingsInput;
}>;


export type UpdateMySettingsMutation = { __typename?: 'Mutation', updateMySettings: { __typename?: 'User', id: string, dailyNewCardLimit: number, maxDailyReviews: number, timezone: string, dailyRolloverTime?: string | null } };

export type AnonymizeMeMutationVariables = Exact<{ [key: string]: never; }>;


export type AnonymizeMeMutation = { __typename?: 'Mutation', anonymizeMe: boolean };

export type GetDueFlashcardsQueryVariables = Exact<{
  deckId: Scalars['ID']['input'];
}>;


export type GetDueFlashcardsQuery = { __typename?: 'Query', dueFlashcards: Array<{ __typename?: 'Flashcard', id: string, frontContent: string, backContent: string, sourceContext?: string | null, due?: any | null, state?: CardState | null }> };

export type GetChaosStudyQueueQueryVariables = Exact<{
  limit?: InputMaybe<Scalars['Int']['input']>;
}>;


export type GetChaosStudyQueueQuery = { __typename?: 'Query', chaosStudyQueue: Array<{ __typename?: 'Flashcard', id: string, frontContent: string, backContent: string, sourceContext?: string | null, due?: any | null, state?: CardState | null }> };

export type GetDailyStudyPolicyQueryVariables = Exact<{ [key: string]: never; }>;


export type GetDailyStudyPolicyQuery = { __typename?: 'Query', dailyStudyPolicy: { __typename?: 'DailyStudyPolicy', baseNewCardLimit: number, effectiveNewCardLimit: number, newCardsSuspended: boolean, isConsolidationDay: boolean, fatiguedYesterday: boolean, yesterdayReviewCount: number, yesterdayFatiguedCount: number, yesterdayErrorRatePercent: number, suspensionReason: NewCardsSuspensionReason, chaosDueCount: number } };

export type GetStudyAnalyticsQueryVariables = Exact<{
  days?: InputMaybe<Scalars['Int']['input']>;
  forecastDays?: InputMaybe<Scalars['Int']['input']>;
}>;


export type GetStudyAnalyticsQuery = { __typename?: 'Query', studyAnalytics: { __typename?: 'StudyAnalytics', todayProgress: { __typename?: 'TodayStudyProgress', reviewedToday: number, maxDailyReviews: number, goalCompletionPercent: number, isOverDailyGoal: boolean, fatiguedReviewsToday: number, studiedInFocusWindowToday: boolean }, consistency: { __typename?: 'ConsistencyStats', currentStreak: number, longestStreak: number, totalXp: number, baseMultiplier: number, focusWindowBonus: number, totalMultiplier: number, isCrammingAlertActive: boolean, activeDaysLast28: number, dailyActivity: Array<{ __typename?: 'DailyActivityPoint', date: string, reviewCount: number, fatiguedCount: number, metDailyGoal: boolean }> }, retention: { __typename?: 'RetentionStats', windowDays: number, totalReviews: number, passedReviews: number, overallRetentionRatePercent: number, dailyRetention: Array<{ __typename?: 'DailyRetentionPoint', date: string, reviewCount: number, passedCount: number, retentionRatePercent: number }> }, forecast: { __typename?: 'ReviewForecastStats', windowDays: number, overdueCount: number, totalNextDays: number, days: Array<{ __typename?: 'DailyForecastPoint', date: string, dueCount: number }> }, focusWindow: { __typename?: 'FocusWindowStats', hasEnoughData: boolean, minReviewsRequired: number, bestBand?: FocusWindowBand | null, currentBand: FocusWindowBand, isCurrentlyInFocusWindow: boolean, bands: Array<{ __typename?: 'FocusWindowBandStat', band: FocusWindowBand, reviewCount: number, passedCount: number, retentionRatePercent: number, avgLatencyMs: number, isEligible: boolean, isBest: boolean }> } } };

export type SubmitReviewMutationVariables = Exact<{
  flashcardId: Scalars['ID']['input'];
  rating: Scalars['Int']['input'];
  reviewDurationMs: Scalars['Int']['input'];
  studyMode?: InputMaybe<StudyMode>;
}>;


export type SubmitReviewMutation = { __typename?: 'Mutation', submitReview: { __typename?: 'ReviewResult', state: CardState, todayReviewCount: number, maxDailyReviews: number, appliedMultiplier: number, isFatiguedReview: boolean } };


export const GetMyDecksDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetMyDecks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"myDecks"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"sourceLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"targetLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"isArchived"}},{"kind":"Field","name":{"kind":"Name","value":"dueCardsCount"}},{"kind":"Field","name":{"kind":"Name","value":"_count"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"flashcards"}}]}}]}}]}}]} as unknown as DocumentNode<GetMyDecksQuery, GetMyDecksQueryVariables>;
export const GetDeckDetailsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetDeckDetails"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deck"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"sourceLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"targetLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"isArchived"}},{"kind":"Field","name":{"kind":"Name","value":"dueCardsCount"}},{"kind":"Field","name":{"kind":"Name","value":"flashcards"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"frontContent"}},{"kind":"Field","name":{"kind":"Name","value":"backContent"}},{"kind":"Field","name":{"kind":"Name","value":"sourceContext"}},{"kind":"Field","name":{"kind":"Name","value":"aiModelSource"}},{"kind":"Field","name":{"kind":"Name","value":"isEditedAfterAi"}},{"kind":"Field","name":{"kind":"Name","value":"state"}}]}}]}}]}}]} as unknown as DocumentNode<GetDeckDetailsQuery, GetDeckDetailsQueryVariables>;
export const CreateDeckDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDeck"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateDeckInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDeck"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"sourceLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"targetLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"isArchived"}},{"kind":"Field","name":{"kind":"Name","value":"dueCardsCount"}},{"kind":"Field","name":{"kind":"Name","value":"_count"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"flashcards"}}]}}]}}]}}]} as unknown as DocumentNode<CreateDeckMutation, CreateDeckMutationVariables>;
export const UpdateDeckDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDeck"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateDeckInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDeck"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"sourceLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"targetLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"isArchived"}}]}}]}}]} as unknown as DocumentNode<UpdateDeckMutation, UpdateDeckMutationVariables>;
export const ToggleDeckArchiveDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ToggleDeckArchive"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"toggleDeckArchive"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"title"}},{"kind":"Field","name":{"kind":"Name","value":"description"}},{"kind":"Field","name":{"kind":"Name","value":"sourceLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"targetLanguage"}},{"kind":"Field","name":{"kind":"Name","value":"isArchived"}},{"kind":"Field","name":{"kind":"Name","value":"dueCardsCount"}}]}}]}}]} as unknown as DocumentNode<ToggleDeckArchiveMutation, ToggleDeckArchiveMutationVariables>;
export const DeleteDeckDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteDeck"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeDeck"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}]}]}}]} as unknown as DocumentNode<DeleteDeckMutation, DeleteDeckMutationVariables>;
export const CreateFlashcardDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateFlashcard"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateFlashcardInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createFlashcard"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"frontContent"}},{"kind":"Field","name":{"kind":"Name","value":"backContent"}},{"kind":"Field","name":{"kind":"Name","value":"sourceContext"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"audioUrl"}},{"kind":"Field","name":{"kind":"Name","value":"aiModelSource"}},{"kind":"Field","name":{"kind":"Name","value":"isEditedAfterAi"}},{"kind":"Field","name":{"kind":"Name","value":"state"}}]}}]}}]} as unknown as DocumentNode<CreateFlashcardMutation, CreateFlashcardMutationVariables>;
export const UpdateFlashcardDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateFlashcard"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateFlashcardInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateFlashcard"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"frontContent"}},{"kind":"Field","name":{"kind":"Name","value":"backContent"}},{"kind":"Field","name":{"kind":"Name","value":"sourceContext"}},{"kind":"Field","name":{"kind":"Name","value":"imageUrl"}},{"kind":"Field","name":{"kind":"Name","value":"audioUrl"}},{"kind":"Field","name":{"kind":"Name","value":"aiModelSource"}},{"kind":"Field","name":{"kind":"Name","value":"isEditedAfterAi"}},{"kind":"Field","name":{"kind":"Name","value":"state"}}]}}]}}]} as unknown as DocumentNode<UpdateFlashcardMutation, UpdateFlashcardMutationVariables>;
export const RemoveFlashcardDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RemoveFlashcard"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeFlashcard"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<RemoveFlashcardMutation, RemoveFlashcardMutationVariables>;
export const GetMeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetMe"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"me"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"currentStreak"}},{"kind":"Field","name":{"kind":"Name","value":"dailyNewCardLimit"}},{"kind":"Field","name":{"kind":"Name","value":"maxDailyReviews"}},{"kind":"Field","name":{"kind":"Name","value":"timezone"}},{"kind":"Field","name":{"kind":"Name","value":"dailyRolloverTime"}}]}}]}}]} as unknown as DocumentNode<GetMeQuery, GetMeQueryVariables>;
export const UpdateMySettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateMySettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UpdateUserSettingsInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateMySettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"dailyNewCardLimit"}},{"kind":"Field","name":{"kind":"Name","value":"maxDailyReviews"}},{"kind":"Field","name":{"kind":"Name","value":"timezone"}},{"kind":"Field","name":{"kind":"Name","value":"dailyRolloverTime"}}]}}]}}]} as unknown as DocumentNode<UpdateMySettingsMutation, UpdateMySettingsMutationVariables>;
export const AnonymizeMeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AnonymizeMe"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"anonymizeMe"}}]}}]} as unknown as DocumentNode<AnonymizeMeMutation, AnonymizeMeMutationVariables>;
export const GetDueFlashcardsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetDueFlashcards"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"deckId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"dueFlashcards"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"deckId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"deckId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"frontContent"}},{"kind":"Field","name":{"kind":"Name","value":"backContent"}},{"kind":"Field","name":{"kind":"Name","value":"sourceContext"}},{"kind":"Field","name":{"kind":"Name","value":"due"}},{"kind":"Field","name":{"kind":"Name","value":"state"}}]}}]}}]} as unknown as DocumentNode<GetDueFlashcardsQuery, GetDueFlashcardsQueryVariables>;
export const GetChaosStudyQueueDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetChaosStudyQueue"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"limit"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"50"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"chaosStudyQueue"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"limit"},"value":{"kind":"Variable","name":{"kind":"Name","value":"limit"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"frontContent"}},{"kind":"Field","name":{"kind":"Name","value":"backContent"}},{"kind":"Field","name":{"kind":"Name","value":"sourceContext"}},{"kind":"Field","name":{"kind":"Name","value":"due"}},{"kind":"Field","name":{"kind":"Name","value":"state"}}]}}]}}]} as unknown as DocumentNode<GetChaosStudyQueueQuery, GetChaosStudyQueueQueryVariables>;
export const GetDailyStudyPolicyDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetDailyStudyPolicy"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"dailyStudyPolicy"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"baseNewCardLimit"}},{"kind":"Field","name":{"kind":"Name","value":"effectiveNewCardLimit"}},{"kind":"Field","name":{"kind":"Name","value":"newCardsSuspended"}},{"kind":"Field","name":{"kind":"Name","value":"isConsolidationDay"}},{"kind":"Field","name":{"kind":"Name","value":"fatiguedYesterday"}},{"kind":"Field","name":{"kind":"Name","value":"yesterdayReviewCount"}},{"kind":"Field","name":{"kind":"Name","value":"yesterdayFatiguedCount"}},{"kind":"Field","name":{"kind":"Name","value":"yesterdayErrorRatePercent"}},{"kind":"Field","name":{"kind":"Name","value":"suspensionReason"}},{"kind":"Field","name":{"kind":"Name","value":"chaosDueCount"}}]}}]}}]} as unknown as DocumentNode<GetDailyStudyPolicyQuery, GetDailyStudyPolicyQueryVariables>;
export const GetStudyAnalyticsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"GetStudyAnalytics"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"days"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"30"}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"forecastDays"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}},"defaultValue":{"kind":"IntValue","value":"14"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"studyAnalytics"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"days"},"value":{"kind":"Variable","name":{"kind":"Name","value":"days"}}},{"kind":"Argument","name":{"kind":"Name","value":"forecastDays"},"value":{"kind":"Variable","name":{"kind":"Name","value":"forecastDays"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"todayProgress"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reviewedToday"}},{"kind":"Field","name":{"kind":"Name","value":"maxDailyReviews"}},{"kind":"Field","name":{"kind":"Name","value":"goalCompletionPercent"}},{"kind":"Field","name":{"kind":"Name","value":"isOverDailyGoal"}},{"kind":"Field","name":{"kind":"Name","value":"fatiguedReviewsToday"}},{"kind":"Field","name":{"kind":"Name","value":"studiedInFocusWindowToday"}}]}},{"kind":"Field","name":{"kind":"Name","value":"consistency"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"currentStreak"}},{"kind":"Field","name":{"kind":"Name","value":"longestStreak"}},{"kind":"Field","name":{"kind":"Name","value":"totalXp"}},{"kind":"Field","name":{"kind":"Name","value":"baseMultiplier"}},{"kind":"Field","name":{"kind":"Name","value":"focusWindowBonus"}},{"kind":"Field","name":{"kind":"Name","value":"totalMultiplier"}},{"kind":"Field","name":{"kind":"Name","value":"isCrammingAlertActive"}},{"kind":"Field","name":{"kind":"Name","value":"activeDaysLast28"}},{"kind":"Field","name":{"kind":"Name","value":"dailyActivity"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"date"}},{"kind":"Field","name":{"kind":"Name","value":"reviewCount"}},{"kind":"Field","name":{"kind":"Name","value":"fatiguedCount"}},{"kind":"Field","name":{"kind":"Name","value":"metDailyGoal"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"retention"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"windowDays"}},{"kind":"Field","name":{"kind":"Name","value":"totalReviews"}},{"kind":"Field","name":{"kind":"Name","value":"passedReviews"}},{"kind":"Field","name":{"kind":"Name","value":"overallRetentionRatePercent"}},{"kind":"Field","name":{"kind":"Name","value":"dailyRetention"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"date"}},{"kind":"Field","name":{"kind":"Name","value":"reviewCount"}},{"kind":"Field","name":{"kind":"Name","value":"passedCount"}},{"kind":"Field","name":{"kind":"Name","value":"retentionRatePercent"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"forecast"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"windowDays"}},{"kind":"Field","name":{"kind":"Name","value":"overdueCount"}},{"kind":"Field","name":{"kind":"Name","value":"totalNextDays"}},{"kind":"Field","name":{"kind":"Name","value":"days"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"date"}},{"kind":"Field","name":{"kind":"Name","value":"dueCount"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"focusWindow"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasEnoughData"}},{"kind":"Field","name":{"kind":"Name","value":"minReviewsRequired"}},{"kind":"Field","name":{"kind":"Name","value":"bestBand"}},{"kind":"Field","name":{"kind":"Name","value":"currentBand"}},{"kind":"Field","name":{"kind":"Name","value":"isCurrentlyInFocusWindow"}},{"kind":"Field","name":{"kind":"Name","value":"bands"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"band"}},{"kind":"Field","name":{"kind":"Name","value":"reviewCount"}},{"kind":"Field","name":{"kind":"Name","value":"passedCount"}},{"kind":"Field","name":{"kind":"Name","value":"retentionRatePercent"}},{"kind":"Field","name":{"kind":"Name","value":"avgLatencyMs"}},{"kind":"Field","name":{"kind":"Name","value":"isEligible"}},{"kind":"Field","name":{"kind":"Name","value":"isBest"}}]}}]}}]}}]}}]} as unknown as DocumentNode<GetStudyAnalyticsQuery, GetStudyAnalyticsQueryVariables>;
export const SubmitReviewDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SubmitReview"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"flashcardId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"ID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rating"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"reviewDurationMs"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"studyMode"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"StudyMode"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitReview"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"flashcardId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"flashcardId"}}},{"kind":"Argument","name":{"kind":"Name","value":"rating"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rating"}}},{"kind":"Argument","name":{"kind":"Name","value":"reviewDurationMs"},"value":{"kind":"Variable","name":{"kind":"Name","value":"reviewDurationMs"}}},{"kind":"Argument","name":{"kind":"Name","value":"studyMode"},"value":{"kind":"Variable","name":{"kind":"Name","value":"studyMode"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"todayReviewCount"}},{"kind":"Field","name":{"kind":"Name","value":"maxDailyReviews"}},{"kind":"Field","name":{"kind":"Name","value":"appliedMultiplier"}},{"kind":"Field","name":{"kind":"Name","value":"isFatiguedReview"}}]}}]}}]} as unknown as DocumentNode<SubmitReviewMutation, SubmitReviewMutationVariables>;