import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

/**
 * Motivo sistêmico da suspensão de cartões novos no ciclo diário atual (RN09 / RN10).
 */
export enum NewCardsSuspensionReason {
  NONE = 'NONE',
  FATIGUE = 'FATIGUE',
  CONSOLIDATION_DAY = 'CONSOLIDATION_DAY',
  BOTH = 'BOTH',
}

registerEnumType(NewCardsSuspensionReason, {
  name: 'NewCardsSuspensionReason',
  description:
    'Motivo ativo para suspensão automática de cartões novos no ciclo diário (RN09 / RN10).',
});

/**
 * Contrato GraphQL da política diária SSOT de carga cognitiva.
 * Expõe de forma transparente os efeitos de RN09 (fadiga ontem), RN10 (Domingo de consolidação)
 * e a contagem elegível do Modo Chaos (RF09) sem expor dados sensíveis ou cálculos ao cliente.
 */
@ObjectType({
  description:
    'Política diária SSOT de carga cognitiva (RN09, RN10 e contagem do Modo Chaos RF09).',
})
export class DailyStudyPolicy {
  @Field(() => Int)
  baseNewCardLimit!: number;

  @Field(() => Int)
  effectiveNewCardLimit!: number;

  @Field(() => Boolean)
  newCardsSuspended!: boolean;

  @Field(() => Boolean)
  isConsolidationDay!: boolean;

  @Field(() => Boolean)
  fatiguedYesterday!: boolean;

  @Field(() => Int)
  yesterdayReviewCount!: number;

  @Field(() => Int)
  yesterdayFatiguedCount!: number;

  @Field(() => Int)
  yesterdayErrorRatePercent!: number;

  @Field(() => NewCardsSuspensionReason)
  suspensionReason!: NewCardsSuspensionReason;

  @Field(() => Int)
  chaosDueCount!: number;
}
