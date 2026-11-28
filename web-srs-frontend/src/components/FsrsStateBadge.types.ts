import type { CardState } from "../gql/graphql";

export interface FsrsStateBadgeProps {
  rawState: CardState | string | null | undefined;
}
