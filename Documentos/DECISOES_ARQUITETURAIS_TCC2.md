---
# Documento: Registro de Decisões Arquiteturais e Pedagógicas (ADRs — Fase 2 / TCC II)
Área: Governança Arquitetural, Fundamentação Técnica e Subsídio à Monografia (Tese.docx)
Data de geração: 2026-12-27
Última revisão: 2026-12-27
Status: Ativo — Fase 2 (TCC II) em Execução
Fontes utilizadas: AGENTS.md, Documentos/INDICE_ESCOPO_TCC.md, Documentos/Documento 03_Escopo de Evolução Acadêmica e Produto (Fases 2 e 3).md, Documentos/Documento 06_Gems, Prompts e Material de Referência.md, histórico de commits da branch develop
---

Este documento registra, em formato de **Architectural Decision Records (ADRs)**, as decisões estratégicas, pedagógicas e de engenharia tomadas ao longo da **Fase 2 (TCC II)** do projeto `srs-flashcards-app`. O objetivo é manter rastreabilidade histórica dos *porquês* técnicos e cognitivos para consulta na redação da monografia (`D:\Documentos - TCC\04_Escrita\Tese.docx`), no alinhamento com o orientador (Prof. Renato Sousa Botacim) e na argumentação técnica durante a apresentação à banca examinadora.

---

## Índice de Decisões

| ID | Decisão | Requisitos / Área | Status | Commits |
| :--- | :--- | :--- | :--- | :--- |
| **ADR-01** | Estratégia de Validação Controlada no TCC II (Sem Estudo Piloto Online) | Governança / Metodologia TCC II | Aprovado | `440e6e6` |
| **ADR-02** | Canal Oficial de Notificações `RN04` via Web Push (VAPID) sobre PWA (`RNF07`) | `RN04`, `RNF07`, Sprint 4 | Aprovado | `440e6e6` |
| **ADR-03** | Centralização SSOT da Política Diária (`DailyStudyPolicyService`) e Agregação `groupBy` | `RN09`, `RN10`, `RNF04` | Implementado | `6c7af2a` |
| **ADR-04** | Calibração Determinística de `RN09` (Fadiga) e `RN10` (Dia de Consolidação Sistêmico) | `RN09`, `RN10`, Sprint 1 | Implementado | `440e6e6`, `6c7af2a` |
| **ADR-05** | Tratamento de `CardState.NEW` Resetados (`RN02`/`RN07`) sob Suspensão `RN09`/`RN10` (**Caminho 1**) | `RN02`, `RN07`, `RN09`, `RN10` | Implementado | `6c7af2a`, `56cfd06`, `3ef5426` |
| **ADR-06** | Contexto Temporal Imune a Horário de Verão (DST) via `RolloverService.getStudyCycleContext` | `RN06`, `RN09`, `RN10`, Streak | Implementado | `6c7af2a`, `052a03c` |
| **ADR-07** | Arquitetura e UX Cognitiva do Modo Chaos (`RF09`/`RN05`) | `RF09`, `RN05`, `UI01`, `UI03`, `UI04` | Implementado | `6c7af2a`, `56cfd06` |
| **ADR-08** | Política de Cache `replaceDeduplicating` no Apollo Client v4 (`apolloCache.ts`) | Frontend / Cache SSOT | Implementado | `3ef5426` |
| **ADR-09** | Gráficos SVG Nativos em Flexbox + *Code-Splitting* `React.lazy` (**Opção 1A**) | `RF06`, `UI01`, Performance | Implementado | `622b7e7` |
| **ADR-10** | Rota Dedicada `/stats` + Resumo Integrado no Dashboard (**Opção 2A**) | `RF06`, `UI02`, UX Cognitiva | Implementado | `622b7e7` |
| **ADR-11** | Analytics SSOT Zero-Migration, Janela de Foco (`RN12`) e Multiplicador/Freio Anti-Cramming (`RN11` — **Opção 3A**) | `RF06`, `RN11`, `RN12`, `RNF04` | Implementado | `f0cea47`, `622b7e7` |
| **ADR-12** | Microcopy Afetivo Dinâmico (`UI06`) via Telemetria Retrocompatível em `ReviewResult` | `UI06`, `RN11`, `UI04` | Implementado | `f0cea47`, `622b7e7` |

---

## ADR-01 — Estratégia de Validação Controlada no TCC II (Sem Estudo Piloto Online)

### Contexto
A monografia original do TCC I mencionava a possibilidade de conduzir um estudo piloto online com voluntários externos no TCC II. Contudo, a coleta com usuários reais em ambiente público exige infraestrutura multi-tenant de produção, monitoramento contínuo (ex.: Sentry), gestão de incidentes com dados pessoais reais sob a LGPD (RNF08) e controle experimental sujeito a evasão e ruído de amostra.

### Opções Avaliadas
1. **Estudo piloto online em produção com voluntários:** exigiria provisionamento de segundo projeto Supabase, observabilidade externa e comitê/termos éticos estendidos para amostra humana não controlada.
2. **Validação experimental em ambiente controlado com massa determinística + suítes automatizadas:** utilizar o gerador longitudinal de 75 dias já implementado para simulações FSRS-6 e validar regras comportamentais, integrações e UI em suítes automatizadas determinísticas.

### Decisão Adotada
Adotar **exclusivamente a validação em ambiente controlado e reprodutível** usando a massa determinística de 75 dias (`api-srs-backend/prisma/seed.ts` e `api-srs-backend/prisma/seed-generator.ts`) combinada com as suítes automatizadas do monorepo (Jest unitário e E2E GraphQL, Vitest e Playwright no navegador), dispensando deploy multi-tenant, Sentry ou segundo projeto Supabase.

