import { CardState, Prisma } from '@prisma/client';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import {
  createEmptyCard,
  FSRS,
  Card as FSRSCard,
  Grade,
  Rating,
  State,
} from 'ts-fsrs';
import {
  ANALYTICS_LIMITS,
  DEFAULT_ROLLOVER_TIME,
  DEFAULT_TIMEZONE,
  DEVICE_TYPE,
  ENROLLMENT_STATUS,
  STUDY_MODE,
} from '../src/common/constants/domain.constants';
import {
  parseRolloverTime,
  RolloverService,
} from '../src/common/services/rollover.service';
import {
  toCardState,
  toFsrsState,
} from '../src/study/models/card-state.mapper';

dayjs.extend(utc);
dayjs.extend(timezone);

export const SEED_DECK_PREFIX = '[Seed TCC2]' as const;
export const SEED_DEFAULT_DAYS = 75 as const;
export const SEED_LEECH_THRESHOLD = 8 as const;
export const SEED_SUSPENDED_DUE_DATE = new Date('2099-12-31T23:59:59.999Z');

export const SEED_DECK_TITLES = [
  `${SEED_DECK_PREFIX} Engenharia de Software e Arquitetura`,
  `${SEED_DECK_PREFIX} Ciência Cognitiva e FSRS-6`,
  `${SEED_DECK_PREFIX} Estruturas de Dados e Algoritmos`,
  `${SEED_DECK_PREFIX} Baralho Arquivado (Referência)`,
] as const;

export type FocusWindowBand =
  'MORNING' | 'AFTERNOON' | 'EVENING' | 'LATE_NIGHT';

type CardCampaignProfile =
  | 'NEW'
  | 'LEECH'
  | 'OVERDUE'
  | 'DUE_TODAY_LEARNING'
  | 'DUE_TODAY_REVIEW'
  | 'FUTURE'
  | 'ARCHIVED_DUE';

interface SeedFlashcardTemplate {
  frontContent: string;
  backContent: string;
  sourceContext: string;
  profile: CardCampaignProfile;
  introDaysAgo: number;
  overdueStopDaysAgo?: number;
}

interface SeedDeckTemplate {
  title: string;
  description: string;
  isArchived: boolean;
  cards: SeedFlashcardTemplate[];
}

export interface GenerateSeedDatasetOptions {
  userId: string;
  timezone?: string | null;
  dailyRolloverTime?: string | null;
  referenceDate?: Date;
  randomSeed?: number;
}

export interface FocusBandStats {
  reviews: number;
  correct: number;
  accuracyPercent: number;
  avgLatencyMs: number;
}

export interface SeedDatasetSummary {
  decksTotal: number;
  activeDecks: number;
  archivedDecks: number;
  flashcardsTotal: number;
  studySessionsTotal: number;
  reviewLogsTotal: number;
  fatiguedReviewsTotal: number;
  fatiguedReviewsYesterday: number;
  statesCount: Record<CardState, number>;
  activeDueBuckets: {
    overdue: number;
    today: number;
    future: number;
    newWithoutFsrs: number;
    suspended: number;
  };
  focusWindow: Record<FocusWindowBand, FocusBandStats>;
}

export interface GeneratedSeedDataset {
  decks: Prisma.DeckCreateManyInput[];
  enrollments: Prisma.EnrollmentCreateManyInput[];
  flashcards: Prisma.FlashcardCreateManyInput[];
  studySessions: Prisma.StudySessionCreateManyInput[];
  cardFsrsData: Prisma.CardFSRSDataCreateManyInput[];
  reviewLogs: Prisma.ReviewLogCreateManyInput[];
  userStats: {
    currentStreak: number;
    longestStreak: number;
    totalXpDelta: number;
  };
  summary: SeedDatasetSummary;
}

interface MutableCardSimulation {
  flashcardId: string;
  deckId: string;
  isArchived: boolean;
  profile: CardCampaignProfile;
  introDaysAgo: number;
  overdueStopDaysAgo?: number;
  fsrsCard: FSRSCard | null;
  persistedState: CardState;
  dueDate: Date;
  lastReviewDate: Date | null;
  lastReviewDayOffset: number | null;
  locked: boolean;
  leechStep: 'WAIT_GRADUATE' | 'WAIT_LAPSE' | 'RECOVER_IN_SESSION';
}

const RATING_XP_MAP: Record<number, number> = {
  1: 3,
  2: 5,
  3: 10,
  4: 15,
};

/**
 * Gerador pseudoaleatório determinístico (Mulberry32).
 * Evita dependência de `Math.random()` para que testes e execuções com a mesma
 * data de referência produzam exatamente o mesmo conjunto de dados.
 */
export function createMulberry32(seed: number = 20261207): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Gera um UUID v4 sintaticamente válido a partir do PRNG determinístico,
 * atendendo ao tipo `@db.Uuid` do PostgreSQL sem pacotes extras.
 */
export function createDeterministicUuid(rng: () => number): string {
  const hex = (byte: number): string => byte.toString(16).padStart(2, '0');
  const bytes = Array.from({ length: 16 }, () => Math.floor(rng() * 256));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  return [
    bytes.slice(0, 4).map(hex).join(''),
    bytes.slice(4, 6).map(hex).join(''),
    bytes.slice(6, 8).map(hex).join(''),
    bytes.slice(8, 10).map(hex).join(''),
    bytes.slice(10, 16).map(hex).join(''),
  ].join('-');
}

const randomInt = (rng: () => number, min: number, max: number): number =>
  Math.floor(rng() * (max - min + 1)) + min;

