import type { SessionCompletionProgress } from "../domain/studyFeedback";
import type { StudyMode } from "../gql/graphql";

export interface PostSessionFeedbackProps {
  progress: SessionCompletionProgress | null;
  mode: StudyMode;
}
