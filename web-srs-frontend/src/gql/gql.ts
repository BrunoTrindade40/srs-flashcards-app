/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 */
const documents = {
    "\n  query GetMyDecks {\n    myDecks {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      _count {\n        flashcards\n      }\n    }\n  }\n": types.GetMyDecksDocument,
    "\n  query GetDeckDetails($id: ID!) {\n    deck(id: $id) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      flashcards {\n        id\n        frontContent\n        backContent\n        sourceContext\n        aiModelSource\n        isEditedAfterAi\n        state\n      }\n    }\n  }\n": types.GetDeckDetailsDocument,
    "\n  mutation CreateDeck($data: CreateDeckInput!) {\n    createDeck(data: $data) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      _count {\n        flashcards\n      }\n    }\n  }\n": types.CreateDeckDocument,
    "\n  mutation UpdateDeck($data: UpdateDeckInput!) {\n    updateDeck(data: $data) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n    }\n  }\n": types.UpdateDeckDocument,
    "\n  mutation ToggleDeckArchive($id: ID!) {\n    toggleDeckArchive(id: $id) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n    }\n  }\n": types.ToggleDeckArchiveDocument,
    "\n  mutation DeleteDeck($id: ID!) {\n    removeDeck(id: $id)\n  }\n": types.DeleteDeckDocument,
    "\n  mutation CreateFlashcard($data: CreateFlashcardInput!) {\n    createFlashcard(data: $data) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      imageUrl\n      audioUrl\n      aiModelSource\n      isEditedAfterAi\n      state\n    }\n  }\n": types.CreateFlashcardDocument,
    "\n  mutation UpdateFlashcard($data: UpdateFlashcardInput!) {\n    updateFlashcard(data: $data) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      imageUrl\n      audioUrl\n      aiModelSource\n      isEditedAfterAi\n      state\n    }\n  }\n": types.UpdateFlashcardDocument,
    "\n  mutation RemoveFlashcard($id: ID!) {\n    removeFlashcard(id: $id) {\n      id\n    }\n  }\n": types.RemoveFlashcardDocument,
    "\n  query GetMe {\n    me {\n      id\n      name\n      currentStreak\n      dailyNewCardLimit\n      maxDailyReviews\n      timezone\n      dailyRolloverTime\n    }\n  }\n": types.GetMeDocument,
    "\n  mutation UpdateMySettings($data: UpdateUserSettingsInput!) {\n    updateMySettings(data: $data) {\n      id\n      dailyNewCardLimit\n      maxDailyReviews\n      timezone\n      dailyRolloverTime\n    }\n  }\n": types.UpdateMySettingsDocument,
    "\n  mutation AnonymizeMe {\n    anonymizeMe\n  }\n": types.AnonymizeMeDocument,
    "\n  query GetDueFlashcards($deckId: ID!) {\n    dueFlashcards(deckId: $deckId) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      due\n      state\n    }\n  }\n": types.GetDueFlashcardsDocument,
    "\n  query GetChaosStudyQueue($limit: Int = 50) {\n    chaosStudyQueue(limit: $limit) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      due\n      state\n    }\n  }\n": types.GetChaosStudyQueueDocument,
    "\n  query GetDailyStudyPolicy {\n    dailyStudyPolicy {\n      baseNewCardLimit\n      effectiveNewCardLimit\n      newCardsSuspended\n      isConsolidationDay\n      fatiguedYesterday\n      yesterdayReviewCount\n      yesterdayFatiguedCount\n      yesterdayErrorRatePercent\n      suspensionReason\n      chaosDueCount\n    }\n  }\n": types.GetDailyStudyPolicyDocument,
    "\n  query GetStudyAnalytics($days: Int = 30, $forecastDays: Int = 14) {\n    studyAnalytics(days: $days, forecastDays: $forecastDays) {\n      todayProgress {\n        reviewedToday\n        maxDailyReviews\n        goalCompletionPercent\n        isOverDailyGoal\n        fatiguedReviewsToday\n        studiedInFocusWindowToday\n      }\n      consistency {\n        currentStreak\n        longestStreak\n        totalXp\n        baseMultiplier\n        focusWindowBonus\n        totalMultiplier\n        isCrammingAlertActive\n        activeDaysLast28\n        dailyActivity {\n          date\n          reviewCount\n          fatiguedCount\n          metDailyGoal\n        }\n      }\n      retention {\n        windowDays\n        totalReviews\n        passedReviews\n        overallRetentionRatePercent\n        dailyRetention {\n          date\n          reviewCount\n          passedCount\n          retentionRatePercent\n        }\n      }\n      forecast {\n        windowDays\n        overdueCount\n        totalNextDays\n        days {\n          date\n          dueCount\n        }\n      }\n      focusWindow {\n        hasEnoughData\n        minReviewsRequired\n        bestBand\n        currentBand\n        isCurrentlyInFocusWindow\n        bands {\n          band\n          reviewCount\n          passedCount\n          retentionRatePercent\n          avgLatencyMs\n          isEligible\n          isBest\n        }\n      }\n    }\n  }\n": types.GetStudyAnalyticsDocument,
    "\n  mutation SubmitReview(\n    $flashcardId: ID!\n    $rating: Int!\n    $reviewDurationMs: Int!\n    $studyMode: StudyMode\n  ) {\n    submitReview(\n      flashcardId: $flashcardId\n      rating: $rating\n      reviewDurationMs: $reviewDurationMs\n      studyMode: $studyMode\n    ) {\n      state\n      todayReviewCount\n      maxDailyReviews\n      appliedMultiplier\n      isFatiguedReview\n    }\n  }\n": types.SubmitReviewDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetMyDecks {\n    myDecks {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      _count {\n        flashcards\n      }\n    }\n  }\n"): (typeof documents)["\n  query GetMyDecks {\n    myDecks {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      _count {\n        flashcards\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetDeckDetails($id: ID!) {\n    deck(id: $id) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      flashcards {\n        id\n        frontContent\n        backContent\n        sourceContext\n        aiModelSource\n        isEditedAfterAi\n        state\n      }\n    }\n  }\n"): (typeof documents)["\n  query GetDeckDetails($id: ID!) {\n    deck(id: $id) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      flashcards {\n        id\n        frontContent\n        backContent\n        sourceContext\n        aiModelSource\n        isEditedAfterAi\n        state\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateDeck($data: CreateDeckInput!) {\n    createDeck(data: $data) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      _count {\n        flashcards\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateDeck($data: CreateDeckInput!) {\n    createDeck(data: $data) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n      _count {\n        flashcards\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateDeck($data: UpdateDeckInput!) {\n    updateDeck(data: $data) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateDeck($data: UpdateDeckInput!) {\n    updateDeck(data: $data) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ToggleDeckArchive($id: ID!) {\n    toggleDeckArchive(id: $id) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n    }\n  }\n"): (typeof documents)["\n  mutation ToggleDeckArchive($id: ID!) {\n    toggleDeckArchive(id: $id) {\n      id\n      title\n      description\n      sourceLanguage\n      targetLanguage\n      isArchived\n      dueCardsCount\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteDeck($id: ID!) {\n    removeDeck(id: $id)\n  }\n"): (typeof documents)["\n  mutation DeleteDeck($id: ID!) {\n    removeDeck(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateFlashcard($data: CreateFlashcardInput!) {\n    createFlashcard(data: $data) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      imageUrl\n      audioUrl\n      aiModelSource\n      isEditedAfterAi\n      state\n    }\n  }\n"): (typeof documents)["\n  mutation CreateFlashcard($data: CreateFlashcardInput!) {\n    createFlashcard(data: $data) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      imageUrl\n      audioUrl\n      aiModelSource\n      isEditedAfterAi\n      state\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateFlashcard($data: UpdateFlashcardInput!) {\n    updateFlashcard(data: $data) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      imageUrl\n      audioUrl\n      aiModelSource\n      isEditedAfterAi\n      state\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateFlashcard($data: UpdateFlashcardInput!) {\n    updateFlashcard(data: $data) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      imageUrl\n      audioUrl\n      aiModelSource\n      isEditedAfterAi\n      state\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveFlashcard($id: ID!) {\n    removeFlashcard(id: $id) {\n      id\n    }\n  }\n"): (typeof documents)["\n  mutation RemoveFlashcard($id: ID!) {\n    removeFlashcard(id: $id) {\n      id\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetMe {\n    me {\n      id\n      name\n      currentStreak\n      dailyNewCardLimit\n      maxDailyReviews\n      timezone\n      dailyRolloverTime\n    }\n  }\n"): (typeof documents)["\n  query GetMe {\n    me {\n      id\n      name\n      currentStreak\n      dailyNewCardLimit\n      maxDailyReviews\n      timezone\n      dailyRolloverTime\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateMySettings($data: UpdateUserSettingsInput!) {\n    updateMySettings(data: $data) {\n      id\n      dailyNewCardLimit\n      maxDailyReviews\n      timezone\n      dailyRolloverTime\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateMySettings($data: UpdateUserSettingsInput!) {\n    updateMySettings(data: $data) {\n      id\n      dailyNewCardLimit\n      maxDailyReviews\n      timezone\n      dailyRolloverTime\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AnonymizeMe {\n    anonymizeMe\n  }\n"): (typeof documents)["\n  mutation AnonymizeMe {\n    anonymizeMe\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetDueFlashcards($deckId: ID!) {\n    dueFlashcards(deckId: $deckId) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      due\n      state\n    }\n  }\n"): (typeof documents)["\n  query GetDueFlashcards($deckId: ID!) {\n    dueFlashcards(deckId: $deckId) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      due\n      state\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetChaosStudyQueue($limit: Int = 50) {\n    chaosStudyQueue(limit: $limit) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      due\n      state\n    }\n  }\n"): (typeof documents)["\n  query GetChaosStudyQueue($limit: Int = 50) {\n    chaosStudyQueue(limit: $limit) {\n      id\n      frontContent\n      backContent\n      sourceContext\n      due\n      state\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetDailyStudyPolicy {\n    dailyStudyPolicy {\n      baseNewCardLimit\n      effectiveNewCardLimit\n      newCardsSuspended\n      isConsolidationDay\n      fatiguedYesterday\n      yesterdayReviewCount\n      yesterdayFatiguedCount\n      yesterdayErrorRatePercent\n      suspensionReason\n      chaosDueCount\n    }\n  }\n"): (typeof documents)["\n  query GetDailyStudyPolicy {\n    dailyStudyPolicy {\n      baseNewCardLimit\n      effectiveNewCardLimit\n      newCardsSuspended\n      isConsolidationDay\n      fatiguedYesterday\n      yesterdayReviewCount\n      yesterdayFatiguedCount\n      yesterdayErrorRatePercent\n      suspensionReason\n      chaosDueCount\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query GetStudyAnalytics($days: Int = 30, $forecastDays: Int = 14) {\n    studyAnalytics(days: $days, forecastDays: $forecastDays) {\n      todayProgress {\n        reviewedToday\n        maxDailyReviews\n        goalCompletionPercent\n        isOverDailyGoal\n        fatiguedReviewsToday\n        studiedInFocusWindowToday\n      }\n      consistency {\n        currentStreak\n        longestStreak\n        totalXp\n        baseMultiplier\n        focusWindowBonus\n        totalMultiplier\n        isCrammingAlertActive\n        activeDaysLast28\n        dailyActivity {\n          date\n          reviewCount\n          fatiguedCount\n          metDailyGoal\n        }\n      }\n      retention {\n        windowDays\n        totalReviews\n        passedReviews\n        overallRetentionRatePercent\n        dailyRetention {\n          date\n          reviewCount\n          passedCount\n          retentionRatePercent\n        }\n      }\n      forecast {\n        windowDays\n        overdueCount\n        totalNextDays\n        days {\n          date\n          dueCount\n        }\n      }\n      focusWindow {\n        hasEnoughData\n        minReviewsRequired\n        bestBand\n        currentBand\n        isCurrentlyInFocusWindow\n        bands {\n          band\n          reviewCount\n          passedCount\n          retentionRatePercent\n          avgLatencyMs\n          isEligible\n          isBest\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query GetStudyAnalytics($days: Int = 30, $forecastDays: Int = 14) {\n    studyAnalytics(days: $days, forecastDays: $forecastDays) {\n      todayProgress {\n        reviewedToday\n        maxDailyReviews\n        goalCompletionPercent\n        isOverDailyGoal\n        fatiguedReviewsToday\n        studiedInFocusWindowToday\n      }\n      consistency {\n        currentStreak\n        longestStreak\n        totalXp\n        baseMultiplier\n        focusWindowBonus\n        totalMultiplier\n        isCrammingAlertActive\n        activeDaysLast28\n        dailyActivity {\n          date\n          reviewCount\n          fatiguedCount\n          metDailyGoal\n        }\n      }\n      retention {\n        windowDays\n        totalReviews\n        passedReviews\n        overallRetentionRatePercent\n        dailyRetention {\n          date\n          reviewCount\n          passedCount\n          retentionRatePercent\n        }\n      }\n      forecast {\n        windowDays\n        overdueCount\n        totalNextDays\n        days {\n          date\n          dueCount\n        }\n      }\n      focusWindow {\n        hasEnoughData\n        minReviewsRequired\n        bestBand\n        currentBand\n        isCurrentlyInFocusWindow\n        bands {\n          band\n          reviewCount\n          passedCount\n          retentionRatePercent\n          avgLatencyMs\n          isEligible\n          isBest\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitReview(\n    $flashcardId: ID!\n    $rating: Int!\n    $reviewDurationMs: Int!\n    $studyMode: StudyMode\n  ) {\n    submitReview(\n      flashcardId: $flashcardId\n      rating: $rating\n      reviewDurationMs: $reviewDurationMs\n      studyMode: $studyMode\n    ) {\n      state\n      todayReviewCount\n      maxDailyReviews\n      appliedMultiplier\n      isFatiguedReview\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitReview(\n    $flashcardId: ID!\n    $rating: Int!\n    $reviewDurationMs: Int!\n    $studyMode: StudyMode\n  ) {\n    submitReview(\n      flashcardId: $flashcardId\n      rating: $rating\n      reviewDurationMs: $reviewDurationMs\n      studyMode: $studyMode\n    ) {\n      state\n      todayReviewCount\n      maxDailyReviews\n      appliedMultiplier\n      isFatiguedReview\n    }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;