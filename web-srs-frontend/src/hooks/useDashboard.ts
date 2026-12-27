// src/hooks/useDashboard.ts
import { useQuery } from "@apollo/client/react";
import { useMemo, useState } from "react";
import { GET_MY_DECKS } from "../lib/graphql/deck";
import { GET_ME } from "../lib/graphql/settings";
import {
  GET_DAILY_STUDY_POLICY,
  GET_STUDY_ANALYTICS,
} from "../lib/graphql/study";
import type { GetMyDecksQuery } from "../gql/graphql";
// Importação estrita da regra de negócio (SSOT)
import { checkStreakBonusEligibility } from "../domain/validators";

export type DeckItem = NonNullable<GetMyDecksQuery["myDecks"]>[number];

export function useDashboard() {
  const [isCreateDeckOpen, setIsCreateDeckOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const {
    data: dataMe,
    loading: loadingMe,
    error: errorMe,
  } = useQuery(GET_ME, {
    fetchPolicy: "cache-and-network",
  });

  const {
    data: dataDecks,
    loading: loadingDecks,
    error: errorDecks,
  } = useQuery(GET_MY_DECKS, {
    fetchPolicy: "cache-and-network",
  });

  // Consulta complementar da política diária (RN09/RN10); não bloqueia carregamento principal do painel.
  const { data: dataPolicy } = useQuery(GET_DAILY_STUDY_POLICY, {
    fetchPolicy: "cache-and-network",
  });

  // Consulta complementar de consistência e Janela de Foco (RN11/RN12); não bloqueia carregamento principal.
  const { data: dataAnalytics } = useQuery(GET_STUDY_ANALYTICS, {
    variables: { days: 30, forecastDays: 14 },
    fetchPolicy: "cache-and-network",
  });

  const rawDecks = dataDecks?.myDecks;

  const activeDecks = useMemo(() => {
    return rawDecks?.filter((deck) => !deck.isArchived) ?? [];
  }, [rawDecks]);

  const archivedDecks = useMemo(() => {
    return rawDecks?.filter((deck) => deck.isArchived) ?? [];
  }, [rawDecks]);

  const totalActiveCards = useMemo(() => {
    return activeDecks.reduce(
      (acc, deck) => acc + (deck._count?.flashcards ?? 0),
      0,
    );
  }, [activeDecks]);

  const user = dataMe?.me ?? null;
  const streak = user?.currentStreak ?? 0;

  // Consumo limpo da função pura de domínio para verificação de elegibilidade
  const showStreakBonus = Boolean(user && checkStreakBonusEligibility(streak));

  const userName = user?.name ?? "Estudante";
  const dailyStudyPolicy = dataPolicy?.dailyStudyPolicy ?? null;
  const studyAnalytics = dataAnalytics?.studyAnalytics ?? null;
  const loading = loadingMe || loadingDecks;
  const error = errorMe || errorDecks || null;

  return {
    userName,
    activeDecks,
    archivedDecks,
    totalActiveCards,
    streak,
    showStreakBonus,
    dailyStudyPolicy,
    studyAnalytics,
    loading,
    error,
    isCreateDeckOpen,
    setIsCreateDeckOpen,
    isSettingsOpen,
    setIsSettingsOpen,
  };
}