### Justificativa Técnica e Pedagógica (ABNT)
- Simulações determinísticas permitem auditar com precisão a convergência e estabilidade dos parâmetros do **modelo estocástico otimizado por gradiente descendente** FSRS-6 (YE; SU; CAO, 2022) ao longo de múltiplos ciclos sem variância externa de adesão.
- Elimina exposição desnecessária de dados pessoais (PII) durante a etapa acadêmica, mantendo conformidade integral com a LGPD (RF15 / RNF08).

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** ausência de métricas subjetivas de satisfação coletadas em campo aberto; mitigado por cenários E2E ponta a ponta no navegador cobrindo carga cognitiva, fadiga e acessibilidade.
- **Lembrete obrigatório para escrita:** ajustar a **Seção 5.2 de `Tese.docx`** durante a redação do TCC II para descrever o protocolo experimental controlado baseado em simulação longitudinal determinística e testes automatizados.

### Arquivos-Chave
- `api-srs-backend/prisma/seed.ts`
- `api-srs-backend/prisma/seed-generator.ts`
- `Documentos/INDICE_ESCOPO_TCC.md`
- `AGENTS.md`

---

## ADR-02 — Canal Oficial de Notificações `RN04` via Web Push (VAPID) sobre PWA (`RNF07`)

### Contexto
A regra `RN04` (movida da Fase 1 para o Sprint 4 da Fase 2) prevê rotinas agendadas (`@nestjs/schedule`) para identificar estudantes com revisões pendentes e disparar lembretes alinhados ao comportamento diário sem causar fadiga ou dependência de terceiros pagos.

### Opções Avaliadas
1. **E-mail transacional via servidor SMTP:** alta taxa de filtragem em spam, latência percebida e custo operacional de reputação de domínio.
2. **Mensageria externa (WhatsApp/Telegram — `RF07`):** já classificada na Fase 3 (Negócio — Stand By) por exigir integração de APIs externas comerciais e fugir do escopo de TCC II.
3. **Web Push (protocolo VAPID) sobre o Service Worker do PWA (`RNF07`):** nativo do navegador e mobile instalável, gratuito, sem servidor SMTP e diretamente integrado ao manifesto PWA planejado para o mesmo Sprint 4.

### Decisão Adotada
Definir **Web Push (VAPID)** sobre o Service Worker do PWA (`RNF07`) como canal único e oficial para `RN04`, orquestrado por `@nestjs/schedule` no backend NestJS, sem servidor de e-mail/SMTP.

### Justificativa Técnica e Pedagógica (ABNT)
- No Modelo Comportamental de Fogg (FOGG, 2009), a formação de hábito depende da convergência entre motivação, habilidade (baixa fricção) e gatilho (*trigger*) oportuno. Uma notificação *push* local no dispositivo reduz o atrito de abertura diretamente para a fila de revisão diária.
- Reaproveita o registro do Service Worker que será construído para o modo offline (`RNF07`), mantendo coesão arquitetural no Sprint 4.

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** requer consentimento explícito do usuário no navegador (permissão `Notification`); em caso de recusa, o sistema degrada graciosamente sem bloquear o fluxo de estudo.

### Arquivos-Chave
- `Documentos/Documento 03_Escopo de Evolução Acadêmica e Produto (Fases 2 e 3).md`
- `Documentos/INDICE_ESCOPO_TCC.md`

---

## ADR-03 — Centralização SSOT da Política Diária (`DailyStudyPolicyService`) e Agregação `groupBy`

### Contexto
Na Fase 1, `StudyService.dueFlashcards` e `DeckService.computeDueCountsByDeck` calculavam limites diários independentemente. Com a entrada de `RN09` (fadiga ontem), `RN10` (Domingo de consolidação) e `chaosDueCount` (`RF09`), calcular essas regras em pontos separados geraria risco crítico de dessincronização entre o botão `Iniciar Estudo (N)` no Dashboard, o badge do Modo Caos no `Header` e os cartões realmente entregues na sessão. Além disso, buscar todos os `ReviewLog`s do dia anterior em memória violaria `RNF04` (eficiência de consultas).

### Opções Avaliadas
1. **Duplicar consulta de logs em `StudyService` e `DeckService`:** introduziria divergência silenciosa e múltiplas queries redundantes por requisição.
2. **Carregar todos os `ReviewLog`s do dia anterior no Node.js (`findMany`):** tráfego desnecessário e escalabilidade linear ruim para usuários com alto volume diário.
3. **Serviço único `DailyStudyPolicyService` em `CommonModule` + `prisma.reviewLog.groupBy`:** encapsula toda a política diária em um único ponto reutilizável e executa agregação no PostgreSQL.

### Decisão Adotada
Criar `CommonModule` exportando `DailyStudyPolicyService` (`evaluateForUser`) para consumo compartilhado entre `StudyModule` (`StudyService`, `StudyResolver`) e `DeckModule` (`DeckService`). A coleta de sinais do dia anterior executa `prisma.reviewLog.groupBy` agrupado por `['rating', 'isFatiguedReview']` sobre o índice composto `@@index([userId, createdAt])`, somando em memória no máximo **8 linhas agregadas** (`4` ratings × `2` booleanos), com cálculo paralelo opcional de `chaosDueCount` via `buildChaosQueueWhere`.

