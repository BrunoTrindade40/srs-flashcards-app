import { useState } from "react";
import { useQuery } from "@apollo/client/react";
import { GET_STUDY_ANALYTICS } from "../lib/graphql/study";

export type RetentionWindowDays = 14 | 30 | 60;

/**
 * Hook dedicado à rota `/stats` (RF06 / RN11 / RN12).
 * Mantém a janela de retenção selecionável enquanto o servidor permanece SSOT dos cálculos.
 */
export function useStudyAnalytics() {
  const [retentionDays, setRetentionDays] = useState<RetentionWindowDays>(30);
  const forecastDays = 14;

  const { data, loading, error } = useQuery(GET_STUDY_ANALYTICS, {
    variables: {
      days: retentionDays,
      forecastDays,
    },
    fetchPolicy: "cache-and-network",
  });

  return {
    analytics: data?.studyAnalytics ?? null,
    loading,
    error: error ?? null,
    retentionDays,
    setRetentionDays,
    forecastDays,
  };
}
