---
# Documento: Especificação do MVP (Fase 1 / TCC 1)
Área: Engenharia de Requisitos e Regras de Negócio
Data de geração: 2026-09-16
Última revisão: 2026-11-27
Status: Consolidado (Fase 1 / TCC 1)
Fontes utilizadas: Levantamento de Requisitos, SOP EdTech Guidelines
---

## 1. Requisitos Funcionais do MVP (Núcleo Operacional)

- **Delegação de Identidade (RF01):** Supabase Auth gerencia contas, login e emissão de tokens JWT; NestJS autoriza rotas privadas.
- **Gestão de Decks (RF02):** Criação, edição, exclusão, organização e ciclo de arquivamento/desarquivamento de agrupamentos temáticos de estudo (Decks) exclusivo ao criador (`toggleDeckArchive`), mantendo baralhos arquivados bloqueados para sessões de estudo e ocultos de terceiros.
- **Criação de Flashcards (RF03):** Criação de cards com "Frente" e "Verso" atrelados a um Deck.
- **Motor de Sessão de Estudo (RF04):** Apresentação dos cards agendados para o dia atual, ocultando a resposta inicial.
- **Avaliação de Retenção e Telemetria Cognitiva (RF05):** Botões de autoavaliação qualitativa (Errei, Difícil, Bom, Fácil) e captura implícita da latência de resposta em milissegundos para armazenamento no `ReviewLog`.
- **Renderização de Texto Enriquecido e Fórmulas (RF10):** Formatação de texto em Markdown e equações em LaTeX/KaTeX armazenados nativamente como texto leve no banco.
- **Exclusão de Conta e Anonimização de Dados (RF15):** Provê um painel de configurações para garantir o "Direito ao Esquecimento" (Art. 18 LGPD). Acionar a deleção desencadeia um Hard Delete dos PIIs nas tabelas de Perfil e Auth. As métricas do `ReviewLog` não são deletadas, mas reatribuídas a um UUID randômico (RNF08).
- **Gestão de Credenciais e Privacidade (RF16):** Telas dedicadas no Frontend para solicitação de redefinição de senha (`PASSWORD_RECOVERY`), atualização de e-mail/senha e painel de privacidade contendo o botão de acionamento irreversível de exclusão de conta.

_(Nota de Arquitetura)_: A query e a validação lógica que misturam cards no "Modo Chaos" (RN05) operam desde a Fase 1. Contudo, a interface final do "Modo Chaos" (RF09) será desenvolvida na Fase 2.

## 2. Requisitos Não Funcionais do MVP

- **Arquitetura de Frontend (RNF01):** Construção da interface via React e TypeScript, empacotada através do Vite.
- **Arquitetura de Backend (RNF02):** Servidor operado em NestJS sobre Node.js garantindo modularidade e tipagem estrita via TypeScript.
- **Persistência de Dados e Integridade (RNF03):** Uso do PostgreSQL com Prisma ORM instanciado de forma limpa, sem propriedades de gerenciamento de estado obsoletas (isento de chaves 'management' inválidas).
- **Performance de Consulta (RNF04):** Aplicação de índices compostos (`@@index([userId, due])` em `CardFSRSData`, `@@index([userId, createdAt])` em `ReviewLog` e `@@index([deckId])` em `Flashcard`), cálculo em lote de `dueCardsCount` sem N+1, paginação incremental na UI (`20` cartões por lote com indicador `"Exibindo X de Y"`) e limite defensivo `take: 1000` no backend (Opção A consolidada para a Fase 1).
- **Proteção de Rotas via Guards (RNF05):** AuthGuards globais no NestJS (Passport-JWT) para intercepção e validação criptográfica do Supabase.
- **Storage de Arquivos (RNF06):** Arquitetura preparada para delegar armazenamento de mídia física aos Buckets do Supabase Storage *(fundação modelada no schema Prisma via `imageUrl`, `audioUrl` e `Media`; provisionamento operacional de buckets e upload ativados na Fase 2 junto a `RF11`)*.
- **Integridade Arquitetural na Anonimização (RNF08):** A exclusão física (Hard Delete) de PIIs e atribuição estatística para UUID randômico é obrigatória. O uso do padrão "Soft Delete" é terminantemente proibido.