### Justificativa Técnica e Pedagógica (ABNT)
- Preserva integralmente o princípio **SSOT / Dumb Terminal**: `StudyService.dueFlashcards`, `DeckService.computeDueCountsByDeck` e a query GraphQL `dailyStudyPolicy` consomem exatamente os mesmos parâmetros (`effectiveNewCardLimit`, `newCardsSuspended`, `todayBounds`, `chaosDueCount`).
- Elimina inconsistências visuais ("clicar em `Iniciar Estudo (5)` e encontrar fila vazia"), reduzindo carga cognitiva estranha e frustração (MAYER, 2001) e garantindo conformidade de desempenho com `RNF04`.

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** adiciona uma chamada de política leve compartilhada no cache do Apollo (`GET_DAILY_STUDY_POLICY`) entre `Header`, `Dashboard`, `DeckDetails` e `SettingsForm` (em refetch pós-alteração de fuso/rollover). O ganho em consistência arquitetural supera amplamente o custo irrisório da agregação de 8 linhas.

### Arquivos-Chave
- `api-srs-backend/src/common/common.module.ts`
- `api-srs-backend/src/common/services/daily-study-policy.service.ts`
- `api-srs-backend/src/study/study.service.ts`
- `api-srs-backend/src/study/study.resolver.ts`
- `api-srs-backend/src/deck/deck.service.ts`

---

## ADR-04 — Calibração Determinística de `RN09` (Fadiga) e `RN10` (Dia de Consolidação Sistêmico)

### Contexto
A especificação da Fase 2 define proteção automática contra sobrecarga por fadiga no ciclo anterior (`RN09`) e reserva de dia semanal de consolidação sem novos cartões (`RN10`). Era necessário fechar os limiares numéricos exatos, evitar falsos positivos em sessões curtas e decidir se `RN10` exigiria nova coluna no banco de dados.

### Opções Avaliadas
1. **Para `RN09` — Ativar apenas por taxa de erro sem piso mínimo:** um estudante que errasse 1 de 2 revisões (50%) teria cartões novos bloqueados no dia seguinte injustamente.
2. **Para `RN10` — Coluna configurável por usuário no Prisma:** exigiria migration de schema, validação adicional de perfil e UI extra logo no Sprint 1 (risco de *overengineering* / violação de YAGNI).
3. **Limiares calibrados em constantes SSOT (`domain.constants.ts`):** `FATIGUE_MODULATION` com piso mínimo de 10 revisões para taxa de erro + sinal explícito `isFatiguedReview` (`RN08`); e `CONSOLIDATION_WEEKDAYS = [0]` (Domingo lógico).

### Decisão Adotada
- **`RN09`:** suspende cartões novos hoje (`effectiveNewCardLimit = 0`) quando o dia lógico anterior registrar **ao menos `1` revisão com `isFatiguedReview = true`** (`RN08`) **OU** **taxa de erro (`rating = 1`) `>= 40%` com amostra mínima de `10` revisões** (`FATIGUE_MODULATION`).
- **`RN10`:** fixa sistemicamente **Domingo (`[0]` no padrão `dayjs.day()`)** em `CONSOLIDATION_WEEKDAYS = [0]` avaliado sobre o `logicalWeekday` do `RolloverService`, sem migration no PostgreSQL.
- **Transparência contratual:** expor o enum GraphQL `NewCardsSuspensionReason` (`NONE`, `FATIGUE`, `CONSOLIDATION_DAY`, `BOTH`) no objeto `DailyStudyPolicy`.

### Justificativa Técnica e Pedagógica (ABNT)
- Sob sobrecarga cognitiva e fadiga, a qualidade da recuperação ativa cai e o estudante tende a avaliações imprecisas, distorcendo a estimativa de dificuldade/estabilidade no FSRS-6 (YE; SU; CAO, 2022) e prejudicando a metamemória (BJORK, 1994).
- O Dia de Consolidação semanal impede que o acúmulo exponencial de revisões pendentes somado a cartões novos crie espiral de abandono (DUNLOSKY et al., 2013), preservando consistência sustentável sem gamificação punitiva (RYAN; DECI, 2000).
- O uso de array constante (`CONSOLIDATION_WEEKDAYS = [0]`) segue YAGNI sem engessar evolução futura caso se torne configurável por usuário no produto.

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** estudantes que preferissem descansar ou consolidar em outro dia da semana (ex.: sábado) ficam vinculados ao domingo neste estágio acadêmico; em contrapartida, o modelo permanece determinístico, sem migração de banco e passível de generalização trivial via tabela de preferências no futuro.

### Arquivos-Chave
- `api-srs-backend/src/common/constants/domain.constants.ts`
- `api-srs-backend/src/study/models/daily-study-policy.model.ts`
- `api-srs-backend/src/common/services/daily-study-policy.service.ts`

---

## ADR-05 — Tratamento de `CardState.NEW` Resetados (`RN02`/`RN07`) sob Suspensão `RN09`/`RN10` (**Caminho 1**)

### Contexto
Na implementação da Fase 1, cartões já estudados que sofriam reset de progresso após edição substancial (`RN02`) ou reativação após *Leech* (`RN07`) possuíam registro em `CardFSRSData` com `state = CardState.NEW` e eram buscados na primeira query de `dueFlashcards` junto de `LEARNING`, `REVIEW` e `RELEARNING`. Ao introduzir a suspensão de cartões novos em `RN09`/`RN10` (`effectiveNewCardLimit = 0`), surgiu uma ambiguidade de domínio: esses cartões com `CardFSRSData` em `CardState.NEW` deveriam continuar aparecendo ou também ser pausados?

### Opções Avaliadas

