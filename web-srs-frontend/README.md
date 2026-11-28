# Web SRS Frontend (`web-srs-frontend`)

Interface web construída com **React 19, TypeScript, Vite, TailwindCSS v4 e Apollo Client v4.2.7**, operando sob o padrão **Terminal Burro (`SSOT`)** onde toda a matemática FSRS-6 e os limites de fila residem no backend.

## Diretrizes Arquiteturais Estritas

- **Layout (`UI01`):** uso exclusivo de **Flexbox**; CSS Grid e `@apply` são proibidos e bloqueados automaticamente via `eslint.config.js`.
- **Tipagem e Fast Refresh:** zero `any`; separação estrita entre arquivos `.types.ts` e componentes `.tsx` (somente exportações nomeadas).
- **Latência Zero vs. Bloqueio Físico (`UI04`):** rotinas de revisão e edições otimistas usam `optimisticResponse` no Apollo Client; rotas de autenticação e exclusão LGPD aplicam bloqueio físico contra duplo envio.
- **Acessibilidade e Curadoria (`UI05`):** modais protegidos por `useFocusTrap` (`role="dialog"`, `aria-modal="true"`), atalhos integrais na sessão de estudo (`Espaço`/`Enter`, `1`–`4`, `Esc`) e `<MarkdownRenderer />` com KaTeX encapsulado em `ErrorBoundary`.

## Configuração (`.env.local`)

Crie o arquivo `.env.local` a partir de [`.env.example`](.env.example):

- `VITE_API_URL`: URL do endpoint GraphQL do backend (ex.: `http://localhost:3000/graphql`).
- `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`: credenciais públicas do Supabase Auth.

## Comandos Principais

```powershell
# Instalar dependências e gerar tipos GraphQL (lê ../api-srs-backend/src/schema.gql)
npm install
npm run generate

# Desenvolvimento (http://localhost:5173)
npm run dev

# Validação e Build de produção
npm run lint
npx vitest run
npm run build
```
