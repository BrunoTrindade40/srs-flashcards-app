# API SRS Backend (`api-srs-backend`)

Servidor **NestJS 11 + GraphQL Code-First (Apollo Server 5) + Prisma ORM 7** responsável por toda a lógica de negócios, persistência no PostgreSQL/Supabase, isolamento de tenant e cálculos do motor estocástico **FSRS-6** (`ts-fsrs`).

## Arquitetura Modular (`src/`)

- `auth/`: Guard JWT (`GqlAuthGuard`) validando tokens via Supabase Auth e sincronizando o perfil local com idempotência contra race condition (`P2002`).
- `common/`: Constantes compartilhadas (`domain.constants.ts`), serviço de rollover lógico (`RolloverService`), filtro global de mascaramento Prisma (`PrismaExceptionFilter`) e rate limiting GraphQL (`GqlThrottlerGuard`).
- `deck/`: CRUD, ciclo de arquivamento (`toggleDeckArchive`), matrículas e cálculo em lote de `dueCardsCount` sem consultas N+1.
- `flashcard/`: Gestão de frente/verso, `FsrsDataLoader` para `due`/`state` e reset condicional (`RN02`) / reativação automática de cartões *Leech* (`RN07`).
- `study/`: Fila diária priorizada (`RN01`), submissão transacional com `learningSteps` (`RN03`), grampo de latência (`60000 ms`), *Leech Protection* (`CardState.SUSPENDED`) e flag de fadiga (`RN08`).
- `user/`: Configurações do estudante e **Anonimização Irreversível LGPD** (`RF15` / `RNF08`) em transação atômica de 5 etapas.
- `ai/`: Protótipo da Fase 3 (`RF13`) mantido desativado/comentado em *Stand By*.

## Configuração (`.env`)

Baseie-se em [`.env.example`](.env.example):

- `DATABASE_URL` e `DIRECT_URL`: strings de conexão PostgreSQL (use `DIRECT_URL` ao rodar migrations no Supabase).
- `PORT`: porta HTTP/GraphQL (padrão `3000`).
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SECRET_KEY` (ou fallback `SUPABASE_SERVICE_ROLE_KEY`, exclusiva do backend para `deleteUser` LGPD).

## Comandos Principais

```powershell
# Instalar dependências e aplicar migrations
npm install
npx prisma migrate deploy
npx prisma generate

# Desenvolvimento (gera src/schema.gql em http://localhost:3000/graphql)
npm run start:dev

# Validação e Build
npm test -- --watchAll=false
npm run test:e2e
npx eslint "src/**/*.ts" "test/**/*.ts"
npx tsc --noEmit
npm run build
```

> **Nota Prisma 7:** nunca execute `npm audit fix --force`, pois pode provocar downgrade destrutivo do Prisma 7 para a versão 6. Pare o `start:dev` antes de rodar `npx prisma generate`.
