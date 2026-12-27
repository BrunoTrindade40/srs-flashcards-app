import { MockedProvider } from "@apollo/client/testing/react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { GetStudyAnalyticsQuery } from "../../src/gql/graphql";
import { GET_STUDY_ANALYTICS } from "../../src/lib/graphql/study";
import { StatisticsPage } from "../../src/pages/StatisticsPage";

const buildAnalyticsPayload = (
  days: number,
  overrides?: {
    hasEnoughData?: boolean;
    isCrammingAlertActive?: boolean;
    reviewedToday?: number;
  },
): GetStudyAnalyticsQuery["studyAnalytics"] => {
  const hasEnoughData = overrides?.hasEnoughData ?? true;
  const isCramming = overrides?.isCrammingAlertActive ?? false;
  const reviewedToday = overrides?.reviewedToday ?? (isCramming ? 105 : 24);

  return {
    __typename: "StudyAnalytics",
    todayProgress: {
      __typename: "TodayStudyProgress",
      reviewedToday,
      maxDailyReviews: 100,
      goalCompletionPercent: reviewedToday,
      isOverDailyGoal: isCramming,
      fatiguedReviewsToday: isCramming ? 5 : 0,
      studiedInFocusWindowToday: hasEnoughData,
    },
    consistency: {
      __typename: "ConsistencyStats",
      currentStreak: 9,
      longestStreak: 18,
      totalXp: 1450,
      baseMultiplier: 1.5,
      focusWindowBonus: isCramming || !hasEnoughData ? 0 : 0.25,
      totalMultiplier: isCramming ? 1.0 : hasEnoughData ? 1.75 : 1.5,
      isCrammingAlertActive: isCramming,
      activeDaysLast28: 21,
      dailyActivity: Array.from({ length: 28 }, (_, index) => ({
        __typename: "DailyActivityPoint",
        date: `2026-12-${String(Math.min(28, index + 1)).padStart(2, "0")}`,
        reviewCount: index % 4 === 0 ? 0 : 12,
        fatiguedCount: isCramming && index === 27 ? 2 : 0,
        metDailyGoal: index % 4 !== 0,
      })),
    },
    retention: {
      __typename: "RetentionStats",
      windowDays: days,
      totalReviews: days === 14 ? 80 : 160,
      passedReviews: days === 14 ? 72 : 140,
      overallRetentionRatePercent: days === 14 ? 90 : 88,
      dailyRetention: Array.from({ length: days }, (_, index) => {
        const dayNumber = index + 1;
        const dateStr =
          dayNumber <= 28
            ? `2026-11-${String(dayNumber).padStart(2, "0")}`
            : `2026-12-${String(dayNumber - 28).padStart(2, "0")}`;
        return {
          __typename: "DailyRetentionPoint",
          date: dateStr,
          reviewCount: index % 2 === 0 ? 10 : 0,
          passedCount: index % 2 === 0 ? 9 : 0,
          retentionRatePercent: index % 2 === 0 ? 90 : 0,
        };
      }),
    },
    forecast: {
      __typename: "ReviewForecastStats",
      windowDays: 14,
      overdueCount: 4,
      totalNextDays: 38,
      days: Array.from({ length: 14 }, (_, index) => ({
        __typename: "DailyForecastPoint",
        date: `2026-12-${String((index % 28) + 1).padStart(2, "0")}`,
        dueCount: index === 0 ? 7 : 2,
      })),
    },
    focusWindow: {
      __typename: "FocusWindowStats",
      hasEnoughData,
      minReviewsRequired: 15,
      bestBand: hasEnoughData ? "MORNING" : null,
      currentBand: "MORNING",
      isCurrentlyInFocusWindow: hasEnoughData,
      bands: [
        {
          __typename: "FocusWindowBandStat",
          band: "MORNING",
          reviewCount: hasEnoughData ? 60 : 4,
          passedCount: hasEnoughData ? 56 : 4,
          retentionRatePercent: hasEnoughData ? 93 : 100,
          avgLatencyMs: 2800,
          isEligible: hasEnoughData,
          isBest: hasEnoughData,
        },
        {
          __typename: "FocusWindowBandStat",
          band: "AFTERNOON",
          reviewCount: hasEnoughData ? 30 : 2,
          passedCount: hasEnoughData ? 24 : 2,
          retentionRatePercent: 80,
          avgLatencyMs: 4900,
          isEligible: hasEnoughData,
          isBest: false,
        },
        {
          __typename: "FocusWindowBandStat",
          band: "EVENING",
          reviewCount: 0,
          passedCount: 0,
          retentionRatePercent: 0,
          avgLatencyMs: 0,
          isEligible: false,
          isBest: false,
        },
        {
          __typename: "FocusWindowBandStat",
          band: "LATE_NIGHT",
          reviewCount: hasEnoughData ? 20 : 1,
          passedCount: hasEnoughData ? 12 : 0,
          retentionRatePercent: hasEnoughData ? 60 : 0,
          avgLatencyMs: 11200,
          isEligible: hasEnoughData,
          isBest: false,
        },
      ],
    },
  };
};