| Caminho | Comportamento em dia normal (`newCardsSuspended = false`) | Comportamento sob suspensão (`newCardsSuspended = true`) | Avaliação |
| :--- | :--- | :--- | :--- |
| **Caminho 1 (Adotado)** | Preserva `[NEW, LEARNING, REVIEW, RELEARNING]` (100% compatível com Fase 1) | Pausa **todos** os `CardState.NEW` (`getEligibleDueStates(true) = [LEARNING, REVIEW, RELEARNING]` e `effectiveNewCardLimit = 0`) | **Máxima coerência semântica e pedagógica:** cumpre literalmente a promessa *"cartões novos pausados hoje"*. |
| **Caminho 2** | Preserva `[NEW, LEARNING, REVIEW, RELEARNING]` | Mantém `CardState.NEW` resetados (`RN02`/`RN07`) furando a suspensão e consome apenas os inéditos (`fsrsData: { none }`) | **Incoerente para o aluno:** o banner avisa *"0 cartões novos hoje"*, mas um card recém-resetado ou reativado após múltiplas falhas continuaria entrando como novo na fila. |
| **Caminho 3** | Separa `CardState.NEW` resetados para consumirem a cota diária também em dias normais | Pausa tudo junto com inéditos | **Risco de regressão na Fase 1:** alteraria o contrato validado na Fase 1 para dias normais sem necessidade. |

### Decisão Adotada
Adotar explicitamente o **Caminho 1** via função pura `getEligibleDueStates(newCardsSuspended)` em `DailyStudyPolicyService`, aplicada de forma idêntica em `StudyService.dueFlashcards` e `DeckService.computeDueCountsByDeck`:
- Quando `newCardsSuspended === false`: mantém `[CardState.NEW, CardState.LEARNING, CardState.REVIEW, CardState.RELEARNING]`.
- Quando `newCardsSuspended === true`: restringe a `[CardState.LEARNING, CardState.REVIEW, CardState.RELEARNING]` e zera `effectiveNewCardLimit = 0`.
- No frontend, `useCreateFlashcardModal.ts` consulta `GET_DAILY_STUDY_POLICY` em cache e bloqueia o incremento otimista de `dueCardsCount` ao criar novo flashcard quando `newCardsSuspended === true`, `effectiveNewCardLimit <= 0` ou o baralho está arquivado.

### Justificativa Técnica e Pedagógica (ABNT)
- Cartões resetados por `RN02` (conteúdo alterado) ou `RN07` (*Leech* com `>= 8` lapsos históricos) demandam exatamente o mesmo esforço cognitivo de codificação inicial — ou até maior, no caso de *leeches* — que cartões inéditos (BJORK, 1994). Permitir sua entrada em um dia de fadiga ou consolidação contradiria o propósito protetor de `RN09`/`RN10`.
- Além disso, mantém alinhamento absoluto entre a UI (`StudyPolicyBanner.tsx`), o contador `Iniciar Estudo (N)` e a fila real, evitando dissonância cognitiva no estudante (MAYER, 2001).

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** um cartão reativado via `RN02`/`RN07` em pleno domingo ou dia pós-fadiga aguarda até o próximo ciclo diário elegível (segunda-feira ou dia sem fadiga) para reingressar na fila; em contrapartida, nenhum comportamento da Fase 1 é alterado em dias normais.

### Arquivos-Chave
- `api-srs-backend/src/common/services/daily-study-policy.service.ts`
- `api-srs-backend/src/deck/deck.service.ts`
- `api-srs-backend/src/study/study.service.ts`
- `web-srs-frontend/src/hooks/useCreateFlashcardModal.ts`
- `web-srs-frontend/src/components/StudyPolicyBanner.tsx`

---

## ADR-06 — Contexto Temporal Imune a Horário de Verão (DST) via `RolloverService.getStudyCycleContext`

### Contexto
Cálculos de ciclo lógico diário ("hoje", "ontem" e dia da semana lógico `RN06`/`RN09`/`RN10`/streak) eram suscetíveis a duas falhas sutis em fusos horários com Horário de Verão (DST):
1. Subtrair `24 * 60 * 60 * 1000 ms` (`86.400.000 ms`) de `todayStart` (como ocorria originalmente em `StudyService.resolveStreak`) desloca o instante inicial em `±1 hora` em dias de transição de 23h ou 25h.
2. Utilizar diretamente `dayjs(date).tz(zone).subtract(1, 'day')` no `dayjs` também preserva ou propaga desvios no cálculo do instante de virada quando atravessa meia-noite de mudança de DST.

### Opções Avaliadas
1. **Subtrair `86.400.000 ms` no UTC:** simples, porém matematicamente incorreto em transições de 23h/25h (pode contar revisões da madrugada anterior dentro do ciclo errado).
2. **Ancoragem ao meio-dia (`12:00:00`) no fuso IANA antes do deslocamento de calendário:** calcula `YYYY-MM-DD` ao meio-dia local (longe da meia-noite/02h/03h onde ocorrem saltos de DST), desloca `±1 day` e só então reconstrói cada instante exato de rollover (`YYYY-MM-DD HH:mm:00`).

### Decisão Adotada
Implementar `RolloverService.getStudyCycleContext(userTimezone, dailyRolloverTime, referenceDate)` utilizando `shiftCalendarDateString` (ancorado às `12:00:00`) e `buildZonedRolloverStart`, expondo `todayBounds`, `yesterdayBounds` e `logicalWeekday`. Posteriormente (commit `052a03c`), unificar `StudyService.submitReview` e `resolveStreak` sobre essa mesma primitiva (eliminando a subtração fixa de `24h`), cobrindo o cenário com teste unitário de regressão DST de 25 horas e removendo o arquivo morto `card-state.enum.ts`.

