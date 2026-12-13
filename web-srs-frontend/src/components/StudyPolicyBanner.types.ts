import type { DailyStudyPolicySnapshot } from "../domain/studyPolicy";

export interface StudyPolicyBannerProps {
  policy: DailyStudyPolicySnapshot | null | undefined;
}
