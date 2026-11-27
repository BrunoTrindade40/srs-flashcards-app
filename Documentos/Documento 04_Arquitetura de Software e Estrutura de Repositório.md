---
# Documento: Arquitetura de Software e Estrutura de Repositório
Área: Engenharia de Software e Padrões de Código
Data de geração: 2026-09-16
Última revisão: 2026-11-27
Status: Consolidado (Fase 1 / TCC 1)
Fontes utilizadas: package.json, Registros de Commit, Revisor de Código Sênior
---

## 1. Stack Tecnológica e Ferramental

- **Backend:** TypeScript estrito alocado sobre a plataforma Node.js implementado arquiteturalmente pelo framework NestJS. O uso do Prisma como ORM atua restritamente em Postgres configurando banco transacional não exposto, vetadas configurações management obsoletas.
- **Frontend:** Estilização de apresentação com flexibilização de layout estruturado no padrão Flexbox, declarando interdição total ao modelo CSS Grid. Bibliotecas UI integradas sobre a raiz React/Vite.
- **BaaS Auxiliar:** Supabase garantindo segurança escalável de acessos unicamente via Auth Server e gestão BLOB via Storage (provisionado na Fase 2).

## 2. Estrutura de Diretórios e Domínios

Isolamento absoluto delimitando domínios limpos em frontend e backend.

### Topologia Frontend (`web-srs-frontend/src/`)

Estrutura fragmentada para desacoplamento cognitivo, baseada no repositório padrão:

- `pages/`: Arquitetura superior de visões de negócio agregadas na malha roteada principal.
- `components/`: Bibliotecas de reuso UI restritas, atômicas e isoladas funcionalmente.
- `hooks/`: Contratos customizados portando as abstrações do React.
- `context/`: Fornecedores globais para transações essenciais assíncronas em níveis não propáveis (ex: Toast, Auth).
- `domain/`: Estruturas analíticas limpas (Lógicas puras blindadas do React).
- `lib/`: Envolvimentos utilitários e clientes pré-configurados de instâncias third-party.
- `gql/`: Espelhamento auto-transpilado de conexões de contrato com GraphQL local.
- `routes/`: Disposição paramétrica das rotinas do React Router.

### Topologia Backend (`api-srs-backend/src/`)

Implementa o paradigma encapsulador do NestJS fragmentado em subdomínios (tríade Module/Service/Resolver):

- `auth/`: Configura as chancelas inter-rotas de Guards JWT para interceptar metadados sem acionar lógicas impuras.
- `common/`: Estruturas de manipulações agnósticas (Filtros globais, Constantes, DTOs compartilhados).
- `deck/`: Tratamento semântico voltado à organização macro e dependências de entidades-filhas.
- `flashcard/`: Gestão conteudista crua da aplicação atômica de frente-verso.
- `study/`: Bloco central das rotinas de repetição (ex: Leech Protection via Enum nominal `CardState.SUSPENDED` interceptado antes da faixa `0..3` do `ts-fsrs`, com `due = 2099-12-31`).
- `user/`: Limitações sistêmicas do proprietário atuando massivamente como gerenciador base perante manipulações regidas pela LGPD.

## 3. Diretrizes de Codificação e Isolamento Arquitetural

- **Segregação de Tipagem Restrita (.types.ts / .tsx):** É estabelecida no repositório a padronização estrita de separação modular dos dados. Definições estruturais puras não poderão acoplar-se nos módulos JSX. Tipagens atômicas residirão enclausuradas em extensões `.types.ts`. Extensões descritas em `.tsx` atuam imutavelmente restritas em componentes focais, preservando sem degradações a infraestrutura otimizada do módulo de Fast Refresh provida pelo framework Vite.
- **Acessibilidade Universal (a11y) e Linter Estrito:** Imposta a configuração assistiva sistêmica utilizando `aria-live="polite"` orquestrada unicamente na instância controladora do `ToastProvider` lidando com o fluxo reativo sem perturbar Leitores de Tela. O bloqueio em fluxo estrito é imposto a todos os modais por meio do hook `useFocusTrap` (confinamento de `Tab`/`Shift+Tab`, captura de `Escape`, restauração de foco anterior e atributos `role="dialog"` / `aria-modal="true"`). No CI local, o `eslint.config.js` do frontend (com `eslint-plugin-react-refresh`) aplica bloqueio automático contra CSS Grid (`UI01`) e uso de `any`.
- **Serialização Estocástica e Performance Transacional:** Para contornar a imprevisibilidade de atualizações no modelo estocástico FSRS (otimização por gradiente descendente), os metadados contendo os pesos vetoriais (`fsrsWeights`) operam gravados em instâncias estáticas formato JSONB direto no PostgreSQL.
- **Coordenação Lógica Integrada (`@nestjs/schedule`):** O pacote utilitário de rotinas programadas permanece instalado no `package.json` do backend como **dependência de fundação (sem Cron Job ativo na Fase 1)**, preparado para sustentar varreduras automáticas na **Fase 2 (`RN04`)** visando mitigar falhas temporais de retenção (Base de Fogg) e para reaproveitamento horizontal em mensageria na **Fase 3 (`RF07`)**.
- **Zero-Overfetching (Regra Condicional):** A derivação de agregadores obedece ao princípio de cache-first. O operador estático `.length` do frontend deve ser utilizado exclusivamente via `TypePolicy` para interceptar a variável `_count` quando a coleção física já estiver materializada em memória (evitando Stale Cache). Para coleções não renderizadas no primeiro fluxo, o cliente é obrigado a solicitar ativamente o nó agregado do banco via `_count` { colecao }, impedindo a transferência completa do array pela rede (Base Canônica §21).

## 4. Destinação de Dependências (`package.json`)

O módulo de escalonamento (`@nestjs/schedule`) está declarado no repositório backend como dependência de fundação arquitetural. Por decisão oficial de governança de escopo, **nenhum Cron Job está ativo na Fase 1 (MVP)**: a regra `RN04` (notificações proativas segundo o Modelo de Fogg) e a mensageria comercial (`RF07`) serão ativadas sobre essa base nas Fases 2 e 3, respectivamente. Da mesma forma, o pacote `@google/genai` e o diretório `src/ai/` permanecem desacoplados/comentados em *Stand By* até a Fase 3 (`RF13`).