### Justificativa Técnica e Pedagógica (ABNT)
- Garante que tanto a proteção contra fadiga (`RN09`), quanto o Domingo de consolidação (`RN10`) e a contagem de consistência (*streak*, base para `RN11` no Sprint 2 — FOGG, 2009) respeitem exatamente o horário de rollover (`RN06`) configurado pelo estudante em qualquer fuso IANA válido, com degradação segura para `America/Sao_Paulo`.
- Injetar `referenceDate` opcional torna regras dependentes de calendário 100% testáveis e determinísticas em CI independente do dia da semana ou fuso da máquina executora.

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** código ligeiramente mais verboso que uma subtração de milissegundos, compensado por encapsulamento único em `RolloverService` e cobertura determinística para transições DST.

### Arquivos-Chave
- `api-srs-backend/src/common/services/rollover.service.ts`
- `api-srs-backend/src/common/services/rollover.service.spec.ts`
- `api-srs-backend/src/study/study.service.ts`
- `api-srs-backend/src/study/study.service.spec.ts`

---

## ADR-07 — Arquitetura e UX Cognitiva do Modo Chaos (`RF09`/`RN05`)

### Contexto
Na Fase 1, apenas a query básica `chaosStudyQueue` existia no backend (`RN05`), sem contagem prévia, sem interface imersiva, sem distinção de telemetria em `ReviewLog` e sem decisão sobre exibição do baralho de origem ou visibilidade no mobile.

### Opções Avaliadas
1. **Exibir o título do baralho na frente do cartão:** facilitaria a associação contextual imediata por pista externa, reduzindo o benefício da prática intercalada (*interleaving*).
2. **Duplicar `useStudyEngine` em um segundo hook separado para Modo Chaos:** duplicaria lógica complexa de *Learn Ahead* (`RN03`), grampo de latência e *Optimistic UI* do Apollo.
3. **Ocultar origem na frente, expor botão responsivo com contagem SSOT e unificar motor em `useStudyQueueController`:** garante fidelidade pedagógica, paridade de contagem e zero duplicação de lógica.

### Decisão Adotada
- **Pedagogia & UI (`UI01`/`UI03`/`RF09`):** `ChaosStudyPage` opera em modo imersivo escuro 100% Flexbox sem exibir identificação de baralho na frente do cartão; o botão no `Header.tsx` fica visível em **desktop e mobile** com o `chaos-due-badge` refletindo `chaosDueCount` real vindo de `DailyStudyPolicyService` e desabilitado quando `0`.
- **Roteamento & Contratos:** rota estática `/study/chaos` declarada **antes** de `/study/:deckId` em `routes/index.tsx` para evitar colisão semântica; `getChaosStudyQueue` filtra estritamente `isPublished: true`, exclui `NEW` e `SUSPENDED`, grampeia `limit` entre `1..100` (`CHAOS_QUEUE_LIMITS.DEFAULT = 50`) e seleciona apenas `flashcard` (`select` enxuto, `RNF04`); `submitReview` recebe `studyMode: StudyMode = STANDARD` (`STANDARD` ou `CHAOS`) e grava o modo no `ReviewLog`.
- **Engenharia React (`useStudyQueueController`):** extrair controlador interno único em `useStudyEngine.ts` compartilhado por `useStudyEngine(deckId)` e `useChaosStudyEngine(limit = 50)`, preservando *Learn Ahead* (`MAX_REENQUEUES_PER_CARD = 3`), atalhos de teclado (`useStudyKeyboard` — `UI04`) e revalidação pós-alteração em `SettingsForm.tsx`.

### Justificativa Técnica e Pedagógica (ABNT)
- Misturar conteúdos vencidos de múltiplos baralhos sem pista contextual na frente força o estudante a discriminar conceitos e recuperar a resposta apenas pela pista semântica do estímulo — aplicação direta de **prática intercalada (*interleaved practice*)** e **dificuldade desejável** (BJORK, 1994; DUNLOSKY et al., 2013), potencializando o *Testing Effect* (KARPICKE; ROEDIGER, 2008).
- Exibir a contagem real no botão e bloqueá-lo quando vazia (`chaosDueCount = 0`) reduz fricção e evita cliques inúteis (MAYER, 2001).

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** a fila de até 50 cartões evita sobrecarga de memória/payload em contas grandes; caso existam mais de 50 revisões intercaladas pendentes, ao concluir o lote o estudante pode retornar e iniciar novo lote se `chaosDueCount > 0`.

### Arquivos-Chave
- `api-srs-backend/src/study/models/study-mode.enum.ts`
- `api-srs-backend/src/study/study.service.ts`
- `api-srs-backend/src/study/study.resolver.ts`
- `web-srs-frontend/src/hooks/useStudyEngine.ts`
- `web-srs-frontend/src/components/Header.tsx`
- `web-srs-frontend/src/pages/ChaosStudyPage.tsx`
- `web-srs-frontend/src/routes/index.tsx`
- `web-srs-frontend/src/components/settings/SettingsForm.tsx`

---

## ADR-08 — Política de Cache `replaceDeduplicating` no Apollo Client v4 (`apolloCache.ts`)

### Contexto
O `InMemoryCache` do frontend utilizava uma política `mergeDeduplicating` que fazia *append* (`[...existing, ...incoming]`) sobre as listas `myDecks`, `deckFlashcards`, `dueFlashcards`, `chaosStudyQueue` e `Deck.flashcards`. Como todas essas queries retornam a **coleção completa vigente** no servidor (sem cursor ou paginação `fetchMore`), esse *append* impedia a remoção de itens graduados ou arquivados: um cartão revisado e graduado no Modo Padrão podia permanecer como **"cartão fantasma"** no cache do Modo Caos (e vice-versa) até recarregar a página.

