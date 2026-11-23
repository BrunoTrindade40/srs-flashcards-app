import { UseGuards } from '@nestjs/common';
import {
  Args,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
// 🔴 CORREÇÃO CRÍTICA: Padrão Alias estabelecido como única fonte da verdade
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { User } from '../user/models/user.model';
import { CreateFlashcardInput } from './dto/create-flashcard.input';
// [STAND BY - FASE 3 / RF13]: Persistência em lote da curadoria de IA
// import { CreateFlashcardsBatchInput } from './dto/create-flashcards-batch.input';
import { UpdateFlashcardInput } from './dto/update-flashcard.input';
import { FlashcardService } from './flashcard.service';
import { FsrsDataLoader } from './dataloaders/fsrs.dataloader';
import { Flashcard } from './models/flashcard.model';
import { CardState } from '@prisma/client';

@Resolver(() => Flashcard)
@UseGuards(GqlAuthGuard)
export class FlashcardResolver {
  constructor(
    private readonly flashcardService: FlashcardService,
    private readonly fsrsLoader: FsrsDataLoader,
  ) {}

  @Mutation(() => Flashcard)
  async createFlashcard(
    // 🟡 CORREÇÃO ALERTA: Consistência de Tipagem garantindo a fonte da verdade
    @CurrentUser() user: User,
    @Args('data') data: CreateFlashcardInput,
  ): Promise<Flashcard> {
    return this.flashcardService.createFlashcard(user.id, data);
  }

  // [STAND BY - FASE 3 / RF13]: Persistência em lote da curadoria visual de IA (fora do escopo da Fase 1)
  // @Mutation(() => [Flashcard], {
  //   description:
  //     'Persiste em lote transacional os flashcards aprovados na curadoria visual (RF13 / UC16).',
  // })
  // async createFlashcardsBatch(
  //   @CurrentUser() user: User,
  //   @Args('data') data: CreateFlashcardsBatchInput,
  // ): Promise<Flashcard[]> {
  //   return this.flashcardService.createFlashcardsBatch(user.id, data);
  // }

  @Query(() => [Flashcard], { name: 'deckFlashcards' })
  async getDeckFlashcards(
    @CurrentUser() user: User,
    @Args('deckId', { type: () => ID }) deckId: string,
  ): Promise<Flashcard[]> {
    return this.flashcardService.getFlashcardsByDeck(user.id, deckId);
  }

  @Mutation(() => Flashcard)
  async updateFlashcard(
    @CurrentUser() user: User,
    @Args('data') data: UpdateFlashcardInput,
  ): Promise<Flashcard> {
    return this.flashcardService.updateFlashcard(user.id, data);
  }

  @Mutation(() => Flashcard)
  async removeFlashcard(
    @CurrentUser() user: User,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Flashcard> {
    return this.flashcardService.anonymizeFlashcard(user.id, id);
  }

  // 🔵 RESOLVER VIRTUAL: FSRS Due
  @ResolveField(() => Date, { nullable: true })
  async due(
    @Parent() flashcard: Flashcard,
    @CurrentUser() user: User,
  ): Promise<Date | null> {
    const fsrs = await this.fsrsLoader.loader.load({
      flashcardId: flashcard.id,
      userId: user.id,
    });
    return fsrs?.due || null;
  }

  @ResolveField(() => CardState, { nullable: true })
  async state(
    @Parent() flashcard: Flashcard,
    @CurrentUser() user: User,
  ): Promise<CardState> {
    const fsrs = await this.fsrsLoader.loader.load({
      flashcardId: flashcard.id,
      userId: user.id,
    });
    return fsrs?.state ?? CardState.NEW; // sem log = novo (NEW)
  }
}
