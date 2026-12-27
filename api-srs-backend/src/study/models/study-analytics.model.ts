import { Field, Float, Int, ObjectType } from '@nestjs/graphql';
import { FocusWindowBand } from './focus-window-band.enum';

@ObjectType({
  description:
    'Progresso quantitativo do ciclo diário atual para suporte à meta (RN11) e microcopy afetivo (UI06).',
})
export class TodayStudyProgress {
  @Field(() => Int)
  reviewedToday!: number;

  @Field(() => Int)
  maxDailyReviews!: number;

  @Field(() => Int)
  goalCompletionPercent!: number;

  @Field(() => Boolean)
  isOverDailyGoal!: boolean;

  @Field(() => Int)
  fatiguedReviewsToday!: number;

  @Field(() => Boolean)
  studiedInFocusWindowToday!: boolean;
}

@ObjectType({
  description: 'Ponto diário de volume de revisões na trilha de consistência.',
})
export class DailyActivityPoint {
  @Field(() => String)
  date!: string;

  @Field(() => Int)
  reviewCount!: number;

  @Field(() => Int)
  fatiguedCount!: number;

  @Field(() => Boolean)
  metDailyGoal!: boolean;
}

@ObjectType({
  description:
    'Métricas de consistência (streak), multiplicador comportamental (RN11) e alerta anti-cramming.',
})
export class ConsistencyStats {
  @Field(() => Int)
  currentStreak!: number;

  @Field(() => Int)
  longestStreak!: number;

  @Field(() => Int)
  totalXp!: number;

  @Field(() => Float)
  baseMultiplier!: number;

  @Field(() => Float)
  focusWindowBonus!: number;

  @Field(() => Float)
  totalMultiplier!: number;

  @Field(() => Boolean)
  isCrammingAlertActive!: boolean;

  @Field(() => Int)
  activeDaysLast28!: number;

  @Field(() => [DailyActivityPoint])
  dailyActivity!: DailyActivityPoint[];
}

@ObjectType({
  description: 'Ponto diário de taxa de retenção positiva (ratings 2..4).',
})
export class DailyRetentionPoint {
  @Field(() => String)
  date!: string;

  @Field(() => Int)
  reviewCount!: number;

  @Field(() => Int)
  passedCount!: number;

  @Field(() => Int)
  retentionRatePercent!: number;
}

@ObjectType({
  description: 'Resumo e série histórica de taxa de retenção (RF06).',
})
export class RetentionStats {
  @Field(() => Int)
  windowDays!: number;

  @Field(() => Int)
  totalReviews!: number;

  @Field(() => Int)
  passedReviews!: number;

  @Field(() => Int)
  overallRetentionRatePercent!: number;

  @Field(() => [DailyRetentionPoint])
  dailyRetention!: DailyRetentionPoint[];
}

@ObjectType({
  description: 'Ponto diário da carga futura de revisões agendadas.',
})
export class DailyForecastPoint {
  @Field(() => String)
  date!: string;

  @Field(() => Int)
  dueCount!: number;
}

@ObjectType({
  description:
    'Carga de revisões atrasadas e projeção para os próximos dias (RF06).',
})
export class ReviewForecastStats {
  @Field(() => Int)
  windowDays!: number;

  @Field(() => Int)
  overdueCount!: number;

  @Field(() => Int)
  totalNextDays!: number;

  @Field(() => [DailyForecastPoint])
  days!: DailyForecastPoint[];
}

@ObjectType({
  description: 'Desempenho agregado em uma faixa horária específica (RN12).',
})
export class FocusWindowBandStat {
  @Field(() => FocusWindowBand)
  band!: FocusWindowBand;

  @Field(() => Int)
  reviewCount!: number;

  @Field(() => Int)
  passedCount!: number;

  @Field(() => Int)
  retentionRatePercent!: number;

  @Field(() => Int)
  avgLatencyMs!: number;

  @Field(() => Boolean)
  isEligible!: boolean;

  @Field(() => Boolean)
  isBest!: boolean;
}

@ObjectType({
  description:
    'Diagnóstico da Janela de Foco de maior eficiência cognitiva (RN12).',
})
export class FocusWindowStats {
  @Field(() => Boolean)
  hasEnoughData!: boolean;

  @Field(() => Int)
  minReviewsRequired!: number;

  @Field(() => FocusWindowBand, { nullable: true })
  bestBand!: FocusWindowBand | null;

  @Field(() => FocusWindowBand)
  currentBand!: FocusWindowBand;

  @Field(() => Boolean)
  isCurrentlyInFocusWindow!: boolean;

  @Field(() => [FocusWindowBandStat])
  bands!: FocusWindowBandStat[];
}

@ObjectType({
  description:
    'Contrato consolidado SSOT do Dashboard de Estatísticas (RF06), Multiplicador (RN11) e Janela de Foco (RN12).',
})
export class StudyAnalytics {
  @Field(() => TodayStudyProgress)
  todayProgress!: TodayStudyProgress;

  @Field(() => ConsistencyStats)
  consistency!: ConsistencyStats;

  @Field(() => RetentionStats)
  retention!: RetentionStats;

  @Field(() => ReviewForecastStats)
  forecast!: ReviewForecastStats;

  @Field(() => FocusWindowStats)
  focusWindow!: FocusWindowStats;
}
