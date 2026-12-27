export const ANONYMIZED_PAYLOAD = '[DADO_ANONIMIZADO]';

// 🔴 CORREÇÃO CRÍTICA: Aplicação do Padrão "as const"
// Substitui os Enums nativos banidos do Prisma, mantendo o JavaScript (bundle) minificado.
export const STUDY_MODE = {
  STANDARD: 'STANDARD',
  CHAOS: 'CHAOS',
} as const;

export type StudyModeType = (typeof STUDY_MODE)[keyof typeof STUDY_MODE];

export const DEVICE_TYPE = {
  PWA: 'PWA',
  IOT: 'IOT',
  WEB: 'WEB',
} as const;

export type DeviceTypeEnum = (typeof DEVICE_TYPE)[keyof typeof DEVICE_TYPE];

export const ENROLLMENT_STATUS = {
  ACTIVE: 'ACTIVE',
  PAUSED: 'PAUSED',
  DROPPED: 'DROPPED',
} as const;

// SSOT de validação de domínio compartilhada com o frontend (validators.ts)
export const FLASHCARD_LIMITS = {
  FRONT_MIN: 2,
  FRONT_MAX: 2000,
  BACK_MIN: 2,
  BACK_MAX: 3000,
  SOURCE_CONTEXT_MAX: 255,
} as const;

// SSOT de geração automatizada de flashcards via Gemini API (RF13 / UC16)
export const AI_GENERATION_LIMITS = {
  SOURCE_TEXT_MIN: 20,
  SOURCE_TEXT_MAX: 15000,
  MIN_CARDS: 1,
  MAX_CARDS: 15,
  DEFAULT_CARDS: 5,
} as const;

export const GEMINI_FLASHCARD_MODEL = 'gemini-4-hydrogen' as const;

// SSOT de sincronização temporal e virada de ciclo de estudo (RN06)
export const DEFAULT_TIMEZONE = 'America/Sao_Paulo' as const;
export const DEFAULT_ROLLOVER_TIME = '04:00' as const;
export const ROLLOVER_TIME_REGEX = /^([0-1]?[0-9]|2[0-3]):([0-5][0-9])$/;

// SSOT de limites cognitivos diários compartilhada com o frontend (validators.ts / RN01)
// `DAILY_NEW_MIN = 0` permite pausar cartões novos para esvaziar filas de atrasados sem sobrecarga.
export const USER_SETTINGS_LIMITS = {
  DAILY_NEW_MIN: 0,
  DAILY_NEW_MAX: 500,
  MAX_REVIEWS_MIN: 10,
  MAX_REVIEWS_MAX: 2000,
} as const;

// SSOT de conformidade LGPD (RF15 / RNF08 / Base Canônica §41)
// O TLD ".invalid" é reservado pela RFC 2606, garantindo que o e-mail sintético nunca exista.
export const LGPD_ANONYMIZED_CONTENT = '[Conteúdo anonimizado — LGPD]' as const;
// Lista canônica de marcadores de anonimização aceita por todos os filtros de leitura (retrocompatível)
export const ANONYMIZED_CONTENT_MARKERS = [
  ANONYMIZED_PAYLOAD,
  LGPD_ANONYMIZED_CONTENT,
] as const;
export const LGPD_ANONYMIZED_EMAIL_DOMAIN = 'invalid' as const;
export const LGPD_TRANSACTION_TIMEOUT_MS = 15000 as const;

// SSOT de Rate Limiting / Throttling no endpoint GraphQL (Base Canônica §17 / UI04)
// Janela curta protege contra picos imediatos; janela média permite sessões rápidas de estudo via teclado.
export const RATE_LIMIT_SHORT = {
  name: 'short',
  ttl: 10000,
  limit: 25,
} as const;

export const RATE_LIMIT_MEDIUM = {
  name: 'medium',
  ttl: 60000,
  limit: 100,
} as const;

// SSOT de Dias de Consolidação sistêmicos (RN10 — Fase 2 / Sprint 1):
// Fixo em Domingo (`0` no padrão dayjs.day()) sem necessidade de migration,
// reservando 1 dia por semana para saneamento de revisões atrasadas (`effectiveNewCardLimit = 0`).
export const CONSOLIDATION_WEEKDAYS = [0] as const;

// SSOT de modulação de cartões novos por fadiga cognitiva no dia lógico anterior (RN09 — Fase 2 / Sprint 1):
// Suspende novos cartões hoje quando ontem houve >= 1 revisão sob fadiga (`isFatiguedReview = true`, RN08)
// OU taxa de erro (`rating = 1`) >= 40% em amostra mínima de 10 revisões.
export const FATIGUE_MODULATION = {
  ERROR_RATE_THRESHOLD: 0.4,
  MIN_REVIEWS_FOR_ERROR_RATE: 10,
  ERROR_RATING: 1,
} as const;

// SSOT de limite defensivo da fila intercalada global do Modo Chaos (RF09 / RN05 / RNF04).
export const CHAOS_QUEUE_LIMITS = {
  DEFAULT: 50,
  MIN: 1,
  MAX: 100,
} as const;

// SSOT de janelas e pisos estatísticos de Telemetria/Analytics (RF06 / RN12 — Fase 2 / Sprint 2).
export const ANALYTICS_LIMITS = {
  RETENTION_DAYS_DEFAULT: 30,
  RETENTION_DAYS_MIN: 7,
  RETENTION_DAYS_MAX: 90,
  ACTIVITY_DAYS: 28,
  FORECAST_DAYS_DEFAULT: 14,
  FORECAST_DAYS_MIN: 7,
  FORECAST_DAYS_MAX: 30,
  FOCUS_WINDOW_LOOKBACK_DAYS: 30,
  FOCUS_WINDOW_MIN_TOTAL_REVIEWS: 15,
  FOCUS_WINDOW_MIN_BAND_REVIEWS: 5,
  // No FSRS-6, apenas Rating 1 (Again) representa lapso de esquecimento; ratings 2..4 são retenção positiva.
  RETENTION_PASS_MIN_RATING: 2,
  // Cache curto em memória para o hot path de `submitReview` (RNF04), evitando varredura de 30 dias a cada avaliação.
  FOCUS_WINDOW_CACHE_TTL_MS: 5 * 60 * 1000,
  FOCUS_WINDOW_CACHE_MAX_ENTRIES: 500,
} as const;

// SSOT do Multiplicador de Consistência e Bônus da Janela de Foco (RN11 / RN12 — Opção 3A).
// Acima de 100% da meta diária (`isFatiguedReview = true`), o bônus é suspenso (`CRAMMING_FALLBACK = 1.0`)
// sem aplicar punição destrutiva de leaderboard (`RN13` permanece em Stand By na Fase 3).
export const CONSISTENCY_MULTIPLIER = {
  BASE: 1.0,
  TIER_3_DAYS: 1.25,
  TIER_7_DAYS: 1.5,
  TIER_14_DAYS: 1.75,
  TIER_30_DAYS: 2.0,
  FOCUS_WINDOW_BONUS: 0.25,
  CRAMMING_FALLBACK: 1.0,
} as const;