const buildDeckTemplates = (): SeedDeckTemplate[] => [
  {
    title: SEED_DECK_TITLES[0],
    description:
      'Conceitos de arquitetura cliente-servidor, NestJS, GraphQL, LGPD e boas práticas de manutenção.',
    isArchived: false,
    cards: [
      {
        frontContent:
          'O que significa o padrão **SSOT (Single Source of Truth)** na arquitetura do projeto?',
        backContent:
          'Centralizar regras matemáticas e de negócio (FSRS-6, limites diários e rollover) exclusivamente no **backend NestJS/Prisma**, mantendo o frontend como terminal burro.',
        sourceContext: 'Documento 04 — Arquitetura SSOT',
        profile: 'NEW',
        introDaysAgo: 0,
      },
      {
        frontContent:
          'Por que o **Soft Delete** é proibido na exclusão de conta (`RF15` / `RNF08`)?',
        backContent:
          'Porque mantém PII associada ao usuário. A LGPD exige **Anonimização Irreversível** via transação atômica com usuário fantasma (`@invalid`) e *Hard Delete* físico no PostgreSQL e Supabase Auth.',
        sourceContext: 'Documento 05 — LGPD Art. 18',
        profile: 'NEW',
        introDaysAgo: 0,
      },
      {
        frontContent:
          'Qual é a diferença prática entre `npm --prefix <dir> run` e `npm --prefix <dir> exec` no npm 11?',
        backContent:
          '`run` altera o diretório de trabalho (`cwd`) para `<dir>`, lendo corretamente `.prettierrc`, `eslint.config.*` e `tsconfig.json`; `exec` mantém o `cwd` de quem chamou.',
        sourceContext: 'DX e Monorepo',
        profile: 'OVERDUE',
        introDaysAgo: 66,
        overdueStopDaysAgo: 12,
      },
      {
        frontContent:
          'Por que a regra `UI01` proíbe **CSS Grid** e exige exclusivamente **Flexbox**?',
        backContent:
          'Para reduzir imprevisibilidade de renderização entre viewports e garantir alinhamento unidimensional previsível em cartões e sessões de estudo.',
        sourceContext: 'Levantamento de Requisitos — UI01',
        profile: 'OVERDUE',
        introDaysAgo: 62,
        overdueStopDaysAgo: 10,
      },
      {
        frontContent:
          'Como o `ValidationPipe` global do NestJS impede injeção de campos não autorizados?',
        backContent:
          'Ativando `whitelist: true`, `forbidNonWhitelisted: true` e `transform: true` sobre DTOs decorados com `class-validator`.',
        sourceContext: 'Base Canônica §36',
        profile: 'DUE_TODAY_LEARNING',
        introDaysAgo: 1,
      },
      {
        frontContent:
          'Qual índice composto sustenta consultas da fila diária e do Modo Chaos em $O(\\log n)$ (`RNF04`)?',
        backContent:
          'O índice composto `@@index([userId, due])` na tabela `card_fsrs_data` (além de `@@index([userId, createdAt])` em `review_logs`).',
        sourceContext: 'Documento 05 — Performance',
        profile: 'DUE_TODAY_REVIEW',
        introDaysAgo: 58,
      },
      {
        frontContent:
          'Como o frontend evita o problema **N+1** e *overfetching* de contagens no Apollo Client v4?',
        backContent:
          'O backend calcula `dueCardsCount` em lote; no cliente, `TypePolicy` lê `.length` quando a coleção já está no `InMemoryCache` e consulta `_count` apenas quando ausente.',
        sourceContext: 'Base Canônica §21',
        profile: 'DUE_TODAY_REVIEW',
        introDaysAgo: 54,
      },
      {
        frontContent:
          'Por que a sincronização offline (`RNF07`) proíbe *Last-Write-Wins* nos logs de revisão?',
        backContent:
          'Porque `ReviewLog` é *append-only* (imutável). A sincronização usa UUID gerado no cliente e `createMany({ skipDuplicates: true })` para idempotência segura.',
        sourceContext: 'Documento 03 — RNF07',
        profile: 'FUTURE',
        introDaysAgo: 70,
      },
      {
        frontContent:
          'Qual é a função do `ErrorBoundary` ao redor do componente `MarkdownRenderer`?',
        backContent:
          'Isolar erros de *parsing* em expressões Markdown ou KaTeX malformadas para que uma fórmula inválida nunca derrube a árvore inteira do React.',
        sourceContext: 'SOP EdTech Eixo 2',
        profile: 'FUTURE',
        introDaysAgo: 68,
      },
      {
        frontContent:
          'Como o `RolloverService` trata fuso horário inválido no perfil do estudante (`RN06`)?',
        backContent:
          'Captura a exceção de `dayjs().tz(...)` em `try/catch` e aplica degradação segura para `America/Sao_Paulo` e horário `04:00`.',
        sourceContext: 'rollover.service.ts',
        profile: 'FUTURE',
        introDaysAgo: 64,
      },
      {
        frontContent:
          'Por que a `DangerZone` chama `logout({ localOnly: true })` após `anonymizeMe()`?',
        backContent:
          'Porque o usuário já foi excluído do Supabase Auth no backend; um `signOut()` global retornaria HTTP `403`. O modo local limpa a sessão e executa `client.clearStore()` no `finally`.',
        sourceContext: 'RF15 / AuthProvider',
        profile: 'FUTURE',
        introDaysAgo: 50,
      },
      {
        frontContent:
          'Qual estratégia protege contra *Scroll Jump* nos atalhos de teclado da sessão (`UI04`)?',
        backContent:
          'Invocar `e.preventDefault()` ao capturar `Space` e `Enter` para virar o cartão sem rolar a página.',
        sourceContext: 'SOP EdTech Eixo 3',
        profile: 'FUTURE',
        introDaysAgo: 46,
      },
    ],
  },
  {
    title: SEED_DECK_TITLES[1],
    description:
      'Fundamentação cognitiva (Ebbinghaus, Karpicke, Bjork, Fogg, Mayer) e matemática do motor estocástico FSRS-6.',
    isArchived: false,
    cards: [
      {
        frontContent:
          'Quais são as três variáveis do modelo **DSR** utilizado pelo algoritmo FSRS-6?',
        backContent:
          '**D**ificuldade (*Difficulty*), **S**tability (*Estabilidade*: intervalo em dias para $R = 90\\%$) e **R**ecuperabilidade (*Retrievability*).',
        sourceContext: 'YE et al. (2022) — FSRS',
        profile: 'NEW',
        introDaysAgo: 0,
      },
      {
        frontContent:
          'O que demonstra o **Testing Effect** segundo Karpicke & Roediger (2008)?',
        backContent:
          'A prática de **recuperação ativa** (*Active Recall*) consolida muito mais memória de longo prazo do que a releitura passiva repetida.',
        sourceContext: 'KARPICKE & ROEDIGER (2008)',
        profile: 'NEW',
        introDaysAgo: 0,
      },
      {
        frontContent:
          'Qual fórmula aproxima a curva de esquecimento no FSRS?\n\n$$R(t, S) = ?$$',
        backContent:
          '$$R(t, S) = \\left(1 + \\text{FACTOR} \\cdot \\frac{t}{9 \\cdot S}\\right)^{\\text{DECAY}}$$\n\nOnde $t$ são os dias decorridos desde a última revisão e $S$ é a estabilidade.',
        sourceContext: 'ts-fsrs / FSRS-6',
        profile: 'OVERDUE',
        introDaysAgo: 69,
        overdueStopDaysAgo: 11,
      },
      {
        frontContent:
          'Por que o projeto exige persistir `CardFSRSData.learningSteps` com `enable_short_term: true` (`RN03`)?',
        backContent:
          'Sem persistir o passo atual, cartões em `LEARNING` avaliados com `3 (Bom)` voltariam sempre ao passo `0`, impedindo a graduação para `REVIEW`.',
        sourceContext: 'study.service.ts / RN03',
        profile: 'OVERDUE',
        introDaysAgo: 60,
        overdueStopDaysAgo: 9,
      },
      {
        frontContent:
          'Como funciona o **Learn Ahead** na sessão do frontend (`RN03`)?',
        backContent:
          'Cartões cujo retorno do backend seja `LEARNING` ou `RELEARNING` são re-enfileirados na sessão ativa até o máximo de **3 reexposições**, sem bypass da 1ª resposta.',
        sourceContext: 'useStudyEngine.ts / RN03',
        profile: 'DUE_TODAY_LEARNING',
        introDaysAgo: 6,
      },
      {
        frontContent:
          'O que a regra `RN02` previne ao editar Frente ou Verso de um flashcard já estudado?',
        backContent:
          'Previne **envenenamento do dataset estocástico**: o usuário decide entre correção ortográfica (preserva histórico) ou reset (`resetProgress = true` retorna para `NEW`).',
        sourceContext: 'RN02 — Integridade FSRS',
        profile: 'DUE_TODAY_REVIEW',
        introDaysAgo: 57,
      },
      {
        frontContent:
          'Por que o sistema marca `isFatiguedReview = true` ao ultrapassar $100\\%$ da meta diária (`RN08`)?',
        backContent:
          'Para que o otimizador de gradiente descendente ignore erros cometidos sob exaustão ao calibrar os 21 parâmetros de `User.fsrsWeights`.',
        sourceContext: 'RN08 — Fadiga Cognitiva',
        profile: 'DUE_TODAY_REVIEW',
        introDaysAgo: 52,
      },
      {
        frontContent:
          'Como o **Modelo Comportamental de Fogg (B = MAP)** explica o papel das notificações (`RN04`)?',
        backContent:
          'O comportamento ocorre quando **M**otivação, **H**abilidade (baixa fricção) e **G**atilho (*Prompt* no horário da Janela de Foco) convergem simultaneamente.',
        sourceContext: 'FOGG (2009)',
        profile: 'FUTURE',
        introDaysAgo: 72,
      },
      {
        frontContent:
          'Qual princípio de **Bjork (1994)** fundamenta o **Modo Chaos (`RF09`)**?',
        backContent:
          '**Dificuldade Desejável** e **intercalação (*interleaving*)**: misturar baralhos diferentes impede o reconhecimento superficial pelo contexto da pasta.',
        sourceContext: 'BJORK (1994)',
        profile: 'FUTURE',
        introDaysAgo: 67,
      },
      {
        frontContent:
          'Por que **Ryan & Deci (2000)** justificam o bloqueio de gamificação vazia (PBL)?',
        backContent:
          'Pontos arbitrários e rankings incentivam *cramming* e motivação extrínseca frágil; a **Teoria da Autodeterminação** prioriza competência real e autonomia.',
        sourceContext: 'RYAN & DECI (2000)',
        profile: 'FUTURE',
        introDaysAgo: 61,
      },
      {
        frontContent:
          'Qual é a limitação da técnica de estudo intensivo na véspera (*cramming*) segundo Dunlosky et al. (2013)?',
        backContent:
          'Produz retenção ilusória de curtíssimo prazo com rápida queda na Curva de Ebbinghaus; a **prática distribuída** possui utilidade científica alta.',
        sourceContext: 'DUNLOSKY et al. (2013)',
        profile: 'FUTURE',
        introDaysAgo: 55,
      },
      {
        frontContent:
          'Como a **Teoria Cognitiva da Aprendizagem Multimídia** (Mayer, 2001) orienta a `UI03`?',
        backContent:
          'Elimina **carga cognitiva estranha** (menus, rodapés e ruído visual) durante a revisão para liberar memória de trabalho para o estímulo central.',
        sourceContext: 'MAYER (2001)',
        profile: 'FUTURE',
        introDaysAgo: 44,
      },
    ],
  },
  {
    title: SEED_DECK_TITLES[2],
    description:
      'Complexidade assintótica, estruturas de fila/árvore, casos de Leech Protection e manipulação de tempo lógico.',
    isArchived: false,
    cards: [
      {
        frontContent:
          'Qual é a complexidade de acesso ao próximo cartão da fila no frontend (`useStudyEngine`)?',
        backContent:
          '$O(1)$ — o cliente consome sempre o topo da fila (`index 0`) recebida ordenada pelo backend.',
        sourceContext: 'SOP Eixo 2',
        profile: 'NEW',
        introDaysAgo: 0,
      },
      {
        frontContent:
          'Qual é o grampo defensivo de latência cognitiva aplicado no `StudyService` (`RF05`)?',
        backContent:
          '```ts\nMath.max(0, Math.min(Math.round(reviewDurationMs), 60000))\n```\nLimita cada medição a **60 segundos** para não distorcer métricas quando a aba fica aberta.',
        sourceContext: 'study.service.ts',
        profile: 'NEW',
        introDaysAgo: 0,
      },
      {
        frontContent:
          '**[Leech #1]** Qual é a diferença exata entre estabilidade ($S$) após um lapso e fator de facilidade no SM-2?',
        backContent:
          'No FSRS, após um lapso em `REVIEW`, a nova estabilidade pós-lapso usa pesos dedicados ($w_{11}..w_{14}$) em função de $D$, $S$ anterior e $R$, evitando colapso fixo como no SM-2.',
        sourceContext: 'RN07 — Cartão Parasita Simulado',
        profile: 'LEECH',
        introDaysAgo: 58,
      },
      {
        frontContent:
          '**[Leech #2]** Como resolver a recorrência de busca binária $T(n) = T(n/2) + \\Theta(1)$ pelo Teorema Mestre?',
        backContent:
          'Como $a = 1$, $b = 2$ e $f(n) = \\Theta(n^{\\log_2 1}) = \\Theta(1)$, aplica-se o **Caso 2**: $T(n) = \\Theta(\\log n)$.',
        sourceContext: 'RN07 — Cartão Parasita Simulado',
        profile: 'LEECH',
        introDaysAgo: 50,
      },
      {
        frontContent:
          'Em que ordem estrita a fila diária (`RN01`) prioriza os cartões no backend?',
        backContent:
          '1º **Atrasados** (`due` mais antigo primeiro)\n2º **Revisões de hoje** (incluindo `REVIEW`, excluindo `SUSPENDED`)\n3º **Novos** (`NEW`, limitados por `dailyNewCardLimit` e saldo de `maxDailyReviews`).',
        sourceContext: 'RN01 — study.service.ts',
        profile: 'OVERDUE',
        introDaysAgo: 68,
        overdueStopDaysAgo: 11,
      },
      {
        frontContent:
          'Por que `CardState.SUSPENDED` precisa ser interceptado **antes** do `ts-fsrs`?',
        backContent:
          'Porque o `ts-fsrs` reconhece apenas estados cognitivos `0..3` (`NEW`, `LEARNING`, `REVIEW`, `RELEARNING`). Enviar `SUSPENDED` causaria erro na camada de algoritmo.',
        sourceContext: 'card-state.mapper.ts / RN07',
        profile: 'OVERDUE',
        introDaysAgo: 63,
        overdueStopDaysAgo: 9,
      },
      {
        frontContent:
          'Qual estratégia garante paginação incremental e deduplicação segura no cache Apollo (`RNF04`)?',
        backContent:
          'Lotes de **20 cartões**, `keyArgs: false` na `TypePolicy` e deduplicação com `new Set()` combinada a teto defensivo `take: 1000` no backend.',
        sourceContext: 'Documento 02 — RNF04',
        profile: 'DUE_TODAY_LEARNING',
        introDaysAgo: 1,
      },
      {
        frontContent:
          'Qual é a complexidade média de inserção e busca em uma *Hash Table* bem dimensionada (como `Set` / `Map`)?',
        backContent:
          '$O(1)$ amortizado no caso médio (e $O(n)$ no pior caso com colisões extremas).',
        sourceContext: 'Estruturas de Dados',
        profile: 'DUE_TODAY_REVIEW',
        introDaysAgo: 56,
      },
      {
        frontContent:
          'Como uma *B-Tree* composta `(userId, due)` acelera consultas de intervalo no PostgreSQL?',
        backContent:
          'Mantém as chaves ordenadas primeiro por `userId` e depois por `due`, permitindo *Index Range Scan* direto em `O(log n + k)` para o usuário autenticado.',
        sourceContext: 'PostgreSQL / RNF04',
        profile: 'DUE_TODAY_REVIEW',
        introDaysAgo: 48,
      },
      {
        frontContent:
          'Como o algoritmo **Fisher-Yates** garante embaralhamento uniforme em `shuffleArray`?',
        backContent:
          'Percorre o array do fim para o início trocando o índice `i` por um índice aleatório `j` em `[0, i]` em tempo $O(n)$ e espaço $O(1)$ auxiliar.',
        sourceContext: 'study.service.ts',
        profile: 'FUTURE',
        introDaysAgo: 71,
      },
      {
        frontContent:
          'Por que o gráfico de **carga futura (`RF06`)** agrupa `CardFSRSData.due` por dia lógico em vez de data UTC pura?',
        backContent:
          'Para que revisões agendadas entre `00:00` e o horário de virada (`04:00`) no fuso local sejam somadas ao dia de estudo correto do estudante.',
        sourceContext: 'RN06 + RF06',
        profile: 'FUTURE',
        introDaysAgo: 65,
      },
      {
        frontContent:
          'Qual é o papel do algoritmo **Mulberry32** usado em testes e seeds determinísticos?',
        backContent:
          'É um PRNG (*Pseudo-Random Number Generator*) de 32 bits simples e rápido que produz exatamente a mesma sequência numérica a partir de uma mesma semente inteira.',
        sourceContext: 'seed-generator.ts',
        profile: 'FUTURE',
        introDaysAgo: 45,
      },
    ],
  },
  {
    title: SEED_DECK_TITLES[3],
    description:
      'Baralho arquivado de propósito para validar RF02 (listagem em Arquivados, dueCardsCount = 0 e isolamento de estudo).',
    isArchived: true,
    cards: [
      {
        frontContent:
          'O que deve exibir `dueCardsCount` para um baralho com `isArchived = true` (`RF02`)?',
        backContent:
          'Sempre `0`, mesmo que seus flashcards possuam `CardFSRSData.due` vencidos.',
        sourceContext: 'deck.service.ts — RF02',
        profile: 'ARCHIVED_DUE',
        introDaysAgo: 65,
        overdueStopDaysAgo: 40,
      },
      {
        frontContent:
          'Baralhos arquivados podem entrar na fila do **Modo Chaos (`RN05`)**?',
        backContent:
          'Não. Tanto a fila padrão quanto o Modo Chaos filtram `deck: { isArchived: false }`.',
        sourceContext: 'study.service.ts — RN05',
        profile: 'ARCHIVED_DUE',
        introDaysAgo: 60,
        overdueStopDaysAgo: 35,
      },
      {
        frontContent:
          'Como restaurar um baralho arquivado para a área ativa de estudo?',
        backContent:
          'Acionando a mutação `toggleDeckArchive` pelo criador original do baralho.',
        sourceContext: 'RF02',
        profile: 'NEW',
        introDaysAgo: 0,
      },
      {
        frontContent:
          'O que acontece com baralhos arquivados na anonimização LGPD (`RF15`)?',
        backContent:
          'Seus textos/mídias privados são sanitizados e a posse é transferida ao usuário fantasma com `isArchived: true` e `isPublic: false` para neutralizar a cascata.',
        sourceContext: 'Documento 05 — RNF08',
        profile: 'NEW',
        introDaysAgo: 0,
      },
    ],
  },
];

