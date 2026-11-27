import { Field, ID, InputType, Int, ObjectType } from '@nestjs/graphql';
import { IsInt, IsOptional, IsString, Matches, Max, Min } from 'class-validator';
import {
  ROLLOVER_TIME_REGEX,
  USER_SETTINGS_LIMITS,
} from '../../common/constants/domain.constants';

@ObjectType()
export class User {
  @Field(() => ID)
  id!: string;

  @Field(() => String)
  email!: string;

  @Field(() => String, { nullable: true })
  name?: string | null;

  @Field(() => Boolean)
  isAnonymized!: boolean;

  @Field(() => Int)
  totalXp!: number;

  @Field(() => String)
  timezone!: string;

  // 🟡 ALERTA CORRIGIDO: Exposição do campo movido do antigo modelo Settings
  @Field(() => String, { nullable: true })
  dailyRolloverTime?: string | null;

  @Field(() => Date, { nullable: true })
  lastDataExportAt?: Date | null;

  @Field(() => Date, { nullable: true })
  lastNotificationSentAt?: Date | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;

  @Field(() => Int)
  dailyNewCardLimit!: number;

  @Field(() => Int)
  maxDailyReviews!: number;

  @Field(() => Int)
  currentStreak!: number;

  @Field(() => Int)
  longestStreak!: number;
}

@InputType()
export class UpdateUserSettingsInput {
  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  // RN01 / §36: limites sincronizados com o validador do frontend (`0` pausa cartões novos)
  @Min(USER_SETTINGS_LIMITS.DAILY_NEW_MIN)
  @Max(USER_SETTINGS_LIMITS.DAILY_NEW_MAX)
  dailyNewCardLimit?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(USER_SETTINGS_LIMITS.MAX_REVIEWS_MIN)
  @Max(USER_SETTINGS_LIMITS.MAX_REVIEWS_MAX)
  maxDailyReviews?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  timezone?: string;

  // 🟡 ALERTA CORRIGIDO: Injeção do campo no InputType com validação severa
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @Matches(ROLLOVER_TIME_REGEX, { message: 'Formato inválido. Use HH:mm' })
  dailyRolloverTime?: string;
}