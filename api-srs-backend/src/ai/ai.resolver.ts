import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { User } from '../user/models/user.model';
import { AiService } from './ai.service';
import { GenerateFlashcardsInput } from './dto/generate-flashcards.input';
import { GenerateFlashcardsResult } from './models/generate-flashcards-result.model';

@Resolver()
@UseGuards(GqlAuthGuard)
export class AiResolver {
  constructor(private readonly aiService: AiService) {}

  @Mutation(() => GenerateFlashcardsResult, {
    description:
      'Gera rascunhos atômicos de flashcards via Gemini API (RF13 / UC16) para curadoria visual (UI05) antes da persistência.',
  })
  async generateFlashcardsWithAi(
    @CurrentUser() user: User,
    @Args('data') data: GenerateFlashcardsInput,
  ): Promise<GenerateFlashcardsResult> {
    return this.aiService.generateFlashcards(user.id, data);
  }
}
