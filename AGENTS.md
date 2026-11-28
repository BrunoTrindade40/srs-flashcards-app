# Estratégia de Idioma (pt-BR)

- **Idioma padrão obrigatório:** Português Brasileiro (`pt-BR`).
- **Chat e explicações:** Comunique-se exclusivamente em Português Brasileiro (`pt-BR`) em todas as interações, perguntas e respostas.
- **Artefatos e documentação:** Todo o conteúdo de arquivos de planejamento e documentação gerados pelo agente (como `task.md`, `implementation_plan.md` e `walkthrough.md`) deve ser escrito em Português Brasileiro (`pt-BR`).
- **Metadados de tarefas:** Campos visíveis como `TaskName` e `TaskSummary` devem ser redigidos em Português Brasileiro (`pt-BR`).
- **Código-fonte:** Mantenha o padrão técnico em inglês para identificadores de código (variáveis, funções, classes, tipos e rotas), utilizando Português Brasileiro apenas em comentários explicativos e textos exibidos ao usuário final, salvo instrução contrária.

---

# Governança de Escopo e Documentação do TCC (`srs-flashcards-app`)

Antes de propor, planejar ou implementar qualquer alteração neste repositório, respeite rigorosamente o escopo e a hierarquia documental abaixo:

## 1. Fronteira de Escopo (Fase 1 Ativa vs. Stand By)
- **Escopo ativo atual:** exclusivamente **Fase 1 (MVP / TCC I)** — `RF01`–`RF05`, `RF10`, `RF15`, `RF16`; `RNF01`–`RNF06`, `RNF08`; `RN01`–`RN03`, `RN05`–`RN08`; `UI01`–`UI05`.
- **Fora do escopo (Stand By):** funcionalidades das **Fases 2 (TCC II)** e **3 (Negócio)** — incluindo Notificações / Cron Job `@nestjs/schedule` (`RN04`, movida para Fase 2), Geração de Flashcards com IA (`RF13`/`UC16`, mantida comentada em Stand By), Marketplace (`RF08`/`RNF09`), Dashboard de Estatísticas (`RF06`), UI do Modo Chaos (`RF09`), Upload Multimídia (`RF11`), Importação CSV (`RF12`), PWA Offline (`RNF07`), Mensageria (`RF07`), Portabilidade DRM (`RF14`) e Biometria (`RF17`). **Não implemente nem reative itens das Fases 2 e 3 sem comando explícito do usuário.**

## 2. Fontes da Verdade no Repositório (SSOT)
- **Mapa consolidado e divergências:** `Documentos/INDICE_ESCOPO_TCC.md`
- **Diretrizes pedagógicas e EdTech:** `SOP_EdTech_Guidelines.md`
- **Padrões rigorosos de engenharia e code review:** `revisorCodigoSeniorRefeito.md` *(nunca usar `revisorCodigoSenior.legado.md`)*
- **Especificações por área:**
  - `Documentos/Documento 01_Fundamentação Científica e Cognitiva.md`
  - `Documentos/Documento 02_Especificação do MVP (Fase 1 _ TCC 1).md`
  - `Documentos/Documento 03_Escopo de Evolução Acadêmica e Produto (Fases 2 e 3).md`
  - `Documentos/Documento 04_Arquitetura de Software e Estrutura de Repositório.md`
  - `Documentos/Documento 05_Modelagem de Dados e Integrações (Prisma & PostgreSQL).md`
  - `Documentos/Documento 06_Gems, Prompts e Material de Referência.md`

## 3. Diretrizes Arquiteturais Inegociáveis
- **UI01 (Layout):** uso exclusivo de **Flexbox** no frontend; **CSS Grid é expressamente proibido**.
- **Tipagem e Modularidade:** zero `any`; separação estrita `.types.ts` (tipos) e `.tsx` (apenas componentes React); tipagem GraphQL sincronizada via `npm run generate` (Codegen).
- **SSOT / Dumb Terminal:** toda matemática FSRS (`ts-fsrs` com `enable_short_term: true` e persistência obrigatória de `CardFSRSData.learningSteps`, zerado em `RN02`/`RN07`), limites diários, fila diária (`RN01` incluindo `CardState.REVIEW` e excluindo `CardState.SUSPENDED`), cálculo em lote de `dueCardsCount` sem N+1, rollover personalizável por usuário (`RN06`: `dailyRolloverTime` em `HH:mm`, fallback `04:00`), grampo de latência (`60000 ms`) e *Leech Protection* (`CardState.SUSPENDED`, `due = 2099-12-31`) residem exclusivamente no backend NestJS/Prisma. No frontend, o filtro defensivo secundário usa o fim do dia lógico (`getLocalStudyDayEndMs`, jamais `due <= Date.now()`), sem bypass local de primeira resposta (`RN14` removida; apenas *Learn Ahead* com re-enfileiramento de `LEARNING`/`RELEARNING` em máx. 3x) e prevendo `LEARNING` na `optimisticResponse` para `NEW + Rating 3 (Bom)` com sync de `state` no cache.
- **Privacidade (LGPD / RNF08):** apenas **Anonimização Irreversível** via transação atômica `prisma.$transaction` (timeout `15000 ms`) em 5 etapas: (1) criar usuário fantasma com UUID randômico sem PII (`name: null`, `isAnonymized: true`); (2) sanitizar textos/mídias de decks/flashcards privados e transferir posse dos `Deck`s arquivados (`isArchived: true`, `isPublic: false`) para neutralizar `onDelete: Cascade`; (3) transferir `CardFSRSData` e `ReviewLog` para o UUID fantasma; (4) executar Hard Delete do `User` original; e (5) executar `deleteUser(authId, false)` no Supabase Auth via `SUPABASE_SECRET_KEY` (com fallback `SUPABASE_SERVICE_ROLE_KEY`). No frontend, `AuthProvider.logout(options?: { localOnly?: boolean })` usa `{ localOnly: true }` (`signOut({ scope: "local" })`) na `DangerZone.tsx` pós-`anonymizeMe()` para evitar `403 user_not_found`, mantém `signOut()` global com fallback `scope: "local"` no logout voluntário e garante `await client.clearStore()` incondicionalmente em bloco `finally`. Soft Delete é proibido.

