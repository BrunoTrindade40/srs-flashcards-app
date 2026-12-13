import type { StudyMode } from "../gql/graphql";

export interface StudyHeaderProps {
  totalCards: number;
  onExit: () => void;
  mode?: StudyMode;
}