### Opções Avaliadas
1. **Usar `fetchPolicy: 'network-only'` sem cache normalizado:** resolveria o sintoma destruindo o suporte a *Optimistic UI* instantânea (`UI04`) e deduplicação entre componentes.
2. **Escrever `evict`/`modify` manuais em todas as mutations cruzadas:** acoplamento alto e propenso a esquecimento em novas features da Fase 2.
3. **Política `replaceDeduplicating` para listas completas não-paginadas:** substitui `existing` por `incoming` no retorno do servidor, deduplicando apenas repetição intra-payload via `Set`.

### Decisão Adotada
Extrair a configuração do cache para módulo puro `web-srs-frontend/src/lib/apolloCache.ts` (`replaceDeduplicating` + `createApolloCache()`), aplicado às coleções completas `myDecks`, `deckFlashcards`, `dueFlashcards`, `chaosStudyQueue` e `Deck.flashcards`. Políticas de concatenação incremental ficam explicitamente reservadas apenas a futuras queries com paginação cursor/offset via `fetchMore`.

### Justificativa Técnica e Pedagógica (ABNT)
- Restaura a autoridade real do backend (**SSOT**) sobre o cache normalizado sem abdicar da latência zero (*Optimistic UI* — `UI04`) intra-sessão.
- Desacoplar `createApolloCache()` das variáveis de ambiente (`VITE_API_URL` / Supabase) em `apollo.ts` permite que as suítes Vitest (`apolloCache.spec.ts` e `DeckDetails.spec.tsx`) exercitem exatamente o mesmo `InMemoryCache` da aplicação em produção.

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** se alguma dessas listas passar a adotar paginação sob demanda (`fetchMore` real) nas próximas fases, deverá receber explicitamente uma policy de merge incremental por cursor em vez de `replaceDeduplicating`.

### Arquivos-Chave
- `web-srs-frontend/src/lib/apolloCache.ts`
- `web-srs-frontend/src/lib/apollo.ts`
- `web-srs-frontend/tests/lib/apolloCache.spec.ts`
- `web-srs-frontend/tests/pages/DeckDetails.spec.tsx`

---

---

## ADR-09 — Gráficos SVG Nativos em Flexbox + *Code-Splitting* `React.lazy` (**Opção 1A**)

### Contexto
O bundle inicial do frontend encontrava-se em `~1,14 MB` (gerando alertas no `vite build` acima de 500 kB) antes da entrada dos painéis gráficos de `RF06`. Instalar uma biblioteca pesada de gráficos ampliaria ainda mais o pacote final e traria risco de renderização interna fora do padrão Flexbox (`UI01`).

### Opções Avaliadas
1. **Opção 1A (Adotada):** construir gráficos autorais em **SVG nativo leve** (`RetentionChart`, `ReviewForecastChart`) e componentes em **Flexbox puro** (`ConsistencyStreakChart`, `FocusWindowChart`), combinados a *code-splitting* via `React.lazy` nas 6 rotas da aplicação.
2. **Opção 1B:** instalar biblioteca externa (ex.: `recharts`) sobre `React.lazy`.

### Decisão Adotada
Adotar a **Opção 1A**: gráficos SVG/Flexbox autorais sem nenhuma nova dependência de produção e conversão das 6 páginas (`Login`, `Dashboard`, `StatisticsPage`, `DeckDetails`, `ChaosStudyPage`, `StudySession`) para `React.lazy` + `<Suspense>` em `web-srs-frontend/src/routes/index.tsx`.

### Justificativa Técnica e Pedagógica (ABNT)
- Preserva conformidade integral com **`UI01`** (auditoria Playwright DOM comprovou `0` elementos com CSS Grid) e remove ruído visual com visualizações enxutas voltadas exclusivamente à decisão pedagógica (MAYER, 2001).
- Elimina ~300–450 kB de biblioteca externa, warnings com React 19 e mocks de `ResizeObserver` no Vitest/jsdom, reduzindo o chunk inicial do `vite build` para **`332,19 kB` (`102,79 kB` gzip)**, com `StatisticsPage` carregado sob demanda em **`17,81 kB`** e `MarkdownRenderer` isolado em **`429,75 kB`** (zero alertas > 500 kB).

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** gráficos sem animações complexas de tooltip interativo por biblioteca terceira; compensado por controle total de acessibilidade (`role="img"`, `<title>`, `aria-label`), estabilidade determinística e código autoral defensável perante a banca.

### Arquivos-Chave
- `web-srs-frontend/src/routes/index.tsx`
- `web-srs-frontend/src/components/analytics/RetentionChart.tsx`
- `web-srs-frontend/src/components/analytics/ReviewForecastChart.tsx`
- `web-srs-frontend/src/components/analytics/ConsistencyStreakChart.tsx`
- `web-srs-frontend/src/components/analytics/FocusWindowChart.tsx`

---

## ADR-10 — Rota Dedicada `/stats` + Resumo Integrado no Dashboard (**Opção 2A**)

### Contexto
Era necessário definir se os 4 painéis gráficos de `RF06` seriam embutidos diretamente no `/dashboard` ou isolados em página própria alimentada por resumo enxuto na tela inicial.

