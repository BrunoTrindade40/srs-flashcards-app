import type { GetStudyAnalyticsQuery } from "../../gql/graphql";

export type ConsistencyStatsData =
  GetStudyAnalyticsQuery["studyAnalytics"]["consistency"];

export interface ConsistencyStreakChartProps {
  consistency: ConsistencyStatsData;
}
