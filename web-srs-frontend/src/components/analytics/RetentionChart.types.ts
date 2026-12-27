import type { GetStudyAnalyticsQuery } from "../../gql/graphql";

export type RetentionStatsData =
  GetStudyAnalyticsQuery["studyAnalytics"]["retention"];

export interface RetentionChartProps {
  retention: RetentionStatsData;
}