describe("Página: StatisticsPage (/stats — RF06 / RN11 / RN12)", () => {
  it("deve renderizar os 4 painéis gráficos, KPIs de consistência/foco e permitir alternar janela para 14d", async () => {
    const user = userEvent.setup();

    const mocks = [
      {
        request: {
          query: GET_STUDY_ANALYTICS,
          variables: { days: 30, forecastDays: 14 },
        },
        result: {
          data: {
            studyAnalytics: buildAnalyticsPayload(30),
          },
        },
      },
      {
        request: {
          query: GET_STUDY_ANALYTICS,
          variables: { days: 14, forecastDays: 14 },
        },
        result: {
          data: {
            studyAnalytics: buildAnalyticsPayload(14),
          },
        },
      },
    ];

    render(
      <MockedProvider mocks={mocks} mockLinkDefaultOptions={{ delay: 0 }}>
        <MemoryRouter initialEntries={["/stats"]}>
          <StatisticsPage />
        </MemoryRouter>
      </MockedProvider>,
    );

    expect(
      await screen.findByRole("heading", { name: "Estatísticas e Retenção" }),
    ).toBeInTheDocument();

    expect(screen.getByTestId("retention-chart")).toBeInTheDocument();
    expect(screen.getByTestId("forecast-chart")).toBeInTheDocument();
    expect(screen.getByTestId("consistency-chart")).toBeInTheDocument();
    expect(screen.getByTestId("focus-window-chart")).toBeInTheDocument();

    expect(screen.getByText("1.75x")).toBeInTheDocument();
    expect(
      within(screen.getByTestId("retention-chart")).getByText("88%"),
    ).toBeInTheDocument();
    expect(screen.getByText("Atrasados: 4")).toBeInTheDocument();
    expect(screen.getByText(/Melhor faixa: Manhã/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "14d" }));

    expect(
      await screen.findByRole("heading", {
        name: "Taxa de Retenção (14 dias)",
      }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId("retention-chart")).getByText("90%"),
    ).toBeInTheDocument();
  });

  it("deve exibir orientação educativa quando não houver dados suficientes e mostrar alerta anti-cramming quando ativo", async () => {
    const mocks = [
      {
        request: {
          query: GET_STUDY_ANALYTICS,
          variables: { days: 30, forecastDays: 14 },
        },
        result: {
          data: {
            studyAnalytics: buildAnalyticsPayload(30, {
              hasEnoughData: false,
              isCrammingAlertActive: true,
              reviewedToday: 108,
            }),
          },
        },
      },
    ];

    render(
      <MockedProvider mocks={mocks} mockLinkDefaultOptions={{ delay: 0 }}>
        <MemoryRouter initialEntries={["/stats"]}>
          <StatisticsPage />
        </MemoryRouter>
      </MockedProvider>,
    );

    expect(
      await screen.findByTestId("cramming-alert-banner"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Registre pelo menos 15 revisões nos últimos 30 dias/i),
    ).toBeInTheDocument();
    expect(screen.getByText("1x")).toBeInTheDocument();
  });
});
