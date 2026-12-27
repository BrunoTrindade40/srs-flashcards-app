import type { GetStudyAnalyticsQuery } from "../../gql/graphql";

export type ReviewForecastStatsData =
  GetStudyAnalyticsQuery["studyAnalytics"]["forecast"];

export interface ReviewForecastChartProps {
  forecast: ReviewForecastStatsData;
}
