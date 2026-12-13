import { graphql } from "../../gql";

export const GET_DUE_FLASHCARDS = graphql(`
  query GetDueFlashcards($deckId: ID!) {
    dueFlashcards(deckId: $deckId) {
      id
      frontContent
      backContent
      sourceContext
      due
      state
    }
  }
`);

export const GET_CHAOS_STUDY_QUEUE = graphql(`
  query GetChaosStudyQueue($limit: Int = 50) {
    chaosStudyQueue(limit: $limit) {
      id
      frontContent
      backContent
      sourceContext
      due
      state
    }
  }
`);

export const GET_DAILY_STUDY_POLICY = graphql(`
  query GetDailyStudyPolicy {
    dailyStudyPolicy {
      baseNewCardLimit
      effectiveNewCardLimit
      newCardsSuspended
      isConsolidationDay
      fatiguedYesterday
      yesterdayReviewCount
      yesterdayFatiguedCount
      yesterdayErrorRatePercent
      suspensionReason
      chaosDueCount
    }
  }
`);

export const SUBMIT_REVIEW = graphql(`
  mutation SubmitReview(
    $flashcardId: ID!
    $rating: Int!
    $reviewDurationMs: Int!
    $studyMode: StudyMode
  ) {
    submitReview(
      flashcardId: $flashcardId
      rating: $rating
      reviewDurationMs: $reviewDurationMs
      studyMode: $studyMode
    ) {
      state
    }
  }
`);