const buildActiveDaySet = (): Set<number> => {
  // Conjunto de dias ativos (em dias atrás: 74..1, terminando ontem = 1).
  // Garante:
  // - Bloco contínuo de 18 dias (60..43) => longestStreak >= 18
  // - Pausa em 42 e esparsidade realista entre 41..10 (com pausa explícita em 10)
  // - Bloco contínuo de 9 dias (9..1) => currentStreak === 9
  const active = new Set<number>([74, 72, 70, 68, 66, 65, 63, 62]);

  for (let d = 60; d >= 43; d -= 1) {
    active.add(d);
  }

  const skippedInMiddle = new Set<number>([42, 37, 33, 29, 24, 19, 14, 10]);
  for (let d = 41; d >= 11; d -= 1) {
    if (!skippedInMiddle.has(d)) {
      active.add(d);
    }
  }

  for (let d = 9; d >= 1; d -= 1) {
    active.add(d);
  }

  return active;
};

const pickDayFocusBand = (dayOffset: number): FocusWindowBand => {
  // Distribuição de sessões pelas 4 faixas horárias do Sprint 2 (RN12)
  if (dayOffset === 1 || dayOffset === 15) {
    return 'MORNING';
  }
  if (dayOffset % 5 === 0) {
    return 'LATE_NIGHT';
  }
  if (dayOffset % 4 === 0) {
    return 'EVENING';
  }
  if (dayOffset % 3 === 0) {
    return 'AFTERNOON';
  }
  return 'MORNING';
};

