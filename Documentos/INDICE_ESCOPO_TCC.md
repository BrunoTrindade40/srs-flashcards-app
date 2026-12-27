---
# Índice Consolidado de Escopo e Integração do TCC (SSOT)
Projeto: srs-flashcards-app
Instituição: Universidade Vila Velha (UVV) — Sistemas de Informação
Autor: Bruno Santos Trindade
Orientador: Prof. Renato Sousa Botacim
Título (TCC I): Desenvolvimento de uma aplicação web baseada em flashcards, recuperação ativa e repetição espaçada utilizando o motor estocástico FSRS
Última consolidação: 2026-12-27
---

Este documento conecta a documentação técnica versionada no repositório (`d:\code\srs-flashcards-app\`) ao acervo acadêmico mestre (`D:\Documentos - TCC\`), estabelecendo a fronteira oficial entre **Fase 1 (TCC I — Concluída/Estável)**, **Fase 2 (TCC II — Ativa)** e **Fase 3 (Negócio — Stand By)**.

---

## 1. Hierarquia de Fontes da Verdade (SSOT)

### A. Dentro do repositório Git (`d:\code\srs-flashcards-app\`) — *Sempre prioritário para código*
1. `AGENTS.md` — Regras ativas do workspace (idioma `pt-BR` e governança de escopo).
2. `SOP_EdTech_Guidelines.md` — Diretrizes pedagógicas, UX cognitiva, segurança e anti-patterns.
3. `revisorCodigoSeniorRefeito.md` — Base canônica de qualidade de código (NestJS, Prisma, React 19, Apollo v4, Flexbox estrito, zero `any`). *(Obs.: `revisorCodigoSenior.legado.md` está superseded — não utilizar).*
4. `Documentos/Documento 01_Fundamentação Científica e Cognitiva.md` — Base teórica e motor FSRS-6 (`ts-fsrs`).
5. `Documentos/Documento 02_Especificação do MVP (Fase 1 _ TCC 1).md` — Escopo funcional, não funcional, regras de negócio e UI do MVP.
6. `Documentos/Documento 03_Escopo de Evolução Acadêmica e Produto (Fases 2 e 3).md` — Especificação da **Fase 2 (TCC II — Ativa)** e da **Fase 3 (Negócio — Stand By)**.
7. `Documentos/Documento 04_Arquitetura de Software e Estrutura de Repositório.md` — Topologia de pastas e padrões arquiteturais.
8. `Documentos/Documento 05_Modelagem de Dados e Integrações (Prisma & PostgreSQL).md` — Modelagem relacional, FSRS, LGPD e índices.
9. `Documentos/Documento 06_Gems, Prompts e Material de Referência.md` — Personas/Gems, biblioteca de prompts e referências ABNT.
10. `Documentos/DECISOES_ARQUITETURAIS_TCC2.md` — Diário de decisões arquiteturais e pedagógicas (ADRs) da Fase 2 (TCC II) para rastreabilidade técnica, redação da monografia (`Tese.docx`) e defesa.

### B. Acervo acadêmico mestre externo (`D:\Documentos - TCC\`) — *Consulta sob demanda (fora do Git)*
- `01_Gestao/` — Cronograma UVV TCC I (`2026/1`), formulários de acompanhamento (Anexo B) e questionário de pesquisa do orientador (`Formulário Professor Renato.docx`).
- `02_Referencias/` — PDFs científicos originais (Ebbinghaus, Wozniak, Bjork, Dunlosky, Karpicke, Roediger, Ericsson, Baddeley & Hitch, Mayer, Kirschner, Fogg, Ryan & Deci, Gwern Branwen, Junyao Ye et al. FSRS).
- `03_Modelos_Teses/` — Teses modelo de referência da UVV (TCC I e TCC II).
- `04_Escrita/` — Texto oficial da monografia (`Tese.docx`), `Referencial teorico.docx`, `Definições.docx`, `Integrações.docx` e `Fontes TCC - FlashCards.docx`.
- `05_Documentacao_Sistema/` — `Levantamento de Requisitos.docx`, MER (`Modelo Entidade-Relacionamento-2026-05-11-194018.png`), diagramas editáveis `.drawio` (`TCC1`, `TCC2`, `Negócio`, `DiagramaArq`) e `Exports_PDF/`.
- `06_Apresentacao/` — Roteiro de slides (`Texto Apresentação.docx` / `.pdf`) e gravação de apoio (`VID_20261006_145558250.mp4`).
- `07_Notas_e_Apoio/` — `Ideias que Não estão nos documentos.docx`, `Observações de IAs/`, `Resumos das fontes/` e `Traduções e Visões/`.

---

## 2. Matriz Oficial de Escopo por Fase

### Fase 1 / TCC 1 — **CONCLUÍDA (BASE ESTÁVEL DO MVP)**
| Código | Descrição | Fonte |
| :--- | :--- | :--- |
| **RF01** | Delegação de Identidade (Supabase Auth + validação JWT no NestJS) | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RF02** | Gestão de Decks (CRUD, arquivamento, organização) | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RF03** | Criação e edição de Flashcards (Frente e Verso) | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RF04** | Motor de Sessão de Estudo (fila diária, verso oculto — Active Recall) | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RF05** | Avaliação de Retenção (1–4) + Telemetria cognitiva (`reviewDurationMs` com grampo 60s) | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RF10** | Renderização de Markdown e LaTeX/KaTeX em texto leve | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RF15** | Exclusão de Conta e Anonimização Irreversível (LGPD Art. 18) | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RF16** | Interface de Gestão de Credenciais e Privacidade (reset senha, e-mail, exclusão) | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RNF01–06, RNF08** | React/Vite/TS, NestJS, Prisma+PostgreSQL limpo, índices compostos + paginação, AuthGuards JWT, Supabase Storage (fundação), Hard Delete + UUID anônimo | `Levantamento de Requisitos.docx` / `Doc 02` |
| **RN01–03, RN05–08** | Limites diários e priorização (`RN01`), Modal de reset de progresso (`RN02`), Fase de aprendizado/reenfileiramento intradiário máx. 3x (`RN03` / `Tese.docx`), Query backend do Modo Chaos (`RN05`), Rollover `04:00 AM` local (`RN06`), Leech Protection `SUSPENDED` após 8 lapsos (`RN07`), Flag de fadiga `isFatiguedReview` (`RN08`) | `Levantamento de Requisitos.docx` / `Doc 02` / `Tese.docx` |
| **UI01–UI05** | Flexbox estrito sem CSS Grid (`UI01`), Ancoragem estática superior clara (`UI02`), Fluxo mínimo na revisão (`UI03`), Atalhos de teclado Espaço/Enter + 1–4 (`UI04`), Curadoria visual / preview AST (`UI05`) | `Levantamento de Requisitos.docx` / `Doc 02` |

### Fase 2 / TCC 2 — **ESCOPO ATIVO (ABERTO EM 12/12/2026)**
- **Sprint 1 (Concluído em `13/12/2026` · Higiene em `27/12/2026`):** **RF09** (Interface e fluxo completo do Modo Chaos, visível também no mobile com contagem), **RN09** (Modulação de cartões novos por fadiga no dia anterior: `isFatiguedReview = true` ou ≥ 40% de erro `rating = 1` em ≥ 10 revisões) e **RN10** (Dia de Consolidação rígido sistêmico: Domingo `[0]`), aplicando o **Caminho 1** (suspensão unificada de `CardState.NEW` sob fadiga/consolidação, preservando 100% da Fase 1 em dias normais). *(Commits: `6c7af2a`, `56cfd06`, `3ef5426`, `052a03c`).*
- **Sprint 2 (Concluído em `27/12/2026`):** **RF06** (Rota `/stats` com 4 gráficos SVG/Flexbox — retenção, consistência 28d, *forecast* 14d e Janela de Foco — + *code-splitting* `React.lazy`), **RN11** (Multiplicador de consistência + freio suave anti-cramming em `submitReview`), **RN12** (Janela de Foco nas 4 faixas locais com piso 15/5) e **UI06** (Microcopy afetivo pós-sessão em 5 faixas nos modos `STANDARD` e `CHAOS`), seguindo as Opções aprovadas **1A, 2A, 3A e 4**. *(Commits: `f0cea47`, `622b7e7`).*
- **Sprint 3 (Próximo em fila):** **RF11** (Upload e Renderização Multimídia) e **RF12** (Importação CSV em blocos de 50).
- **Sprint 4 (Planejado):** **RNF07** (PWA Offline / IndexedDB com sync append-only idempotente) e **RN04** (Notificações Web Push VAPID + `@nestjs/schedule`, movida da Fase 1 para Fase 2 em 23/11/2026).

### Fase 3 / Negócio — **STAND BY (Não implementar sem comando explícito do usuário)**
- **RF07** (Mensageria WhatsApp/Telegram), **RF08** (Marketplace e pagamentos), **RF13 / UC16** (Geração de flashcards com IA — código prototipado e mantido comentado em Stand By), **RF14** (Portabilidade direcionada com DRM), **RF17** (Biometria IoT), **RNF09** (Proteção DRM anti-clonagem), **RN13** (Rendimentos decrescentes anti-cramming).

---

## 3. Status da Auditoria Documental e Validação da Fase 1 (27/11/2026)

1. **Terminologia do FSRS (Modelo Estocástico DSR):** ✅ Aplicado e auditado em `Tese.docx`, `Levantamento de Requisitos.docx` (`RN08`), `Texto Apresentação.docx` (Slide 4), `Definições.docx` (Seções 1 e 3) e `Fontes TCC - FlashCards.docx` *(bloco legado ao final de `Definições.docx` e linha 17 de `Fontes TCC` limpos em 27/11/2026; referências ABNT primárias de `FOGG`, `YE; SU; CAO` e `WOŹNIAK` conferidas nos PDFs)*.
2. **Referência cruzada do `RF16`, numeração das tabelas e UCs (`Tese.docx`):** ✅ Aplicado em `Levantamento de Requisitos.docx` (`RF16` → `RF15`) e `Tese.docx` (Tabelas 5–19 com `UC01`–`UC08` alinhadas aos diagramas `.drawio`). *(Ajuste menor sugerido quando redigir os capítulos de `Tese.docx`: atualizar a frase de `RN14` no Resumo/Abstract/Figura 3 para `learningSteps` + Learn Ahead).*
3. **Nomenclatura real do banco (`CardFSRSData`, `scheduledDays`, `due`, `isFatiguedReview`, `learningSteps`):** ✅ Aplicado em `Levantamento de Requisitos.docx` (`RNF04`, `RN02`, `RN03`, `RN05`, `RN08`), `Texto Apresentação.docx` (Slide 13) e `Definições.docx` *(pendente apenas atualizar a imagem do MER a partir do `schema.prisma` atual)*.
4. **Conformidade visual de `UI02` (Header claro sem Footer global):** ✅ Aplicado em `Levantamento de Requisitos.docx`, `Tese.docx` (Resumo/Abstract), `Fontes TCC - FlashCards.docx` e `Documento 02`.
5. **Decisão de escopo sobre `RN04` (`@nestjs/schedule`):** ✅ Movida oficialmente para a **Fase 2 (TCC II)** em `AGENTS.md`, `Documentos 02–04`, `Levantamento de Requisitos.docx` e diagramas `TCC1`, `TCC2` e `DiagramaArq` *(reexportar os `.pdf` correspondentes em `Exports_PDF/` após a edição dos `.drawio`)*.
6. **Documentação técnica no repositório Git (Lote 3):** ✅ `Documentos 01–06`, `AGENTS.md`, `README.md` (raiz, backend e frontend) e `.env.example` (backend e frontend) 100% consolidados e alinhados ao código da Fase 1 (incluindo arquitetura de arquivamento `RF02`, limites `RN01` `0..500`, paginação Opção A `RNF04`, `useFocusTrap` e `CardState.SUSPENDED`).
7. **Suítes automatizadas, builds e banco (Backend e Frontend):** ✅ Backend com **8/8 suítes unitárias (54/54 Jest)** + **1/1 suíte E2E GraphQL (3/3)**, `eslint`, `tsc --noEmit` e `npm run build` limpos, **11/11 migrations Prisma** aplicadas e schema `public` isolado do PostgREST; Frontend com **14/14 suítes ativas (45/45 Vitest + 1 `todo` Stand By)**, `npm run lint` ativo com `eslint-plugin-react-refresh` (**0 erros e 0 warnings**), `npm run build` (`graphql-codegen` + `tsc -b` + `vite build`) e auditoria estática zerados.
8. **Validação E2E manual no navegador (Fase 1 / MVP):** ✅ **8/8 cenários aprovados em 27/11/2026**, cobrindo login sem race condition (`RF01`), CRUD + preview AST Markdown/KaTeX em tema escuro (`RF02`, `RF03`, `RF10`, `UI05`), motor de estudo FSRS-6 com `learningSteps`, *Learn Ahead* e `Escape` global (`RF04`, `RF05`, `RN01`, `RN03`, `UI04`), ajustes de rollover (`RN06`) e largura uniforme `max-w-7xl` (`UI02`), *Leech Protection* (`RN07`) + reset `RN02` + botão padronizado `dueCardsCount`, recuperação de senha (`RF16`) e anonimização irreversível LGPD (`RF15`/`RNF08`) auditada via SQL direto no Supabase (`old_user=0`, `ghost_user=1`, transferência de `CardFSRSData`, `ReviewLog` e `Deck`, e logout limpo sem `403`).

---

## 4. Base de Preparação, Entregas e Decisões do TCC II (12/12/2026 – 27/12/2026)

> *(Governança atualizada em 27/12/2026: **Fase 2 / TCC II ativa**, **Sprints 1 e 2 concluídos**, **Sprint 3 próximo em fila**; **Fase 3 / Negócio permanece em Stand By**.)*

1. **Engenharia, DX, Cobertura, Seed e E2E Automatizado:** concluídos orquestrador na raiz (`npm run check`, `npm run dev`, `npm run test:front:cov`), alinhamento estrito de lint/formatação (`no-explicit-any: error` também no backend, `eslint-config-prettier`, Prettier dual-quote), Husky + `lint-staged`, CI no GitHub Actions em `@v5` (Node 24, 0 warnings), cobertura Vitest filtrada em `80,11%` Stmts / `83,57%` Lines (`59` testes + `1 todo`), refetch seletivo no Apollo Client v4 sem warnings, gerador determinístico FSRS-6 (`api-srs-backend/prisma/seed.ts`, 75 dias) e suíte E2E Playwright no Chromium (`5/5` testes + job paralelo `e2e` no CI).
2. **Estratégia de Validação no TCC II (sem estudo piloto online):** decidido não conduzir estudo piloto online com voluntários reais em produção; a validação utilizará a massa determinística do `prisma/seed.ts` e as suítes automatizadas (Jest, Vitest e Playwright), devendo a redação da Seção 5.2 de `Tese.docx` ser ajustada quando iniciar a escrita do TCC II.
3. **Parâmetros fechados do Sprint 1 (`RF09` / `RN09` / `RN10`):** Modo Chaos visível também no mobile com badge de contagem; `RN09` ativa quando o dia lógico anterior apresentar ≥ 1 log com `isFatiguedReview = true` ou taxa de erro (`rating = 1`) ≥ 40% com mínimo de 10 revisões; `RN10` fixa **Domingo (`[0]`)** sistemicamente em `domain.constants.ts` (sem migration).
4. **Notificações (`RN04`) e Stack TypeScript:** definido **Web Push (VAPID)** sobre o Service Worker do PWA (`RNF07`) como canal oficial para `RN04` (dispensando e-mail/SMTP) e mantido temporariamente o pareamento TypeScript `5.9.3` (backend) / `6.0.3` (frontend).
5. **Entrega do Sprint 1 e Higiene Pré-Sprint 2 (27/12/2026):**
   - **Sprint 1 concluído (`6c7af2a`, `56cfd06`):** `DailyStudyPolicyService` em `CommonModule` (`groupBy` de até 8 linhas + Caminho 1 unificado entre `StudyService` e `DeckService`), `RolloverService.getStudyCycleContext` imune a DST, query `dailyStudyPolicy`, `chaosStudyQueue` com `isPublished: true` e grampo `1..100`, `studyMode` em `submitReview`, `StudyPolicyBanner` no Dashboard e DeckDetails, botão Modo Caos com `chaos-due-badge` no Header (desktop/mobile) e rota `/study/chaos` reutilizando `useStudyQueueController`.
   - **Higiene Pré-Sprint 2 (`3ef5426`, `052a03c`):** extração de `createApolloCache()` em `web-srs-frontend/src/lib/apolloCache.ts` com `replaceDeduplicating` (prevenção de cartões fantasmas entre Modo Padrão e Modo Caos), proteção otimista de `dueCardsCount` em `useCreateFlashcardModal.ts`, remoção do enum órfão `card-state.enum.ts` e alinhamento de `StudyService.resolveStreak` ao contexto temporal imune a DST do `RolloverService`.
   - **Estado verificado das suítes (`27/12/2026`):** Backend com **10/10 suítes unitárias Jest (`75/75`)** + **1/1 suíte E2E GraphQL (`4/4`)**; Frontend com **21/21 suítes ativas Vitest (`74` testes ativos + `1 todo` Stand By)** e **7/7 testes Playwright E2E (Chromium)**; `npm run check` (`lint`, `typecheck`, `test`, `build`) limpo *(bundle frontend em `~1,14 MB`, anotado para code-splitting via `React.lazy` no Sprint 2 antes de `RF06`)*.
   - **Governança documental (SSOT):** criado `Documentos/DECISOES_ARQUITETURAIS_TCC2.md` (`ADR-01` a `ADR-08`) e consolidado este índice como **SSOT único do andamento por Sprint**.
6. **Entrega do Sprint 2 — Telemetria, Consistência, Janela de Foco e Microcopy (27/12/2026):**
   - **Etapa 2A (`f0cea47`):** zero migration Prisma; adição de `ANALYTICS_LIMITS` e `CONSISTENCY_MULTIPLIER`, helpers DST em `RolloverService` (`getLogicalDateKey`, `getLocalHour`, `getStudyDayRangeBounds`), `StudyAnalyticsService` (3 consultas paralelas sobre índices compostos existentes), query GraphQL `studyAnalytics`, multiplicador `RN11`/`RN12` com freio anti-cramming em `StudyService.submitReview` e extensão retrocompatível de `ReviewResult`.
   - **Etapa 2B (`622b7e7`):** *code-splitting* via `React.lazy` nas 6 páginas (chunk principal reduzido de `~1,14 MB` para `332,19 kB` / `102,79 kB` gzip, zero chunks > 500 kB), rota `/stats` com 4 gráficos SVG/Flexbox (`UI01`), integração no `Header` e `Dashboard`, `CrammingAlertBanner` (`RN11`) e `PostSessionFeedback` (`UI06`) em `StudySession` e `ChaosStudyPage`.
   - **Estado verificado das suítes (`27/12/2026`):** Backend com **11/11 suítes unitárias Jest (`85/85`)** + **1/1 suíte E2E GraphQL (`5/5`)**; Frontend com **23 suítes ativas Vitest + 1 skipped Stand By (`81` testes ativos + `1 todo`)**, cobertura **`81,43%` Stmts / `72,45%` Branch / `75,60%` Funcs / `84,37%` Lines**, e **9/9 testes Playwright E2E (Chromium)** validando `UI01` (0 CSS Grid) e `UI02` em desktop e mobile; `npm run check` limpo.
   - **Governança documental:** registrados `ADR-09` a `ADR-12` em `Documentos/DECISOES_ARQUITETURAIS_TCC2.md` consolidando as decisões **1A, 2A, 3A e 4**.
