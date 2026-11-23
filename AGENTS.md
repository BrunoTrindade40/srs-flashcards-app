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
- **SSOT / Dumb Terminal:** toda matemática FSRS (`ts-fsrs`), limites diários, rollover (`04:00 AM`), grampo de latência (`60000 ms`) e Leech Protection (`SUSPENDED`) residem exclusivamente no backend NestJS/Prisma.
- **Privacidade (LGPD / RNF08):** apenas **Anonimização Irreversível** (Hard Delete de PII + UUID anônimo + `client.clearStore()` no logout). Soft Delete é proibido.

## 4. Acervo Acadêmico Externo (Consulta sob Demanda — Fora do Git)
Quando a tarefa envolver redação da monografia, citações científicas, diagramas ou alinhamento com o orientador (Prof. Renato Sousa Botacim), consulte o acervo organizado em `D:\Documentos - TCC\`:
- `01_Gestao/` — Cronograma UVV e formulários de acompanhamento (Anexo B / orientador).
- `02_Referencias/` — Artigos científicos originais (PDFs).
- `03_Modelos_Teses/` — Modelos de teses de TCC I e II da UVV.
- `04_Escrita/` — `Tese.docx`, `Referencial teorico.docx`, `Definições.docx`, `Integrações.docx`, `Fontes TCC - FlashCards.docx`.
- `05_Documentacao_Sistema/` — `Levantamento de Requisitos.docx`, MER, diagramas `.drawio` e `Exports_PDF/`.
- `06_Apresentacao/` — Roteiro de apresentação e vídeo de apoio.
- `07_Notas_e_Apoio/` — Notas, observações de IAs, resumos e traduções.
