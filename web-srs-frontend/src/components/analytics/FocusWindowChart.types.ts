import type { GetStudyAnalyticsQuery } from "../../gql/graphql";

export type FocusWindowStatsData =
  GetStudyAnalyticsQuery["studyAnalytics"]["focusWindow"];

export interface FocusWindowChartProps {
  focusWindow: FocusWindowStatsData;
}