## 4. Acervo Acadêmico Externo (Consulta sob Demanda — Fora do Git)
Quando a tarefa envolver redação da monografia, citações científicas, diagramas ou alinhamento com o orientador (Prof. Renato Sousa Botacim), consulte o acervo organizado em `D:\Documentos - TCC\`:
- `01_Gestao/` — Cronograma UVV e formulários de acompanhamento (Anexo B / orientador).
- `02_Referencias/` — Artigos científicos originais (PDFs).
- `03_Modelos_Teses/` — Modelos de teses de TCC I e II da UVV.
- `04_Escrita/` — `Tese.docx`, `Referencial teorico.docx`, `Definições.docx`, `Integrações.docx`, `Fontes TCC - FlashCards.docx`.
- `05_Documentacao_Sistema/` — `Levantamento de Requisitos.docx`, MER, diagramas `.drawio` e `Exports_PDF/`.
- `06_Apresentacao/` — Roteiro de apresentação e vídeo de apoio.
- `07_Notas_e_Apoio/` — Notas, observações de IAs, resumos e traduções.

## 5. Protocolo de Mentoria Didática e Fluxo de Trabalho
- **Consulta prévia obrigatória:** o proprietário do projeto atua em postura de aprendizado contínuo como Desenvolvedor Web Júnior; explique didaticamente o problema, os trade-offs e as opções técnicas **antes** de propor ou aplicar edições em código e aguarde confirmação explícita.
- **Código autoexplicativo:** inclua comentários didáticos em `pt-BR` nos trechos novos ou alterados explicando o *porquê* de cada regra de negócio ou proteção arquitetural.
- **Entrega e versionamento:** ao concluir e validar cada item, gere uma sugestão de Commit atômico seguindo o padrão **Conventional Commits** (em `pt-BR`) com comando `git add` explícito dos arquivos tocados (sem incluir arquivos locais temporários como `commit.txt`) e aguarde confirmação antes de avançar para o item seguinte.

## 6. Gotchas Operacionais do Ambiente e Ferramental
- **Windows PowerShell 5.1:** não encadear comandos com `&&`; usar quebra de linha ou `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }`.
- **Monorepo TypeScript (`5.9.3` Backend vs `6.0.3` Frontend no VS Code via `js/ts.tsdk.path`):** manter `"types": ["node", "jest"]` em `api-srs-backend/tsconfig.json` e `"types": ["node"]` em `api-srs-backend/tsconfig.build.json` para reconhecer `@types/jest` no editor sem vazar globais de teste para o build de produção.
- **Dependências Backend & Prisma 7:** nunca executar `npm audit fix --force` (provocaria downgrade destrutivo do Prisma 7 para Prisma 6 e quebraria o NestJS 11). Mitigue vulnerabilidades de produção via `overrides` cirúrgicos, mantenha `prisma`, `@prisma/client` e `@prisma/adapter-pg` sincronizados na mesma versão `7.x` e execute `npx prisma generate` (com `start:dev` parado) após atualizar o `@prisma/client`.
- **Migrations Prisma 7 no Supabase & Sincronia GraphQL:** em ambiente sem *shadow database* (Supabase Free Tier), aplique migrations versionadas com `npx prisma migrate deploy` via `DIRECT_URL` e verifique `_prisma_migrations` contra entradas órfãs travadas (`finished_at IS NULL`, erro `P3018`). O `codegen.ts` lê o arquivo físico `api-srs-backend/src/schema.gql` gerado pelo NestJS; mantenha o schema sincronizado antes de rodar `npm run generate` e reinicie `npm run start:dev` após mudanças de schema/Prisma.
- **Validação & Testes:** no backend (`@typescript-eslint/recommendedTypeChecked`), use `(mock.mock.calls as unknown[][])`, `jest.mocked(...)` e invoque `service.onModuleInit()` manualmente nos `.spec.ts`. No frontend, execute `npm run lint` (ativo com `eslint-plugin-react-refresh` e regra automática contra CSS Grid `UI01` e `any`), `npx vitest run`, `npm run build` (`graphql-codegen` + `tsc -b` + `vite build`) e auditoria estática de proibições (`any`, CSS Grid, `@apply`, `export default`, `clearStore` fora de `AuthProvider.tsx`), usando `@apollo/client/testing/react` (`request.variables: (vars) => boolean` sem `variableMatcher`, `mockLinkDefaultOptions={{ delay: 0 }}` contra `realisticDelay()`), `<AuthContext value={...}>` (React 19) e `await act(async () => { render(...); })` em componentes com `useSuspenseQuery` dentro de `<Suspense>`.
