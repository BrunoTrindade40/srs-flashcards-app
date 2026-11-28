# SRS Flashcards App — Motor Estocástico FSRS-6

> **Trabalho de Conclusão de Curso (TCC I)** — Universidade Vila Velha (UVV), Curso de Sistemas de Informação  
> **Título:** *Desenvolvimento de uma aplicação web baseada em flashcards, recuperação ativa e repetição espaçada utilizando o motor estocástico FSRS*  
> **Autor:** Bruno Santos Trindade  
> **Orientador:** Prof. Renato Sousa Botacim

Aplicação web full-stack para estudo baseado em **Active Recall** (recuperação ativa) e **Spaced Repetition** (repetição espaçada), utilizando o algoritmo estocástico **FSRS-6** (*Free Spaced Repetition Scheduler*, baseado no modelo de memória DSR com parâmetros otimizados por gradiente descendente via `ts-fsrs`).

---

## Escopo e Governança (Fase 1 Ativa vs. Stand By)

- **Fase 1 (TCC I — MVP Entregue):**
  - Autenticação e recuperação de senha via Supabase Auth + validação JWT no NestJS (`RF01`, `RF16`).
  - CRUD, organização e arquivamento/desarquivamento de baralhos (`RF02`).
  - Criação e edição de flashcards em Markdown + LaTeX/KaTeX com preview AST (`RF03`, `RF10`, `UI05`) e reset condicional de métricas (`RN02`).
  - Sessão de estudo imersiva em tema escuro (`RF04`, `UI02`, `UI03`), atalhos integrais por teclado (`Espaço`/`Enter`, `1`–`4`, `Esc` — `UI04`), telemetria defensiva com grampo de `60000 ms` (`RF05`), fila priorizada com limites diários (`RN01`), *Learn Ahead* e `learningSteps` (`RN03`), horário de virada configurável (`RN06`), *Leech Protection* via `CardState.SUSPENDED` (`RN07`) e marcação de fadiga `isFatiguedReview` (`RN08`).
  - Conformidade LGPD via **Anonimização Irreversível** em transação atômica de 5 etapas + purga do cache em RAM (`RF15`, `RNF08`).
- **Fases 2 e 3 (Stand By — fora do MVP atual):**
  - Notificações / Cron (`RN04`), Dashboard analítico (`RF06`), UI do Modo Chaos (`RF09`), Upload multimídia (`RF11`), Importação CSV (`RF12`), PWA Offline (`RNF07`), Mensageria (`RF07`), Marketplace (`RF08`), Geração com IA (`RF13` — código mantido comentado em Stand By), Portabilidade DRM (`RF14`) e Biometria (`RF17`).

---

## Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, TailwindCSS v4 (Flexbox estrito — CSS Grid proibido), Apollo Client v4.2.7, GraphQL Codegen, React Router v7, `react-markdown`, `rehype-katex` |
| **Backend** | NestJS 11, TypeScript, Apollo Server 5 (GraphQL Code-First), Prisma ORM 7 (`@prisma/adapter-pg`), `ts-fsrs` (`^5.4.1`), `@nestjs/throttler` |
| **Banco & Auth** | PostgreSQL 17 (Supabase), Supabase Auth (JWT + Admin Hard Delete LGPD) |
| **Qualidade & Testes** | Jest + Supertest (Unitários + E2E GraphQL), Vitest + Testing Library (Frontend), ESLint 9/10 |

---

## Estrutura do Monorepo

```text
srs-flashcards-app/
├── api-srs-backend/         # API GraphQL NestJS, Prisma ORM 7 e motor FSRS-6
├── web-srs-frontend/        # SPA React 19, Apollo Client v4 e TailwindCSS v4
├── Documentos/              # Especificação SSOT (Documentos 01–06 + INDICE_ESCOPO_TCC.md)
├── SOP_EdTech_Guidelines.md # Diretrizes pedagógicas e arquiteturais EdTech
├── revisorCodigoSeniorRefeito.md # Base canônica de qualidade de código e review
└── AGENTS.md                # Governança de escopo, idioma e fluxo do repositório
```

---

## Configuração Local e Execução (Windows PowerShell)

### 1. Variáveis de Ambiente

Crie os arquivos locais a partir dos templates versionados (sem expor chaves reais no Git):

```powershell
Copy-Item api-srs-backend/.env.example api-srs-backend/.env
Copy-Item web-srs-frontend/.env.example web-srs-frontend/.env.local
```

- **Backend (`api-srs-backend/.env`):** configure `DATABASE_URL`, `DIRECT_URL`, `PORT` (padrão `3000`), `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SECRET_KEY` (necessária apenas no backend para o Hard Delete LGPD em `RF15`).
- **Frontend (`web-srs-frontend/.env.local`):** configure `VITE_API_URL="http://localhost:3000/graphql"`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

### 2. Instalação e Banco de Dados

```powershell
Set-Location api-srs-backend
npm install
npx prisma migrate deploy
npx prisma generate

Set-Location ../web-srs-frontend
npm install
npm run generate
```

### 3. Execução em Desenvolvimento

Em dois terminais separados:

```powershell
# Terminal 1 — Backend (http://localhost:3000/graphql)
Set-Location api-srs-backend
npm run start:dev
```

```powershell
# Terminal 2 — Frontend (http://localhost:5173)
Set-Location web-srs-frontend
npm run dev
```

---

## Comandos de Validação e Build

### Backend (`api-srs-backend/`)

```powershell
npm test -- --watchAll=false
npm run test:e2e
npx eslint "src/**/*.ts" "test/**/*.ts"
npx tsc --noEmit
npm run build
```

### Frontend (`web-srs-frontend/`)

```powershell
npm run lint
npx vitest run
npm run build
```

---

## Documentação de Referência (SSOT)

- [Índice Consolidado de Escopo e Status do TCC](Documentos/INDICE_ESCOPO_TCC.md)
- [Documento 01 — Fundamentação Científica e Cognitiva](Documentos/Documento%2001_Fundamenta%C3%A7%C3%A3o%20Cient%C3%ADfica%20e%20Cognitiva.md)
- [Documento 02 — Especificação do MVP (Fase 1 / TCC 1)](Documentos/Documento%2002_Especifica%C3%A7%C3%A3o%20do%20MVP%20(Fase%201%20_%20TCC%201).md)
- [Documento 03 — Escopo de Evolução Acadêmica e Produto (Fases 2 e 3)](Documentos/Documento%2003_Escopo%20de%20Evolu%C3%A7%C3%A3o%20Acad%C3%AAmica%20e%20Produto%20(Fases%202%20e%203).md)
- [Documento 04 — Arquitetura de Software e Estrutura de Repositório](Documentos/Documento%2004_Arquitetura%20de%20Software%20e%20Estrutura%20de%20Reposit%C3%B3rio.md)
- [Documento 05 — Modelagem de Dados e Integrações (Prisma & PostgreSQL)](Documentos/Documento%2005_Modelagem%20de%20Dados%20e%20Integra%C3%A7%C3%B5es%20(Prisma%20%26%20PostgreSQL).md)
- [Documento 06 — Gems, Prompts e Material de Referência](Documentos/Documento%2006_Gems,%20Prompts%20e%20Material%20de%20Refer%C3%AAncia.md)
- [SOP EdTech Guidelines](SOP_EdTech_Guidelines.md)
- [Base Canônica do Revisor Sênior](revisorCodigoSeniorRefeito.md)