const buildSessionTimestamp = (
  dayStart: Date,
  userTimezone: string,
  band: FocusWindowBand,
  rng: () => number,
): Date => {
  const localStart = dayjs(dayStart).tz(userTimezone);

  // `dayStart` começa no horário do rollover (ex.: 04:00 AM locais).
  // Somamos minutos sobre `dayStart` para permanecer dentro do mesmo dia lógico (RN06):
  // - MORNING (~08:15–10:15 quando rollover = 04:00) -> +255 a +375 min
  // - AFTERNOON (~14:15–16:15) -> +615 a +735 min
  // - EVENING (~19:00–21:00) -> +900 a +1020 min
  // - LATE_NIGHT (~23:00–00:30) -> +1140 a +1230 min
  let offsetMinutes: number;
  if (band === 'MORNING') {
    offsetMinutes = randomInt(rng, 255, 375);
  } else if (band === 'AFTERNOON') {
    offsetMinutes = randomInt(rng, 615, 735);
  } else if (band === 'EVENING') {
    offsetMinutes = randomInt(rng, 900, 1020);
  } else {
    offsetMinutes = randomInt(rng, 1140, 1230);
  }

  return localStart.add(offsetMinutes, 'minute').toDate();
};

const pickProfileGrade = (
  profile: CardCampaignProfile,
  band: FocusWindowBand,
  fsrsCard: FSRSCard,
  dayOffset: number,
  rng: () => number,
): Grade => {
  if (profile === 'OVERDUE' || profile === 'ARCHIVED_DUE') {
    if (fsrsCard.state === State.New) {
      return Rating.Good;
    }
    if (profile === 'OVERDUE' && dayOffset <= 24) {
      return rng() < 0.75 ? Rating.Hard : Rating.Good;
    }
    return rng() < 0.65 ? Rating.Good : Rating.Hard;
  }

  if (profile === 'DUE_TODAY_REVIEW') {
    if (fsrsCard.state === State.New || fsrsCard.state === State.Learning) {
      return Rating.Good;
    }
    if (band === 'LATE_NIGHT') {
      return rng() < 0.6 ? Rating.Hard : Rating.Good;
    }
    return rng() < 0.35 ? Rating.Hard : Rating.Good;
  }

  // Perfil FUTURE e comportamento natural calibrado por faixa horária (RN12)
  if (fsrsCard.state === State.New) {
    return band === 'MORNING' && rng() < 0.35 ? Rating.Easy : Rating.Good;
  }

  // Evita que cartões com perfil FUTURE atinjam acidentalmente o limiar de Leech (RN07),
  // mantendo a suspensão exclusiva aos 2 cartões do perfil LEECH.
  const canLapseWithoutLeech = fsrsCard.lapses < SEED_LEECH_THRESHOLD - 1;
  const roll = rng();
  if (band === 'MORNING') {
    if (roll < 0.06 && canLapseWithoutLeech) return Rating.Again;
    if (roll < 0.14) return Rating.Hard;
    if (roll < 0.75) return Rating.Good;
    return Rating.Easy;
  }

  if (band === 'AFTERNOON') {
    if (roll < 0.16 && canLapseWithoutLeech) return Rating.Again;
    if (roll < 0.34) return Rating.Hard;
    if (roll < 0.88) return Rating.Good;
    return Rating.Easy;
  }

  if (band === 'EVENING') {
    if (roll < 0.24 && canLapseWithoutLeech) return Rating.Again;
    if (roll < 0.48) return Rating.Hard;
    if (roll < 0.91) return Rating.Good;
    return Rating.Easy;
  }

  // LATE_NIGHT: maior incidência de esquecimentos e esforço
  if (roll < 0.42 && canLapseWithoutLeech) return Rating.Again;
  if (roll < 0.66) return Rating.Hard;
  if (roll < 0.94) return Rating.Good;
  return Rating.Easy;
};

