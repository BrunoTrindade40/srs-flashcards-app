import type { FocusWindowBand, StudyMode } from "../gql/graphql";

export interface SessionCompletionProgress {
  reviewedToday: number;
  maxDailyReviews: number;
  appliedMultiplier: number;
  isFatiguedReview: boolean;
}

export type PostSessionFeedbackTier =
  "IDLE" | "UNDER_50" | "BETWEEN_50_80" | "BETWEEN_80_100" | "OVER_100";

export type PostSessionFeedbackTone =
  "slate" | "emerald" | "sky" | "amber" | "rose";

export interface PostSessionFeedbackContent {
  tier: PostSessionFeedbackTier;
  tone: PostSessionFeedbackTone;
  badgeLabel: string;
  headline: string;
  message: string;
  goalPercent: number;
  progressSummary: string;
  multiplierNote: string;
}

export interface FocusWindowBandMeta {
  label: string;
  hoursLabel: string;
  icon: string;
}

export interface CrammingAlertContent {
  title: string;
  badgeLabel: string;
  description: string;
  detailLine: string;
}

/**
 * Formata uma chave lógica `YYYY-MM-DD` em `DD/MM` sem passar pelo construtor `new Date(str)`,
 * evitando deslocamento de fuso horário em clientes UTC negativos (ex.: America/Sao_Paulo).
 */
export const formatShortDatePtBr = (isoYmd: string): string => {
  const parts = isoYmd.split("-");
  if (parts.length !== 3) return isoYmd;
  const [, month, day] = parts;
  return `${day}/${month}`;
};

/**
 * Converte latência média cognitiva (ms) para segundos formatados em `pt-BR`.
 */
export const formatLatencySeconds = (ms: number): string => {
  if (!Number.isFinite(ms) || ms <= 0) return "—";
  const seconds = (ms / 1000).toFixed(1).replace(".", ",");
  return `${seconds} s`;
};

/**
 * Metadados didáticos das 4 faixas circadianas da Janela de Foco (RN12).
 */
export const getFocusWindowBandMeta = (
  band: FocusWindowBand,
): FocusWindowBandMeta => {
  switch (band) {
    case "MORNING":
      return { label: "Manhã", hoursLabel: "06h–11h59", icon: "🌅" };
    case "AFTERNOON":
      return { label: "Tarde", hoursLabel: "12h–17h59", icon: "☀️" };
    case "EVENING":
      return { label: "Noite", hoursLabel: "18h–22h59", icon: "🌆" };
    case "LATE_NIGHT":
      return { label: "Madrugada", hoursLabel: "23h–05h59", icon: "🌙" };
    default: {
      const _exhaustiveCheck: never = band;
      return _exhaustiveCheck;
    }
  }
};

/**
 * UI06 — Microcopy Afetivo Dinâmico pós-sessão:
 * Adapta o tom emocional ao percentual da meta diária concluída (`reviewedToday / maxDailyReviews`),
 * evitando alertas genéricos e desestimulando excesso cognitivo/cramming (>100%).
 */
