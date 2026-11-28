import { Field, ObjectType } from '@nestjs/graphql';

@ObjectType({
  description:
    'Rascunho atômico de flashcard produzido pela IA antes da curadoria visual (UI05 / UC16).',
})
export class GeneratedFlashcardDraft {
  @Field(() => String)
  frontContent!: string;

  @Field(() => String)
  backContent!: string;

  @Field(() => String, { nullable: true })
  sourceContext?: string | null;
}