const pickLatencyMs = (band: FocusWindowBand, rng: () => number): number => {
  if (band === 'MORNING') return randomInt(rng, 2200, 6200);
  if (band === 'AFTERNOON') return randomInt(rng, 4500, 11500);
  if (band === 'EVENING') return randomInt(rng, 6500, 13500);
  return randomInt(rng, 10500, 24000);
};

const computeStreaksFromActiveDays = (
  activeDaysDesc: number[],
): { currentStreak: number; longestStreak: number } => {
  // `activeDaysDesc` contém offsets inteiros (ex.: 1 = ontem, 2 = anteontem) em que houve log.
  const activeSet = new Set<number>(activeDaysDesc);

  let currentStreak = 0;
  let cursor = 1;
  while (activeSet.has(cursor)) {
    currentStreak += 1;
    cursor += 1;
  }

  let longestStreak = 0;
  let running = 0;
  for (let d = SEED_DEFAULT_DAYS; d >= 1; d -= 1) {
    if (activeSet.has(d)) {
      running += 1;
      if (running > longestStreak) {
        longestStreak = running;
      }
    } else {
      running = 0;
    }
  }

  return { currentStreak, longestStreak };
};

/**
 * Gera um conjunto completo e determinístico de baralhos, matrículas, flashcards,
 * sessões, estados FSRS-6 e logs de revisão ao longo de 75 dias para desenvolvimento do TCC II.
 */
