import { Field, InputType } from '@nestjs/graphql';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { FLASHCARD_LIMITS } from '../../common/constants/domain.constants';

@InputType()
export class CreateFlashcardInput {
  @Field()
  @IsUUID()
  @IsNotEmpty()
  deckId!: string;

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

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(FLASHCARD_LIMITS.SOURCE_CONTEXT_MAX)
  sourceContext?: string;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  imageUrl?: string;

  @Field({ nullable: true })
  @IsString()
  @IsOptional()
  audioUrl?: string;

  // 🔴 CORREÇÃO CRÍTICA: Recebimento opcional das flags de IA (UC16)
  @Field(() => Boolean, { nullable: true, defaultValue: false })
  @IsBoolean()
  @IsOptional()
  isEditedAfterAi?: boolean;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  aiModelSource?: string;
}