import type { CardState } from "../gql/graphql";

export interface EditFlashcardModalProps {
  initialFrontContent: string;
  initialBackContent: string;
  initialSourceContext: string | null; // Nulidade estrita (Base Canônica §42)
  initialState: CardState;
  onClose: () => void;
  onSave: (
    frontContent: string,
    backContent: string,
    sourceContext: string | null,
    resetProgress: boolean,
  ) => void;
}