export function generateSeedDataset(
  options: GenerateSeedDatasetOptions,
): GeneratedSeedDataset {
  const userTimezone = options.timezone?.trim() || DEFAULT_TIMEZONE;
  const userRolloverTime =
    options.dailyRolloverTime?.trim() || DEFAULT_ROLLOVER_TIME;
  const referenceDate = options.referenceDate ?? new Date();
  const rng = createMulberry32(options.randomSeed ?? 20261207);

  // `enable_fuzz: false` torna o agendamento 100% determinístico entre execuções
  const fsrs = new FSRS({
    enable_short_term: true,
    enable_fuzz: false,
  });

  const rolloverService = new RolloverService();
  // Confere parsing seguro do rollover antes de construir os ciclos lógicos
  parseRolloverTime(userRolloverTime);

  const todayBounds = rolloverService.getStudyDayBounds(
    userTimezone,
    userRolloverTime,
    referenceDate,
  );

  // Âncora no meio do ciclo lógico de hoje (evita fronteiras exatas de DST/rollover)
  const todayAnchor = dayjs(todayBounds.start).add(8, 'hour');

  const getBoundsForOffset = (
    dayOffset: number,
  ): { start: Date; end: Date } => {
    const anchorDate = todayAnchor.subtract(dayOffset, 'day').toDate();
    return rolloverService.getStudyDayBounds(
      userTimezone,
      userRolloverTime,
      anchorDate,
    );
  };

  const decks: Prisma.DeckCreateManyInput[] = [];
  const enrollments: Prisma.EnrollmentCreateManyInput[] = [];
  const flashcards: Prisma.FlashcardCreateManyInput[] = [];
  const simulatedCards: MutableCardSimulation[] = [];

  const templates = buildDeckTemplates();

  // Data base para criação dos baralhos/cartões (início da janela de 75 dias)
  const oldestBounds = getBoundsForOffset(SEED_DEFAULT_DAYS);

  for (const deckTpl of templates) {
    const deckId = createDeterministicUuid(rng);
    const enrollmentId = createDeterministicUuid(rng);

    decks.push({
      id: deckId,
      title: deckTpl.title,
      description: deckTpl.description,
      sourceLanguage: 'pt-BR',
      targetLanguage: 'pt-BR',
      isArchived: deckTpl.isArchived,
      isPublic: false,
      creatorId: options.userId,
      createdAt: oldestBounds.start,
      updatedAt: oldestBounds.start,
    });

    enrollments.push({
      id: enrollmentId,
      userId: options.userId,
      deckId,
      status: ENROLLMENT_STATUS.ACTIVE,
      createdAt: oldestBounds.start,
      updatedAt: oldestBounds.start,
    });

    for (const cardTpl of deckTpl.cards) {
      const flashcardId = createDeterministicUuid(rng);
      const cardIntroBounds =
        cardTpl.introDaysAgo > 0
          ? getBoundsForOffset(cardTpl.introDaysAgo)
          : todayBounds;

      flashcards.push({
        id: flashcardId,
        deckId,
        frontContent: cardTpl.frontContent,
        backContent: cardTpl.backContent,
        sourceContext: cardTpl.sourceContext,
        isPublished: true,
        isEditedAfterAi: false,
        createdAt: cardIntroBounds.start,
        updatedAt: cardIntroBounds.start,
      });

      simulatedCards.push({
        flashcardId,
        deckId,
        isArchived: deckTpl.isArchived,
        profile: cardTpl.profile,
        introDaysAgo: cardTpl.introDaysAgo,
        overdueStopDaysAgo: cardTpl.overdueStopDaysAgo,
        fsrsCard: null,
        persistedState: CardState.NEW,
        dueDate: cardIntroBounds.start,
        lastReviewDate: null,
        lastReviewDayOffset: null,
        locked: false,
        leechStep: 'WAIT_GRADUATE',
      });
    }
  }

  const activeDaySet = buildActiveDaySet();
  const studySessions: Prisma.StudySessionCreateManyInput[] = [];
  const reviewLogs: Prisma.ReviewLogCreateManyInput[] = [];

  const focusCounters: Record<
    FocusWindowBand,
    { reviews: number; correct: number; latencySum: number }
  > = {
    MORNING: { reviews: 0, correct: 0, latencySum: 0 },
    AFTERNOON: { reviews: 0, correct: 0, latencySum: 0 },
    EVENING: { reviews: 0, correct: 0, latencySum: 0 },
    LATE_NIGHT: { reviews: 0, correct: 0, latencySum: 0 },
  };

  let fatiguedReviewsTotal = 0;
  let fatiguedReviewsYesterday = 0;
  let totalXpDelta = 0;
  const daysWithActualReviews: number[] = [];

  interface PendingLogDraft {
    card: MutableCardSimulation;
    reviewDate: Date;
    grade: Grade;
    prevStateInt: State;
    prevStability: number;
    prevDifficulty: number;
    prevDue: Date;
    nextCard: FSRSCard;
    latencyMs: number;
    band: FocusWindowBand;
  }

  const applySingleReview = (
    card: MutableCardSimulation,
    reviewDate: Date,
    grade: Grade,
    band: FocusWindowBand,
  ): PendingLogDraft => {
    const currentCard: FSRSCard =
      card.fsrsCard ?? createEmptyCard<FSRSCard>(reviewDate);
    const prevStateInt = currentCard.state;
    const prevStability = currentCard.stability;
    const prevDifficulty = currentCard.difficulty;
    const prevDue = card.fsrsCard ? card.dueDate : reviewDate;

    const recordItem = fsrs.next(currentCard, reviewDate, grade);
    const nextCard = recordItem.card;

    const latencyMs = Math.max(0, Math.min(pickLatencyMs(band, rng), 60000));

    // Atualiza estado em memória respeitando a interceptação pré-FSRS do Leech Protection (RN07)
    if (nextCard.lapses >= SEED_LEECH_THRESHOLD) {
      card.fsrsCard = nextCard;
      card.persistedState = CardState.SUSPENDED;
      card.dueDate = SEED_SUSPENDED_DUE_DATE;
      card.lastReviewDate = reviewDate;
      card.locked = true;
    } else {
      card.fsrsCard = nextCard;
      card.persistedState = toCardState(nextCard.state);
      card.dueDate = nextCard.due;
      card.lastReviewDate = reviewDate;
    }

    return {
      card,
      reviewDate,
      grade,
      prevStateInt,
      prevStability,
      prevDifficulty,
      prevDue,
      nextCard,
      latencyMs,
      band,
    };
  };

  // Simulação cronológica dia a dia (do mais antigo -74 até ontem -1)
  for (let dayOffset = SEED_DEFAULT_DAYS - 1; dayOffset >= 1; dayOffset -= 1) {
    if (!activeDaySet.has(dayOffset)) {
      continue;
    }

    const dayBounds = getBoundsForOffset(dayOffset);
    const band = pickDayFocusBand(dayOffset);
    const sessionStart = buildSessionTimestamp(
      dayBounds.start,
      userTimezone,
      band,
      rng,
    );
    const studyMode =
      dayOffset % 7 === 0 ? STUDY_MODE.CHAOS : STUDY_MODE.STANDARD;

    const dayDrafts: PendingLogDraft[] = [];
    let cursorTime = sessionStart;

    const nextTick = (minutesDelta: number): Date => {
      cursorTime = new Date(cursorTime.getTime() + minutesDelta * 60000);
      if (cursorTime.getTime() > dayBounds.end.getTime() - 120000) {
        cursorTime = new Date(dayBounds.end.getTime() - 120000);
      }
      return cursorTime;
    };

    for (const card of simulatedCards) {
      if (card.profile === 'NEW' || card.locked) {
        continue;
      }

      if (card.introDaysAgo < dayOffset) {
        continue;
      }

      if (
        (card.profile === 'OVERDUE' || card.profile === 'ARCHIVED_DUE') &&
        card.overdueStopDaysAgo !== undefined &&
        dayOffset < card.overdueStopDaysAgo &&
        card.fsrsCard !== null &&
        card.dueDate.getTime() < todayBounds.start.getTime()
      ) {
        card.locked = true;
        continue;
      }

      // Se um cartão OVERDUE ainda não caiu antes de `todayStart` ao chegar no dia -5,
      // simulamos um lapso na sessão noturna do dia -5 para deixá-lo atrasado sem distorcer a manhã.
      if (
        card.profile === 'OVERDUE' &&
        dayOffset === 5 &&
        card.fsrsCard !== null &&
        card.dueDate.getTime() >= todayBounds.start.getTime()
      ) {
        const draft = applySingleReview(
          card,
          nextTick(1),
          Rating.Again,
          'LATE_NIGHT',
        );
        dayDrafts.push(draft);
        card.lastReviewDayOffset = dayOffset;
        card.locked = true;
        continue;
      }

      // Perfil DUE_TODAY_LEARNING é preparado nos minutos finais do ciclo de ontem (k=1)
      // para que seu `due` natural (+10 min) caia logo após `todayBounds.start`.
      if (card.profile === 'DUE_TODAY_LEARNING') {
        if (card.introDaysAgo === 6) {
          // Cartão 2: entra no dia -6 com Easy (+8d -> não vence antes), ou entra em -5 e
          // re-erra na madrugada de -1! Usamos revisão inicial em -6 e segunda revisão no fim de -1.
          if (dayOffset === 6) {
            const draft = applySingleReview(
              card,
              nextTick(1),
              Rating.Easy,
              band,
            );
            dayDrafts.push(draft);
            card.lastReviewDayOffset = dayOffset;
            continue;
          }
          if (dayOffset === 1) {
            const lateNightBeforeRollover = new Date(
              dayBounds.end.getTime() - 6 * 60000,
            );
            const draft = applySingleReview(
              card,
              lateNightBeforeRollover,
              Rating.Again,
              'LATE_NIGHT',
            );
            dayDrafts.push(draft);
            card.lastReviewDayOffset = dayOffset;
            card.locked = true;
            continue;
          }
          continue;
        }

        if (dayOffset === 1) {
          const lateNightBeforeRollover = new Date(
            dayBounds.end.getTime() - 5 * 60000,
          );
          const draft = applySingleReview(
            card,
            lateNightBeforeRollover,
            Rating.Good,
            'LATE_NIGHT',
          );
          dayDrafts.push(draft);
          card.lastReviewDayOffset = dayOffset;
          card.locked = true;
        }
        continue;
      }

      // Perfil LEECH: alterna `REVIEW` -> `Again` (incrementa lapse) -> `Good` (+12m, re-gradua)
      // preferencialmente fora da janela da manhã (RN12) até atingir 8 lapsos reais (RN07).
      if (card.profile === 'LEECH') {
        const leechBand: FocusWindowBand =
          band === 'MORNING' ? 'LATE_NIGHT' : band;
        if (!card.fsrsCard) {
          const t1 = nextTick(1);
          dayDrafts.push(applySingleReview(card, t1, Rating.Good, band));
          const t2 = new Date(t1.getTime() + 12 * 60000);
          dayDrafts.push(applySingleReview(card, t2, Rating.Good, band));
          card.leechStep = 'WAIT_LAPSE';
          card.lastReviewDayOffset = dayOffset;
          continue;
        }

        if (card.dueDate.getTime() <= dayBounds.end.getTime()) {
          const tFail = nextTick(1);
          const failDraft = applySingleReview(
            card,
            tFail,
            Rating.Again,
            leechBand,
          );
          dayDrafts.push(failDraft);
          card.lastReviewDayOffset = dayOffset;

          if (!card.locked) {
            // Re-gradua 12 min depois na mesma sessão para o próximo vencimento gerar novo lapso
            const tRecover = new Date(tFail.getTime() + 12 * 60000);
            dayDrafts.push(
              applySingleReview(card, tRecover, Rating.Good, band),
            );
          }
        }
        continue;
      }

      // Se o cartão é DUE_TODAY_REVIEW e seu vencimento já caiu exatamente dentro de hoje,
      // travamos novas revisões para preservá-lo na fila de hoje!
      if (
        card.profile === 'DUE_TODAY_REVIEW' &&
        card.fsrsCard &&
        card.dueDate.getTime() >= todayBounds.start.getTime() &&
        card.dueDate.getTime() <= todayBounds.end.getTime()
      ) {
        card.locked = true;
        continue;
      }

      const isDueOnThisDay =
        !card.fsrsCard || card.dueDate.getTime() <= dayBounds.end.getTime();

      if (!isDueOnThisDay) {
        continue;
      }

      const tReview = nextTick(1);
      const currentSnapshot =
        card.fsrsCard ?? createEmptyCard<FSRSCard>(tReview);

      let grade = pickProfileGrade(
        card.profile,
        band,
        currentSnapshot,
        dayOffset,
        rng,
      );

      // Nos últimos 12 dias, se algum cartão `DUE_TODAY_REVIEW` puder pousar naturalmente
      // dentro da janela de hoje (`todayBounds`), escolhemos essa avaliação e o travamos para hoje.
      if (card.profile === 'DUE_TODAY_REVIEW' && dayOffset <= 12) {
        const candidateGrades: Grade[] = [
          Rating.Good,
          Rating.Hard,
          Rating.Easy,
        ];
        for (const candidate of candidateGrades) {
          const previewDue = fsrs
            .next(currentSnapshot, tReview, candidate)
            .card.due.getTime();
          if (
            previewDue >= todayBounds.start.getTime() &&
            previewDue <= todayBounds.end.getTime()
          ) {
            grade = candidate;
            break;
          }
        }
      }

      const draft = applySingleReview(card, tReview, grade, band);
      dayDrafts.push(draft);
      card.lastReviewDayOffset = dayOffset;

      // Se um cartão de hoje/futuro começou em NEW com Good (LEARNING step 1, +10m),
      // concluímos a etapa intradiária ainda na sessão quando apropriado.
      if (
        !card.locked &&
        card.profile !== 'OVERDUE' &&
        card.profile !== 'ARCHIVED_DUE' &&
        card.fsrsCard &&
        card.fsrsCard.state === State.Learning
      ) {
        const tIntraday = new Date(tReview.getTime() + 12 * 60000);
        if (tIntraday.getTime() <= dayBounds.end.getTime() - 60000) {
          dayDrafts.push(applySingleReview(card, tIntraday, Rating.Good, band));
        }
      }

      // Garante que DUE_TODAY_REVIEW com `due` já caindo em hoje permaneça intacto até hoje
      if (
        card.profile === 'DUE_TODAY_REVIEW' &&
        card.fsrsCard &&
        card.dueDate.getTime() >= todayBounds.start.getTime() &&
        card.dueDate.getTime() <= todayBounds.end.getTime()
      ) {
        card.locked = true;
      }
    }

    // Garantia defensiva para `DUE_TODAY_REVIEW` e `FUTURE` no dia -1 (ontem),
    // além de preenchimento orgânico mínimo para manter dias ativos (streaks) e volume de logs.
    if (dayOffset === 1) {
      for (const card of simulatedCards) {
        if (card.profile === 'DUE_TODAY_REVIEW' && !card.locked) {
          const isToday =
            card.fsrsCard !== null &&
            card.dueDate.getTime() >= todayBounds.start.getTime() &&
            card.dueDate.getTime() <= todayBounds.end.getTime();
          if (!isToday) {
            // Tenta primeiro avaliar se Hard/Good/Easy no dia -1 cai em hoje; caso a estabilidade
            // já esteja longa, simula uma revisão nos últimos minutos do ciclo lógico de ontem (RN06)
            // para garantir que o vencimento (+10m) caia na fila de hoje.
            const tFallback = nextTick(1);
            const snap = card.fsrsCard ?? createEmptyCard<FSRSCard>(tFallback);
            const matchedTodayGrade = (
              [Rating.Hard, Rating.Good, Rating.Easy] as Grade[]
            ).find((candidate) => {
              const dueMs = fsrs
                .next(snap, tFallback, candidate)
                .card.due.getTime();
              return (
                dueMs >= todayBounds.start.getTime() &&
                dueMs <= todayBounds.end.getTime()
              );
            });

            if (matchedTodayGrade !== undefined) {
              dayDrafts.push(
                applySingleReview(card, tFallback, matchedTodayGrade, band),
              );
            } else {
              const lateNightDueToday = new Date(
                dayBounds.end.getTime() - 4 * 60000,
              );
              dayDrafts.push(
                applySingleReview(
                  card,
                  lateNightDueToday,
                  Rating.Again,
                  'LATE_NIGHT',
                ),
              );
            }
            card.locked = true;
          }
        }

        if (
          card.profile === 'FUTURE' &&
          card.fsrsCard &&
          card.dueDate.getTime() <= todayBounds.end.getTime()
        ) {
          const tBoost = nextTick(1);
          const draft = applySingleReview(card, tBoost, Rating.Easy, band);
          dayDrafts.push(draft);
        }
      }
    }

    // Garante atividade mínima em todo dia marcado no calendário (preservando streaks 18 e 9)
    // e carga suficiente nos dias de fadiga (-15 e -1) sem alterar perfis `OVERDUE`/`DUE_TODAY`.
    const minLogsForDay = dayOffset === 1 || dayOffset === 15 ? 12 : 3;
    if (dayDrafts.length < minLogsForDay) {
      const reviewedIdsToday = new Set(
        dayDrafts.map((d) => d.card.flashcardId),
      );
      const extraCandidates = simulatedCards.filter(
        (c) =>
          c.profile === 'FUTURE' &&
          c.introDaysAgo >= dayOffset &&
          !c.locked &&
          !reviewedIdsToday.has(c.flashcardId),
      );

      for (const extraCard of extraCandidates) {
        if (dayDrafts.length >= minLogsForDay) {
          break;
        }
        const tExtra = nextTick(1);
        const extraGrade =
          dayOffset === 1
            ? Rating.Easy
            : pickProfileGrade(
                extraCard.profile,
                band,
                extraCard.fsrsCard ?? createEmptyCard<FSRSCard>(tExtra),
                dayOffset,
                rng,
              );
        dayDrafts.push(applySingleReview(extraCard, tExtra, extraGrade, band));
        extraCard.lastReviewDayOffset = dayOffset;
      }
    }

    if (dayDrafts.length === 0) {
      continue;
    }

    daysWithActualReviews.push(dayOffset);

    // Ordena cronologicamente os logs da sessão (importante quando há entradas às 03:54 antes do rollover)
    dayDrafts.sort((a, b) => a.reviewDate.getTime() - b.reviewDate.getTime());

    const sessionId = createDeterministicUuid(rng);
    const firstReviewAt = dayDrafts[0].reviewDate;
    const lastReviewAt = dayDrafts[dayDrafts.length - 1].reviewDate;

    // Marca revisões finais dos dias -15 e -1 como fadiga cognitiva (RN08 / RN09)
    const isFatigueDay = dayOffset === 1 || dayOffset === 15;
    const fatigueStartIndex = isFatigueDay
      ? Math.max(
          0,
          dayDrafts.length -
            Math.min(6, Math.max(2, Math.floor(dayDrafts.length / 2))),
        )
      : dayDrafts.length;

    let sessionCorrect = 0;
    let sessionWrong = 0;
    let sessionXp = 0;

    dayDrafts.forEach((draft, idx) => {
      const isFatiguedReview = isFatigueDay && idx >= fatigueStartIndex;
      if (isFatiguedReview) {
        fatiguedReviewsTotal += 1;
        if (dayOffset === 1) {
          fatiguedReviewsYesterday += 1;
        }
      }

      // Alinhado ao `StudyAnalyticsService` (RN12): apenas Rating 1 (Again) representa erro; 2..4 contam como retenção positiva.
      const isCorrect =
        Number(draft.grade) >= ANALYTICS_LIMITS.RETENTION_PASS_MIN_RATING;
      if (isCorrect) {
        sessionCorrect += 1;
      } else {
        sessionWrong += 1;
      }

      const xp = RATING_XP_MAP[draft.grade] ?? 0;
      sessionXp += xp;
      totalXpDelta += xp;

      focusCounters[draft.band].reviews += 1;
      if (isCorrect) {
        focusCounters[draft.band].correct += 1;
      }
      focusCounters[draft.band].latencySum += draft.latencyMs;

      reviewLogs.push({
        id: createDeterministicUuid(rng),
        flashcardId: draft.card.flashcardId,
        userId: options.userId,
        sessionId,
        rating: draft.grade,
        state: draft.prevStateInt,
        reviewDurationMs: draft.latencyMs,
        elapsedDays: draft.nextCard.elapsed_days,
        isFatiguedReview,
        stabilityBefore: draft.prevStability,
        stabilityAfter: draft.nextCard.stability,
        difficultyBefore: draft.prevDifficulty,
        difficultyAfter: draft.nextCard.difficulty,
        scheduledDays: draft.nextCard.scheduled_days,
        due: draft.prevDue,
        createdAt: draft.reviewDate,
        version: 1,
        studyMode,
        lapses: draft.nextCard.lapses,
        reps: draft.nextCard.reps,
      });
    });

    studySessions.push({
      id: sessionId,
      userId: options.userId,
      startedAt: firstReviewAt,
      finishedAt: new Date(lastReviewAt.getTime() + 60000),
      deviceType: DEVICE_TYPE.WEB,
      studyMode,
      cardsReviewed: dayDrafts.length,
      correctCount: sessionCorrect,
      wrongCount: sessionWrong,
      xpEarned: sessionXp,
    });
  }

  // Persiste o estado final `CardFSRSData` para todos os cartões que saíram de `NEW`
  const cardFsrsData: Prisma.CardFSRSDataCreateManyInput[] = [];
  const statesCount: Record<CardState, number> = {
    [CardState.NEW]: 0,
    [CardState.LEARNING]: 0,
    [CardState.REVIEW]: 0,
    [CardState.RELEARNING]: 0,
    [CardState.SUSPENDED]: 0,
  };

  let overdueActive = 0;
  let todayActive = 0;
  let futureActive = 0;
  let newWithoutFsrsActive = 0;
  let suspendedActive = 0;

  for (const card of simulatedCards) {
    if (!card.fsrsCard) {
      statesCount[CardState.NEW] += 1;
      if (!card.isArchived) {
        newWithoutFsrsActive += 1;
      }
      continue;
    }

    const learningSteps =
      card.persistedState === CardState.SUSPENDED
        ? 0
        : card.fsrsCard.learning_steps;

    cardFsrsData.push({
      id: createDeterministicUuid(rng),
      flashcardId: card.flashcardId,
      userId: options.userId,
      stability: card.fsrsCard.stability,
      difficulty: card.fsrsCard.difficulty,
      elapsedDays: card.fsrsCard.elapsed_days,
      scheduledDays: card.fsrsCard.scheduled_days,
      reps: card.fsrsCard.reps,
      lapses: card.fsrsCard.lapses,
      learningSteps,
      state: card.persistedState,
      lastReview: card.lastReviewDate,
      due: card.dueDate,
      createdAt: oldestBounds.start,
      updatedAt: card.lastReviewDate ?? oldestBounds.start,
    });

    statesCount[card.persistedState] += 1;

    if (!card.isArchived) {
      if (card.persistedState === CardState.SUSPENDED) {
        suspendedActive += 1;
      } else if (card.dueDate.getTime() < todayBounds.start.getTime()) {
        overdueActive += 1;
      } else if (card.dueDate.getTime() <= todayBounds.end.getTime()) {
        todayActive += 1;
      } else {
        futureActive += 1;
      }
    }
  }

  const { currentStreak, longestStreak } = computeStreaksFromActiveDays(
    daysWithActualReviews,
  );

  const toBandStats = (band: FocusWindowBand): FocusBandStats => {
    const c = focusCounters[band];
    return {
      reviews: c.reviews,
      correct: c.correct,
      accuracyPercent:
        c.reviews > 0 ? Math.round((c.correct / c.reviews) * 1000) / 10 : 0,
      avgLatencyMs: c.reviews > 0 ? Math.round(c.latencySum / c.reviews) : 0,
    };
  };

  // Sanity-check em desenvolvimento: garante que toFsrsState aceita todos os estados dos logs
  if (reviewLogs.some((log) => log.state < 0 || log.state > 3)) {
    throw new Error(
      `ReviewLog inválido gerado fora da faixa FSRS 0..3 (toFsrsState ref=${String(toFsrsState(CardState.NEW))}).`,
    );
  }

  return {
    decks,
    enrollments,
    flashcards,
    studySessions,
    cardFsrsData,
    reviewLogs,
    userStats: {
      currentStreak,
      longestStreak,
      totalXpDelta,
    },
    summary: {
      decksTotal: decks.length,
      activeDecks: decks.filter((d) => !d.isArchived).length,
      archivedDecks: decks.filter((d) => d.isArchived).length,
      flashcardsTotal: flashcards.length,
      studySessionsTotal: studySessions.length,
      reviewLogsTotal: reviewLogs.length,
      fatiguedReviewsTotal,
      fatiguedReviewsYesterday,
      statesCount,
      activeDueBuckets: {
        overdue: overdueActive,
        today: todayActive,
        future: futureActive,
        newWithoutFsrs: newWithoutFsrsActive,
        suspended: suspendedActive,
      },
      focusWindow: {
        MORNING: toBandStats('MORNING'),
        AFTERNOON: toBandStats('AFTERNOON'),
        EVENING: toBandStats('EVENING'),
        LATE_NIGHT: toBandStats('LATE_NIGHT'),
      },
    },
  };
}