### Opções Avaliadas
1. **Opção 2A (Adotada):** criar a rota dedicada `/stats` (`StatisticsPage.tsx`) acessível pelo `Header` (desktop e mobile) e pelo `Dashboard`, exibindo no `/dashboard` apenas os indicadores de ação rápida (badges de multiplicador `RN11`, Janela de Foco `RN12` e `CrammingAlertBanner` quando ativo).
2. **Opção 2B:** incorporar todos os 4 gráficos diretamente no `/dashboard`.

### Decisão Adotada
Adotar a **Opção 2A**, isolando os gráficos completos e o seletor de janela (`14d` / `30d` / `60d`) em `/stats` (`StatisticsPage.tsx`), mantendo a barra superior clara e acessível (`Header.tsx` com atalho `Estatísticas`) e preservando o `/dashboard` focado nos baralhos e na retomada imediata de estudo.

### Justificativa Técnica e Pedagógica (ABNT)
- Reduz carga cognitiva estranha no fluxo cotidiano de entrada (MAYER, 2001): o estudante visualiza sua ofensiva, multiplicador e melhor faixa horária em um olhar sem rolagem extensa antes de iniciar a sessão, e aprofunda sua curva de retenção/previsão em `/stats` quando desejar reflexão metacognitiva (BJORK, 1994).

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** demanda 1 clique adicional para consultar séries históricas detalhadas; mitigado por atalhos diretos no `Header`, no `Dashboard` e ao término de cada sessão de estudo.

### Arquivos-Chave
- `web-srs-frontend/src/pages/StatisticsPage.tsx`
- `web-srs-frontend/src/components/Header.tsx`
- `web-srs-frontend/src/components/DashboardStats.tsx`
- `web-srs-frontend/src/pages/Dashboard.tsx`

---

## ADR-11 — Analytics SSOT Zero-Migration, Janela de Foco (`RN12`) e Multiplicador/Freio Anti-Cramming (`RN11` — **Opção 3A**)

### Contexto
Os requisitos `RF06`, `RN11` e `RN12` precisavam ser entregues sobre a infraestrutura existente do PostgreSQL/Prisma sem criar tabelas redundantes nem reativar a mecânica punitiva de Fase 3 (`RN13`, pontuação `0.1` em *leaderboards*). Além disso, toda agregação de horários e dias lógicos precisava respeitar `RN06` e resistir a transições de Horário de Verão (DST).

### Opções Avaliadas
1. **Para Persistência — Criar novas tabelas agregadas:** exigiria migration no Supabase e sincronização extra em toda mutação de revisão.
2. **Para `RN11` — Opção 3B:** exibir multiplicador apenas visualmente sem impactar `gainedXp` em `submitReview`.
3. **Opção 3A (Adotada):** arquitetura **zero migration** em `StudyAnalyticsService` (3 queries paralelas sobre índices compostos `@@index([userId, createdAt])` e `@@index([userId, due])` + helpers DST `getLogicalDateKey`, `getLocalHour` e `getStudyDayRangeBounds` em `RolloverService`), aplicando o multiplicador `RN11`/`RN12` também sobre `gainedXp` em `StudyService.submitReview` dentro da meta saudável (`<= 100%`) e suspendendo bônus (`1.0x`) quando `isFatiguedReview === true`.

### Decisão Adotada
- **`RN12` (Janela de Foco):** classifica logs dos últimos 30 dias em 4 faixas locais (`MORNING` 06h–11h59, `AFTERNOON` 12h–17h59, `EVENING` 18h–22h59, `LATE_NIGHT` 23h–05h59); exige piso de **`15` revisões totais** e **`5` revisões na faixa**; elege a faixa de **maior taxa de retenção positiva (`rating >= 2`)**, desempatando por **menor latência média (`reviewDurationMs`)**, maior volume e ordem canônica.
- **`RN11` (Multiplicador + Freio Suave):** progressão por *streak* (`<3d: 1.0x`, `>=3d: 1.25x`, `>=7d: 1.5x`, `>=14d: 1.75x`, `>=30d: 2.0x`) somada a `+0.25x` na Janela de Foco (`evaluateFocusWindowFromLogs` / `resolveBestFocusBand`). Ao atingir/ultrapassar `maxDailyReviews` (`isFatiguedReview = true`), `computeEffectiveMultiplier` retorna `1.0x` (sem bônus extra) e `CrammingAlertBanner` orienta o descanso sem bloquear revisões e sem tocar em `RN13`.
- **Consistência em 28 dias (`RF06`):** `metDailyGoal` reflete hábito diário ativo (`>= 1` revisão no ciclo lógico), alinhado a `StudyService.resolveStreak`.

### Justificativa Técnica e Pedagógica (ABNT)
- Reforça o hábito consistente em detrimento do estudo massivo de véspera (*cramming*), unindo gatilho/capacidade do Modelo de Fogg (FOGG, 2009), superioridade da prática distribuída (DUNLOSKY et al., 2013), autonomia sem punição vazia PBL (RYAN; DECI, 2000) e calibração de desempenho por latência cognitiva (BJORK, 1994).
- Cumpre `RNF04` utilizando estritamente os índices compostos já existentes e mantendo toda matemática no servidor (SSOT / *Dumb Terminal*).

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** o cálculo on-the-fly em `StudyAnalyticsService` escala linearmente com os logs da janela de 30–90 dias por usuário; totalmente confortável no escopo acadêmico/individual e facilmente cacheável ou materializável no futuro sem alterar contratos GraphQL.

