import {
  Field,
  Float,
  Int,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';
import { CardState } from '@prisma/client';

/**
 * Registra o enum no schema GraphQL para o frontend consumir via codegen.
 */
registerEnumType(CardState, {
  name: 'CardState',
  description:
    'Estado FSRS do card após leech protection. NEW · LEARNING · REVIEW · RELEARNING · SUSPENDED (leech).',
});

/**
 * RF05 / RN11 / RN12 / UI06: Resultado da mutation submitReview.
 * Além do estado FSRS efetivo, entrega telemetria do dia atual para microcopy afetivo (UI06)
 * e multiplicador efetivamente aplicado (Opção 3A).
 */
@ObjectType()
export class ReviewResult {
  @Field(() => CardState)
  state!: CardState;

  @Field(() => Int)
  todayReviewCount!: number;

  @Field(() => Int)
  maxDailyReviews!: number;

  @Field(() => Float)
  appliedMultiplier!: number;

  @Field(() => Boolean)
  isFatiguedReview!: boolean;
}
