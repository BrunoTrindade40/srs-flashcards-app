import path from 'node:path';

// Envolve cada caminho entre aspas para tolerar espaços no Windows/Linux.
const quote = (filePath) => JSON.stringify(filePath);

// Converte caminhos absolutos recebidos pelo lint-staged em caminhos relativos
// ao subprojeto alvo. Usamos `npm --prefix <dir> run <script> -- <arquivos>`
// (e não `exec`) porque `run` troca o `cwd` para `<dir>`, garantindo que o
// `.prettierrc`, `.prettierignore`, `eslint.config.*` e `tsconfig.json` corretos
// sejam aplicados no Windows e no Linux.
const toSubprojectRelative = (subprojectDir, files) =>
  files.map((file) =>
    path
      .relative(path.resolve(subprojectDir), file)
      .split(path.sep)
      .join('/'),
  );

export default {
  // Backend NestJS: formata com Prettier (singleQuote: true) e valida ESLint estrito
  'api-srs-backend/{src,test}/**/*.ts': (files) => {
    const relFiles = toSubprojectRelative('api-srs-backend', files);
    const args = relFiles.map(quote).join(' ');
    return [
      `npm --prefix api-srs-backend run format:files -- ${args}`,
      `npm --prefix api-srs-backend run lint:files -- ${args}`,
    ];
  },
  // Scripts de Seed do Prisma: seguem as mesmas regras de estilo/lint do backend
  'api-srs-backend/prisma/seed*.ts': (files) => {
    const relFiles = toSubprojectRelative('api-srs-backend', files);
    const args = relFiles.map(quote).join(' ');
    return [
      `npm --prefix api-srs-backend run format:files -- ${args}`,
      `npm --prefix api-srs-backend run lint:files -- ${args}`,
    ];
  },
  // Frontend React/Vite + E2E Playwright: ignora artefatos auto-gerados de GraphQL Codegen (`src/gql/`),
  // formata com Prettier (singleQuote: false) e valida ESLint (incluindo bloqueio UI01/any)
  'web-srs-frontend/{src,tests,e2e}/**/*.{ts,tsx}': (files) => {
    const filtered = files.filter(
      (file) => !file.replaceAll('\\', '/').includes('/src/gql/'),
    );
    if (filtered.length === 0) return [];
    const relFiles = toSubprojectRelative('web-srs-frontend', filtered);
    const args = relFiles.map(quote).join(' ');
    return [
      `npm --prefix web-srs-frontend run format:files -- ${args}`,
      `npm --prefix web-srs-frontend run lint:files -- ${args}`,
    ];
  },
  'web-srs-frontend/playwright.config.ts': (files) => {
    const relFiles = toSubprojectRelative('web-srs-frontend', files);
    const args = relFiles.map(quote).join(' ');
    return [
      `npm --prefix web-srs-frontend run format:files -- ${args}`,
      `npm --prefix web-srs-frontend run lint:files -- ${args}`,
    ];
  },
};