### Arquivos-Chave
- `api-srs-backend/src/common/constants/domain.constants.ts`
- `api-srs-backend/src/common/services/rollover.service.ts`
- `api-srs-backend/src/study/models/focus-window-band.enum.ts`
- `api-srs-backend/src/study/models/study-analytics.model.ts`
- `api-srs-backend/src/study/study-analytics.helpers.ts`
- `api-srs-backend/src/study/study-analytics.service.ts`
- `api-srs-backend/src/study/study.service.ts`
- `api-srs-backend/src/study/study.resolver.ts`
- `web-srs-frontend/src/components/analytics/CrammingAlertBanner.tsx`

---

## ADR-12 — Microcopy Afetivo Dinâmico (`UI06`) via Telemetria Retrocompatível em `ReviewResult`

### Contexto
Ao concluir uma sessão em `StudySession.tsx` ou `ChaosStudyPage.tsx`, o cliente precisava exibir imediatamente uma mensagem calibrada ao percentual real da meta diária (`<50%`, `50–80%`, `80–100%`, `>100%` ou estado neutro `IDLE`) sem disparar nova query de analytics com estado de carregamento perceptível no fim da fila (`UI04`).

### Opções Avaliadas
1. **Consultar `studyAnalytics` ao entrar no estado vazio pós-sessão:** introduziria latência extra ou *flash* de texto genérico antes de receber os números do servidor.
2. **Estender `ReviewResult` de forma retrocompatível:** devolver `todayReviewCount`, `maxDailyReviews`, `appliedMultiplier` e `isFatiguedReview` na própria resposta de `submitReview`.

### Decisão Adotada
Estender `ReviewResult` em `api-srs-backend/src/study/models/review-result.model.ts` com os 4 campos retrocompatíveis e derivar o feedback no frontend por meio das funções puras de `web-srs-frontend/src/domain/studyFeedback.ts` (`getPostSessionFeedback`, incluindo `formatShortDatePtBr` via `split("-")` imune a deslocamento de fuso horário), renderizado por `PostSessionFeedback.tsx` em ambos os modos de estudo (`STANDARD` e `CHAOS`). Em `useStudyEngine.ts`, a telemetria é vinculada ao `sessionKey` via estado derivado sem `setState` dentro de `useEffect`, em conformidade com React 19 e `eslint-plugin-react-hooks`.

### Justificativa Técnica e Pedagógica (ABNT)
- Conecta o desfecho emocional imediato à autoeficácia do estudante (RYAN; DECI, 2000), usando validação positiva na faixa saudável (`<50%` a `100%`) e humor empático com alerta de sobrecarga acima de `100%` sem gerar ansiedade ou distração no meio das revisões (MAYER, 2001).

### Trade-offs e Subsídio para Tese/Apresentação
- **Trade-off:** se o estudante abrir uma fila já vazia (`0` revisões realizadas naquela sessão), `PostSessionFeedback` exibe intencionalmente o estado neutro `IDLE` preservando latência zero; a visão completa do dia permanece sempre disponível em `/stats`.

### Arquivos-Chave
- `api-srs-backend/src/study/models/review-result.model.ts`
- `api-srs-backend/src/study/study.service.ts`
- `web-srs-frontend/src/domain/studyFeedback.ts`
- `web-srs-frontend/src/hooks/useStudyEngine.ts`
- `web-srs-frontend/src/components/PostSessionFeedback.tsx`
- `web-srs-frontend/src/pages/StudySession.tsx`
- `web-srs-frontend/src/pages/ChaosStudyPage.tsx`

---

## Checklist Rápido para Redação de `Tese.docx` e Defesa à Banca

- **Metodologia (Seção 5.2 de `Tese.docx`):** substituir referência a piloto online com voluntários pela validação determinística local (seed FSRS-6 de 75 dias + Jest + Vitest + Playwright), citando conformidade LGPD e reprodutibilidade científica (**ADR-01**).
- **Coerência Pedagógica do Caminho 1 (`RN09`/`RN10`):** explicar por que cartões resetados (`RN02`) ou reativados pós-*Leech* (`RN07`) em `CardState.NEW` também são suspensos em dias de fadiga/consolidação, mantendo 100% da Fase 1 em dias normais (**ADR-05**).
- **Eficiência e SSOT no Banco (`RNF04`):** destacar a agregação `groupBy(['rating', 'isFatiguedReview'])` (máximo 8 linhas retornadas via índice composto) servindo `StudyService` e `DeckService` (**ADR-03**), bem como o dashboard `StudyAnalyticsService` operando **sem migrations extras** sobre os índices compostos existentes (**ADR-11**).
- **Robustez Temporal (`RN06`/`RN09`/`RN10`/`RN12`):** mostrar a solução de ancoragem ao meio-dia IANA contra bugs de Horário de Verão (DST) unificada entre política diária, cálculo de *streak* e janelas históricas/futuras (`RolloverService`) (**ADR-06**, **ADR-11**).
- **Prática Intercalada no Modo Chaos (`RF09`/`RN05`):** enfatizar a ocultação do nome do baralho na frente do cartão (`BJORK, 1994`; `DUNLOSKY et al., 2013`), o badge SSOT compartilhado e a prevenção de cartões fantasmas no Apollo Cache (**ADR-07**, **ADR-08**).
- **Visualização Analítica, Bundle e Design Comportamental (`RF06`/`RN11`/`RN12`/`UI06`):** argumentar sobre gráficos SVG nativos em 100% Flexbox (`UI01`), redução do chunk inicial de `~1,14 MB` para `332,19 kB` via `React.lazy` (**ADR-09**, **ADR-10**), detecção empírica da Janela de Foco por retenção + latência (**ADR-11**) e microcopy afetivo sem gamificação punitiva (**ADR-11**, **ADR-12**).
