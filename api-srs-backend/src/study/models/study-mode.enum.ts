import { registerEnumType } from '@nestjs/graphql';

/**
 * Modo de execução de uma sessão/avaliação de estudo (RF04 / RF09 / RN05).
 * Espelha `STUDY_MODE` (`domain.constants.ts`) como enum GraphQL Code-First
 * para tipagem forte e sincronia automática via GraphQL Codegen no frontend.
 */
export enum StudyMode {
  STANDARD = 'STANDARD',
  CHAOS = 'CHAOS',
}

registerEnumType(StudyMode, {
  name: 'StudyMode',
  description:
    'Modo de execução da revisão: STANDARD (baralho único) ou CHAOS (intercalado global).',
});
