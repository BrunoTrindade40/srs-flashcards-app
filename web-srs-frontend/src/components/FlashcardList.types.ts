import type { CardState } from "../gql/graphql";
import type { EditingCardState } from "../hooks/useDeckDetails";

export interface FlashcardItemProps {
  id: string;
  frontContent: string;
  backContent: string;
  // Base Canônica §42: nulidade explícita no contrato de domínio (sem opcional `?:`)
  sourceContext: string | null;
  aiModelSource: string | null;
  isEditedAfterAi: boolean;
  state: CardState;
  onEdit: (card: EditingCardState) => void;
  onDelete: (id: string) => void;
}

export interface FlashcardListProps {
  flashcards: Array<{
    id: string;
    frontContent: string;
    backContent: string;
    sourceContext: string | null;
    aiModelSource: string | null;
    isEditedAfterAi: boolean;
    state: CardState;
  }>;
  totalCount: number;
  hasMore: boolean;
  onLoadMore: () => void;
  onEditCard: (card: EditingCardState) => void;
  onDeleteCard: (id: string) => void;
}
