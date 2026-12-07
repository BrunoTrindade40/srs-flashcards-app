---
# Índice Consolidado de Escopo e Integração do TCC (SSOT)
Projeto: srs-flashcards-app
Instituição: Universidade Vila Velha (UVV) — Sistemas de Informação
Autor: Bruno Santos Trindade
Orientador: Prof. Renato Sousa Botacim
Título (TCC I): Desenvolvimento de uma aplicação web baseada em flashcards, recuperação ativa e repetição espaçada utilizando o motor estocástico FSRS
Última consolidação: 2026-12-07
---

Este documento conecta a documentação técnica versionada no repositório (`d:\code\srs-flashcards-app\`) ao acervo acadêmico mestre (`D:\Documentos - TCC\`), estabelecendo a fronteira oficial entre **Fase 1 (TCC I — Ativa)** e **Fases 2 e 3 (Stand By)**.

---

## 1. Hierarquia de Fontes da Verdade (SSOT)

### A. Dentro do repositório Git (`d:\code\srs-flashcards-app\`) — *Sempre prioritário para código*
1. `AGENTS.md` — Regras ativas do workspace (idioma `pt-BR` e governança de escopo).
2. `SOP_EdTech_Guidelines.md` — Diretrizes pedagógicas, UX cognitiva, segurança e anti-patterns.
3. `revisorCodigoSeniorRefeito.md` — Base canônica de qualidade de código (NestJS, Prisma, React 19, Apollo v4, Flexbox estrito, zero `any`). *(Obs.: `revisorCodigoSenior.legado.md` está superseded — não utilizar).*
4. `Documentos/Documento 01_Fundamentação Científica e Cognitiva.md` — Base teórica e motor FSRS-6 (`ts-fsrs`).
5. `Documentos/Documento 02_Especificação do MVP (Fase 1 _ TCC 1).md` — Escopo funcional, não funcional, regras de negócio e UI do MVP.
6. `Documentos/Documento 03_Escopo de Evolução Acadêmica e Produto (Fases 2 e 3).md` — Escopo futuro (**fora da Fase 1**).
7. `Documentos/Documento 04_Arquitetura de Software e Estrutura de Repositório.md` — Topologia de pastas e padrões arquiteturais.
8. `Documentos/Documento 05_Modelagem de Dados e Integrações (Prisma & PostgreSQL).md` — Modelagem relacional, FSRS, LGPD e índices.
9. `Documentos/Documento 06_Gems, Prompts e Material de Referência.md` — Personas/Gems, biblioteca de prompts e referências ABNT.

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

### Fase 1 / TCC 1 — **ESCOPO ATIVO (MVP)**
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

### Fase 2 / TCC 2 — **STAND BY (Não implementar na Fase 1 salvo pedido explícito)**
- **RF06** (Dashboard de Estatísticas/gráficos), **RF09** (Interface do Modo Chaos), **RF11** (Upload e Renderização Multimídia), **RF12** (Importação CSV), **RNF07** (PWA Offline / IndexedDB), **RN04** (Envio de Notificações / Cron Job `@nestjs/schedule` — movida da Fase 1 para Fase 2 em 23/11/2026), **RN09** (Modulação de cartões novos por fadiga), **RN10** (Dias de consolidação), **RN11** (Multiplicador de consistência), **RN12** (Janela de Foco), **UI06** (Microcopy afetivo dinâmico).

### Fase 3 / Negócio — **STAND BY (Não implementar na Fase 1 salvo pedido explícito)**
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

## 4. Base de Preparação e Decisões Registradas para o TCC II (07/12/2026)

> *(Nota de governança: a implementação funcional da Fase 2 / TCC II permanece em **Stand By** até abertura formal pelo usuário.)*

1. **Engenharia, DX, Seed e E2E Automatizado:** concluídos orquestrador na raiz (`npm run check`, `npm run dev`, `npm run test:front:cov`), alinhamento estrito de lint/formatação (`no-explicit-any: error` também no backend, `eslint-config-prettier`, Prettier dual-quote), Husky + `lint-staged`, CI no GitHub Actions em `@v5` (Node 24, 0 warnings), gerador determinístico de massa de dados FSRS-6 (`api-srs-backend/prisma/seed.ts`, 75 dias) e suíte E2E Playwright no Chromium (`5/5` testes + job paralelo `e2e` no CI).
2. **Estratégia de Validação no TCC II (sem estudo piloto online):** decidido não conduzir estudo piloto online com voluntários reais em produção; a validação utilizará a massa determinística do `prisma/seed.ts` e as suítes automatizadas (Jest, Vitest e Playwright), devendo a redação da Seção 5.2 de `Tese.docx` ser ajustada quando iniciar a escrita do TCC II.
3. **Notificações (`RN04`) e Stack TypeScript:** definido **Web Push (VAPID)** sobre o Service Worker do PWA (`RNF07`) como canal oficial para `RN04` (dispensando e-mail/SMTP) e mantido temporariamente o pareamento TypeScript `5.9.3` (backend) / `6.0.3` (frontend).
