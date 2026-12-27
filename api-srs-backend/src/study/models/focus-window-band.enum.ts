import { registerEnumType } from '@nestjs/graphql';

/**
 * Faixas horárias locais usadas na detecção da Janela de Foco (RN12 — Fase 2 / Sprint 2).
 */
export enum FocusWindowBand {
  MORNING = 'MORNING',
  AFTERNOON = 'AFTERNOON',
  EVENING = 'EVENING',
  LATE_NIGHT = 'LATE_NIGHT',
}

registerEnumType(FocusWindowBand, {
  name: 'FocusWindowBand',
  description:
    'Faixa horária local do estudante para ancoragem temporal e Janela de Foco (RN12).',
});

export const FOCUS_WINDOW_BAND_ORDER: readonly FocusWindowBand[] = [
  FocusWindowBand.MORNING,
  FocusWindowBand.AFTERNOON,
  FocusWindowBand.EVENING,
  FocusWindowBand.LATE_NIGHT,
];