export const getPostSessionFeedback = (
  progress: SessionCompletionProgress | null,
  mode: StudyMode,
): PostSessionFeedbackContent => {
  if (!progress || progress.reviewedToday <= 0) {
    return {
      tier: "IDLE",
      tone: "slate",
      badgeLabel: "Sem pendências",
      headline: "Nenhuma revisão pendente por agora.",
      message:
        mode === "CHAOS"
          ? "Seus baralhos ativos já estão saneados no ciclo atual. Quando novas revisões vencerem, o Modo Caos volta a intercalá-las."
          : "Você já zerou as revisões elegíveis deste baralho neste ciclo lógico. Aproveite a pausa ou acompanhe sua evolução nas estatísticas.",
      goalPercent: 0,
      progressSummary: "Meta diária preservada para o ciclo atual",
      multiplierNote: "Constância diária ativa",
    };
  }

  const safeMax = Math.max(1, progress.maxDailyReviews);
  const goalPercent = Math.round((progress.reviewedToday / safeMax) * 100);
  const progressSummary = `${progress.reviewedToday} de ${safeMax} revisões hoje (${goalPercent}% da meta diária)`;

  if (goalPercent > 100 || progress.isFatiguedReview) {
    return {
      tier: "OVER_100",
      tone: "rose",
      badgeLabel: "Sobrecarga · >100%",
      headline: "Ei, seu hipocampo pediu intervalo para o café!",
      message:
        "Você ultrapassou 100% da meta saudável diária. Revisões em excesso (cramming) derrubam a retenção real e já entram sinalizadas como fadiga para não distorcer o modelo estocástico FSRS-6.",
      goalPercent,
      progressSummary,
      multiplierNote:
        "Freio anti-cramming RN11 ativo: bônus pausado temporariamente (1.0x).",
    };
  }

  if (goalPercent > 80) {
    return {
      tier: "BETWEEN_80_100",
      tone: "amber",
      badgeLabel: "Resiliência · 80–100%",
      headline: "Que resiliência admirável — meta quase no limite ótimo!",
      message:
        mode === "CHAOS"
          ? "Você sustentou atenção plena mesmo alternando contextos no Modo Caos perto do teto diário. Agora vale parar no auge e deixar o sono consolidar os traços de memória."
          : "Você sustentou alta concentração até a reta final da sua carga diária. Encerrar aqui protege a qualidade do Active Recall sem cruzar a zona de fadiga.",
      goalPercent,
      progressSummary,
      multiplierNote: `Multiplicador aplicado nesta sessão: ${progress.appliedMultiplier}x`,
    };
  }

  if (goalPercent >= 50) {
    return {
      tier: "BETWEEN_50_80",
      tone: "sky",
      badgeLabel: "Ritmo Saudável · 50–80%",
      headline: "Zona ideal de assimilação — respire tranquilo.",
      message:
        "Metade ou mais da sua cota diária foi vencida sem sobrecarregar a memória de trabalho. Esse equilíbrio é exatamente o que sustenta retenção forte semana após semana.",
      goalPercent,
      progressSummary,
      multiplierNote: `Multiplicador aplicado nesta sessão: ${progress.appliedMultiplier}x`,
    };
  }

  return {
    tier: "UNDER_50",
    tone: "emerald",
    badgeLabel: "Ritmo Inicial · <50%",
    headline: "Ótimo começo — hábito alimentado sem atrito!",
    message:
      mode === "CHAOS"
        ? "Mesmo um bloco curto no Modo Caos fortalece a discriminação entre conceitos e mantém sua ofensiva viva sem desgaste desnecessário."
        : "Cada bloco curto de recuperação ativa reforça a curva de estabilidade no FSRS-6 com baixa carga cognitiva. Constância vale muito mais que maratona.",
    goalPercent,
    progressSummary,
    multiplierNote: `Multiplicador aplicado nesta sessão: ${progress.appliedMultiplier}x`,
  };
};

/**
 * RN11 — Alerta Comportamental Suave Anti-Cramming (sem bloqueio punitivo):
 * Exibe aviso educativo no Dashboard e em Estatísticas quando o aluno ultrapassa a meta
 * ou acumula revisões sob fadiga (`isFatiguedReview = true`) no dia atual.
 */
export const getCrammingAlertContent = (params: {
  reviewedToday: number;
  maxDailyReviews: number;
  isCrammingAlertActive: boolean;
  baseMultiplier: number;
}): CrammingAlertContent | null => {
  if (!params.isCrammingAlertActive) {
    return null;
  }

  const isCurrentlyOverDailyGoal =
    params.reviewedToday > params.maxDailyReviews;

  return {
    title: "Zona de Rendimento Decrescente (Anti-Cramming)",
    badgeLabel: "RN11 · Atenção Cognitiva",
    description: isCurrentlyOverDailyGoal
      ? "Você superou 100% da sua meta diária recomendada. Estudar além da saturação gera falsas ilusões de competência e eleva a fadiga; o multiplicador de consistência recuou suavemente para proteger seu hábito."
      : "Foram registradas revisões em zona de fadiga cognitiva neste ciclo diário. Mesmo após o ajuste da meta, o multiplicador de consistência permanece em 1.0x até a próxima virada para proteger a qualidade da retenção.",
    detailLine: `Revisões hoje: ${params.reviewedToday} de ${params.maxDailyReviews} · Multiplicador reduzido de ${params.baseMultiplier}x para 1.0x até a próxima virada diária.`,
  };
};
