import { UseGuards } from '@nestjs/common';
import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import {
  ANALYTICS_LIMITS,
  CHAOS_QUEUE_LIMITS,
} from '../common/constants/domain.constants';
import { Flashcard } from '../flashcard/models/flashcard.model';
import { User } from '../user/models/user.model';
import { DailyStudyPolicy } from './models/daily-study-policy.model';
import { ReviewResult } from './models/review-result.model';
import { StudyAnalytics } from './models/study-analytics.model';
import { StudyMode } from './models/study-mode.enum';
import { StudyAnalyticsService } from './study-analytics.service';
import { StudyService } from './study.service';

@Resolver(() => Flashcard)
@UseGuards(GqlAuthGuard)
export class StudyResolver {
  constructor(
    private readonly studyService: StudyService,
    private readonly studyAnalyticsService: StudyAnalyticsService,
  ) {}

  /**
   * RF06 + RN11 + RN12: Dashboard consolidado de estatísticas e ancoragem temporal (SSOT).
   */
  @Query(() => StudyAnalytics, { name: 'studyAnalytics' })
  async getStudyAnalytics(
    @CurrentUser() user: User,
    @Args('days', {
      type: () => Int,
      defaultValue: ANALYTICS_LIMITS.RETENTION_DAYS_DEFAULT,
      nullable: true,
    })
    days?: number,
    @Args('forecastDays', {
      type: () => Int,
      defaultValue: ANALYTICS_LIMITS.FORECAST_DAYS_DEFAULT,
      nullable: true,
    })
    forecastDays?: number,
  ): Promise<StudyAnalytics> {
    return this.studyAnalyticsService.getStudyAnalytics(user.id, {
      days,
      forecastDays,
    });
  }

  /**
   * RF09 + RN09 + RN10: Política diária SSOT de carga cognitiva do estudante.
   */
  @Query(() => DailyStudyPolicy, { name: 'dailyStudyPolicy' })
  async getDailyStudyPolicy(
    @CurrentUser() user: User,
  ): Promise<DailyStudyPolicy> {
    return this.studyService.getDailyStudyPolicy(user.id);
  }

  /**
   * RF04: Query GraphQL para buscar a Fila Diária de Estudos (Bypass + Revisão + Novos)
   * Retorna uma lista de cartões combinados e embaralhados de forma randômica.
   */
  @Query(() => [Flashcard], { name: 'dueFlashcards' })
  async getDueFlashcards(
    @CurrentUser() user: User,
    @Args('deckId', { type: () => ID }) deckId: string,
  ): Promise<Flashcard[]> {
    return this.studyService.dueFlashcards(user.id, deckId);
  }

  /**
   * RF05: Mutation GraphQL para submeter a avaliação de retenção da pílula de estudo.
   * Retorna o estado FSRS EFETIVO (pós-leech) para o frontend decidir o reenqueue.
   */
  @Mutation(() => ReviewResult, { name: 'submitReview' })
  async submitReview(
    @CurrentUser() user: User,
    @Args('flashcardId', { type: () => ID }) flashcardId: string,
    @Args('rating', { type: () => Int }) rating: number,
    @Args('reviewDurationMs', { type: () => Int, defaultValue: 0 })
    reviewDurationMs: number,
    @Args('studyMode', {
      type: () => StudyMode,
      defaultValue: StudyMode.STANDARD,
      nullable: true,
    })
    studyMode?: StudyMode,
  ): Promise<ReviewResult> {
    return this.studyService.submitReview(
      user.id,
      flashcardId,
      rating,
      reviewDurationMs,
      studyMode ?? StudyMode.STANDARD,
    );
  }

  /**
   * UC10 (Modo Chaos): Query GraphQL para buscar a Fila Global de Estudos
   * Mistura matérias (Interleaving) para gerar "Dificuldades Desejáveis" na retenção.
   */
  @Query(() => [Flashcard], { name: 'chaosStudyQueue' })
  async getChaosStudyQueue(
    @CurrentUser() user: User,
    @Args('limit', {
      type: () => Int,
      defaultValue: CHAOS_QUEUE_LIMITS.DEFAULT,
      nullable: true,
    })
    limit?: number,
  ): Promise<Flashcard[]> {
    return this.studyService.getChaosStudyQueue(
      user.id,
      limit ?? CHAOS_QUEUE_LIMITS.DEFAULT,
    );
  }
}
