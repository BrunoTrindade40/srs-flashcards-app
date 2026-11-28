export interface EditableAiDraft {
  localId: string;
  frontContent: string;
  backContent: string;
  sourceContext: string;
  originalFrontContent: string;
  originalBackContent: string;
  selected: boolean;
}

export interface GeneratedDraftCardProps {
  index: number;
  draft: EditableAiDraft;
  isPreviewMode: boolean;
  onToggleSelect: (localId: string) => void;
  onUpdateField: (
    localId: string,
    field: "frontContent" | "backContent" | "sourceContext",
    value: string,
  ) => void;
}
