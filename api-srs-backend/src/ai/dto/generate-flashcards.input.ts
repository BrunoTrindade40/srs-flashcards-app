import { Field, ID, InputType, Int } from '@nestjs/graphql';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  AI_GENERATION_LIMITS,
  FLASHCARD_LIMITS,
} from '../../common/constants/domain.constants';

@InputType({
  description:
    'Dados de entrada para geração atômica de flashcards com IA (RF13 / UC16).',
})
export class GenerateFlashcardsInput {
  @Field(() => ID)
  @IsUUID()
  @IsNotEmpty()
  deckId!: string;

  @Field(() => String, {
    description:
      'Texto bruto de estudo, resumo de aula, trecho de material ou tópico para decomposição atômica.',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(AI_GENERATION_LIMITS.SOURCE_TEXT_MIN)
  @MaxLength(AI_GENERATION_LIMITS.SOURCE_TEXT_MAX)
  sourceText!: string;

  @Field(() => Int, {
    nullable: true,
    defaultValue: AI_GENERATION_LIMITS.DEFAULT_CARDS,
    description: 'Quantidade desejada de rascunhos atômicos (1 a 15).',
  })
  @IsOptional()
  @IsInt()
  @Min(AI_GENERATION_LIMITS.MIN_CARDS)
  @Max(AI_GENERATION_LIMITS.MAX_CARDS)
  cardCount?: number;

  @Field(() => String, {
    nullable: true,
    description:
      'Referência bibliográfica ou contexto de origem aplicado aos rascunhos gerados.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(FLASHCARD_LIMITS.SOURCE_CONTEXT_MAX)
  sourceContext?: string;
}