## 3. Regras de Negócio do MVP

- **Limites Diários e Priorização de Fila (RN01):** Ordenação estrita da fila de agendamento (1º Atrasados, 2º Hoje incluindo `CardState.REVIEW`, 3º Novos) aplicando limites diários compartilhados como Fonte Única da Verdade entre backend e frontend (`dailyNewCardLimit: 0..500`, `maxDailyReviews: 10..2000`), permitindo zerar novos cartões (`0`) para drenar atrasos sem sobrecarga.
- **Prevenção de Envenenamento de Dados (RN02):** Modal obrigatório "Resetar Progresso de Estudo" exibido condicionalmente quando cartões com histórico cognitivo ativo (`LEARNING`, `REVIEW`, `RELEARNING`) sofrem alteração em Frente ou Verso. O reset retorna o cartão para `CardState.NEW`, zerando `Stability`, `Difficulty`, `lapses` e `learningSteps` (`0`).
- **Isolamento Atômico do Conhecimento (RN03):** O motor FSRS-6 opera com `enable_short_term: true` e persistência obrigatória de `CardFSRSData.learningSteps`, exigindo transição pelos passos intradiários de aprendizado e reaprendizado (com *Learn Ahead* re-enfileirando `LEARNING`/`RELEARNING` em até 3x na sessão, sem bypass local de 1ª exposição) antes da graduação para intervalos longos.
- _(Nota de Escopo)_: **Envio de Notificações (RN04)** foi realocado para a **Fase 2 (TCC 2)**; o pacote `@nestjs/schedule` permanece como dependência de fundação no backend.
- **Sincronização Temporal e Rollover de Sessão (RN06):** O novo dia de estudo é calculado respeitando o fuso horário do usuário e um horário de virada configurável (`dailyRolloverTime` em `HH:mm`, com fallback padrão às `04:00 AM` local) para consolidação natural da memória pelo sono.
- **Leech Protection e Suspensão de Cartões (RN07):** Cartões detentores de falhas consecutivas além do limite (`8` lapsos) sofrem suspensão automatizada usando o Enum nominal `CardState.SUSPENDED` no Prisma/GraphQL (interceptado no `study.service.ts` antes da faixa `0..3` do `ts-fsrs`) e data `due = 2099-12-31`, com reativação automática para `CardState.NEW` ao editar Frente ou Verso.
- **Flag de Fadiga Cognitiva (RN08):** O sistema assinala metadados estocásticos em logs contendo a flag `isFatiguedReview = true` nos eventos que extrapolem 100% da carga orgânica recomendada diária, ignorando estas execuções na otimização por gradiente descendente do modelo estocástico FSRS.

## 4. Requisitos de Interface e Experiência (UX/UI)

- **Estruturação de Layout Flexível e Previsibilidade (UI01):** Posicionamentos definidos arquiteturalmente via Flexbox. A adoção das lógicas em CSS Grid é expressamente proibida no projeto.
- **Componente de Ancoragem Estática Superior (UI02):** A barra superior (`Header` e `StudyHeader`) mantém padrão claro imutável (`bg-white`) contrastando com o corpo escuro (`slate-950`), dispensando rodapé global fixo para preservar a carga cognitiva mínima (`UI03`).
- **Fluxo de Orientação Mínima (UI03):** Interface de tela cheia sem fragmentações desnecessárias durante a revisão.
- **Navegação Integrada por Teclado (UI04):** Redução da necessidade de interações via mouse mapeando atalhos nativos (Espaço para abrir e 1, 2, 3, 4 para avaliação qualificada).
- **Tela de Curadoria Visual (UI05):** Renderização de bloco de visualização (preview responsivo) antes de inclusões definitivas.
