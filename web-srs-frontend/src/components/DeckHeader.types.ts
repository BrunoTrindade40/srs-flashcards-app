export interface DeckHeaderProps {
  deckId: string;
  title: string;
  description: string | null;
  isArchived: boolean;
  flashcardsCount: number;
  dueCardsCount: number;
  onToggleArchive: () => void;
  onEditDeck: () => void;
  onDeleteDeck: () => void;
  onCreateCard: () => void;
  // [STAND BY - FASE 3 / RF13]: Geração de Flashcards com IA fora do escopo da Fase 1
  // onGenerateWithAi: () => void;
}
