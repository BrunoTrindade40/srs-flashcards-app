import { Field, ObjectType } from '@nestjs/graphql';
import { GeneratedFlashcardDraft } from './generated-flashcard-draft.model';

@ObjectType({
  description:
    'Resultado da geração automatizada de flashcards via Gemini API, com metadado do modelo para rastreabilidade (UC16).',
})
export class GenerateFlashcardsResult {
  @Field(() => String, {
    description: 'Identificador exato do modelo Gemini utilizado na geração.',
  })
  model!: string;

  @Field(() => [GeneratedFlashcardDraft])
  drafts!: GeneratedFlashcardDraft[];
}
