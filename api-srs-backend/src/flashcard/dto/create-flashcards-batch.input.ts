import { Field, ID, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  AI_GENERATION_LIMITS,
  FLASHCARD_LIMITS,
} from '../../common/constants/domain.constants';

@InputType()
export class CreateBatchFlashcardItemInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MinLength(FLASHCARD_LIMITS.FRONT_MIN)
  @MaxLength(FLASHCARD_LIMITS.FRONT_MAX)
  frontContent!: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MinLength(FLASHCARD_LIMITS.BACK_MIN)
  @MaxLength(FLASHCARD_LIMITS.BACK_MAX)
  backContent!: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(FLASHCARD_LIMITS.SOURCE_CONTEXT_MAX)
  sourceContext?: string | null;

  @Field(() => Boolean, { nullable: true, defaultValue: false })
  @IsBoolean()
  @IsOptional()
  isEditedAfterAi?: boolean;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  aiModelSource?: string | null;
}

@InputType({
  description:
    'Persistência atômica em lote dos flashcards aprovados na curadoria visual (RF13 / UC16).',
})
export class CreateFlashcardsBatchInput {
  @Field(() => ID)
  @IsUUID()
  @IsNotEmpty()
  deckId!: string;

  @Field(() => [CreateBatchFlashcardItemInput])
  @IsArray()
  @ArrayMinSize(AI_GENERATION_LIMITS.MIN_CARDS)
  @ArrayMaxSize(AI_GENERATION_LIMITS.MAX_CARDS)
  @ValidateNested({ each: true })
  @Type(() => CreateBatchFlashcardItemInput)
  cards!: CreateBatchFlashcardItemInput[];
}
