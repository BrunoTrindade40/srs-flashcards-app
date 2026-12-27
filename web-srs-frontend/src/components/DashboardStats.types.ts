import type { GetStudyAnalyticsQuery } from "../gql/graphql";

export type DashboardConsistencySummary =
  GetStudyAnalyticsQuery["studyAnalytics"]["consistency"];

export type DashboardFocusSummary =
  GetStudyAnalyticsQuery["studyAnalytics"]["focusWindow"];

export interface DashboardStatsProps {
  streak: number;
  showStreakBonus: boolean;
  activeDecksCount: number;
  totalActiveCards: number;
  consistency?: DashboardConsistencySummary | null;
  focusWindow?: DashboardFocusSummary | null;
}
