# ADR 0001 — Escolha da stack e decisões de base

- **Status:** aceito
- **Data:** 2026-11-28
- **Autor:** tech-lead
- **Issue:** #5

## Contexto

O TaskFlow é um MVP de lista de tarefas com contas de usuário (ver `docs/REQUISITOS.md`). A stack já foi definida nos requisitos (seção 2). Este ADR registra essa escolha e fecha as lacunas que os requisitos deixam em aberto e que afetam várias issues ao mesmo tempo. Sem essas decisões, cada agente decidiria do seu jeito e os PRs não se encaixariam.

## Decisão

### Stack (conforme requisitos)

TypeScript strict, pnpm workspaces (`apps/api`, `apps/web`, `packages/shared`, `e2e`), Node.js 22 LTS + Fastify, Prisma + PostgreSQL 16, Zod, React 19 + Vite + TanStack Query + React Router, Tailwind, Vitest (+ Supertest / Testing Library), Playwright, ESLint + Prettier, Docker + docker-compose, GitHub Actions.

- Versão do pnpm fixada em `packageManager` no `package.json` raiz (via corepack). Node fixado em `.nvmrc` e `engines`.
- `packages/shared` exporta os schemas Zod e os tipos inferidos (`z.infer`). É a **fonte única do contrato**: a API valida com eles e o front reutiliza nos formulários e nas respostas.

### Mesma origem para API e front (proxy `/api`)

- Em dev, o Vite faz proxy de `/api` para a API. No Docker, o `web` é servido por nginx, que faz proxy de `/api` para o contêiner `api`.
- Para o navegador, front e API ficam na mesma origem. Assim o cookie de refresh `SameSite=Strict` funciona sem ajuste e o CORS fica restrito à origem do front (`CORS_ORIGIN`), sem exceções.

### Autenticação

- Senha com **argon2id** (`@node-rs/argon2`, binário pré-compilado, sem node-gyp).
- **Access token:** JWT HS256 com 15 min de validade (`JWT_ACCESS_SECRET`). O front guarda **só em memória**, nunca em `localStorage`.
- **Refresh token:** valor aleatório opaco (32 bytes) em cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. No banco fica só o **hash SHA-256**, na tabela `RefreshToken` (`userId`, `tokenHash`, `familyId`, `expiresAt`, `revokedAt`). Validade de 7 dias.
- **Rotação:** cada `/auth/refresh` revoga o token usado e emite um novo da mesma família. Se um token já revogado for reapresentado, toda a família é revogada (detecção de reuso).
- Em dev local via HTTP, `Secure` é controlado por `COOKIE_SECURE` (padrão `true`; `false` só no `.env` local).
- **Bloqueio por tentativas:** tabela `LoginAttempt` (`email` normalizado, `createdAt`, `success`). Com 5 falhas em 15 min, a resposta é `429` com o código `ACCOUNT_LOCKED` até a janela expirar. A mesma resposta sai para e-mails existentes e inexistentes.
- **Rate limit:** `@fastify/rate-limit` com armazenamento em memória: 100/min global por IP e 10/min em `/auth/login` e `/auth/register`. Isso vale para uma única instância; com várias réplicas, trocar por Redis (fora do MVP).

### Modelo de dados

- Todos os IDs são `uuid`. Todas as tabelas de domínio têm `userId`, mesmo `Task`, para filtrar por dono sem join.
- `List`: `name`, `position` (int), `isDefault` (bool). A lista Inbox é criada **na mesma transação** do cadastro. Tentar excluir a lista padrão retorna `409` com o código `DEFAULT_LIST_UNDELETABLE`.
- `Task`: os enums `TaskStatus { pendente, em_andamento, concluida }` e `TaskPriority { baixa, media, alta }` usam os mesmos valores dos requisitos. `dueDate` é `@db.Date` (sem hora). `tags` é `String[]` com índice GIN. `completedAt` é preenchido e limpo **no serviço**, nunca pelo cliente.
- Índices: `Task(userId, listId, position)`, `Task(userId, status)`, `Task(userId, dueDate)`, `Task(userId, createdAt)`, GIN em `tags`, `List(userId, position)`.
- Exclusão de lista com `onDelete: Cascade` nas tarefas.

### Posição (reordenação)

- `position` é um inteiro com **espaçamento** (passo de 1024). Mover um item calcula o ponto médio entre os vizinhos. Se não houver espaço livre, a lista é renumerada dentro de uma transação. Na maioria dos casos, uma movimentação atualiza uma linha só.

### Listagem, filtros e datas

- Paginação por **cursor opaco** (base64url com a chave de ordenação + `id` como desempate). `limit` padrão 20, máximo 100. A resposta tem o formato `{ items, nextCursor }`.
- A busca usa `contains` com `mode: 'insensitive'` (ILIKE) em título e descrição, sempre junto com o filtro `userId`. Full-text e `pg_trgm` ficam para depois, se o teste de performance (#24) mostrar necessidade.
- **Fuso horário:** os filtros `hoje`, `atrasadas` e `proximos_7_dias` e o `/stats` aceitam o query param `tz` (IANA, ex.: `America/Sao_Paulo`), com padrão `UTC`. O front envia o fuso do navegador.

### Erros e respostas

- Formato único: `{ "error": { "code", "message", "details" } }`, gerado por um error handler central.
- Códigos base: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `NOT_FOUND` (404, que vale também para recurso de outro usuário), `CONFLICT` (409), `DEFAULT_LIST_UNDELETABLE` (409), `RATE_LIMITED` (429), `ACCOUNT_LOCKED` (429), `INTERNAL_ERROR` (500).
- Códigos novos são registrados em `packages/shared` e documentados em `docs/api.md` no mesmo PR.

### Operação

- A imagem da API roda `prisma migrate deploy` no start. O seed fica em `pnpm db:seed`, com o usuário demo `demo@taskflow.local`.
- Logs com pino, `requestId` gerado ou propagado pelo header `x-request-id`, e redação dos campos `password`, `authorization`, `cookie` e `token`.

## Alternativas consideradas

- **NestJS no lugar do Fastify puro:** traz mais estrutura (DI, módulos), mas também mais boilerplate e curva de aprendizado para um MVP pequeno. Descartado.
- **Next.js full-stack:** um deploy só, mas mistura front e back e quebra a divisão de donos `apps/api` / `apps/web` que o fluxo dos agentes exige. Descartado.
- **Sessão em cookie com store no servidor no lugar de JWT + refresh:** mais simples de revogar, mas os requisitos definem JWT + refresh. Mantido o JWT, e a revogação fica resolvida pela tabela de refresh tokens.
- **Tabela `Tag` normalizada no lugar de `String[]`:** só faz sentido se houver gerenciamento de tags (renomear, cores), o que está fora do escopo. Descartado por ora.
- **Posição como float ou fração (lexorank):** dispensa renumerar, mas os requisitos pedem inteiro e o espaçamento de 1024 resolve o volume do MVP.

## Consequências

- O contrato vive em `packages/shared`. Qualquer mudança de API exige alterar shared, a API e `docs/api.md` juntos.
- O rate limit e o bloqueio em memória e Postgres limitam a API a uma réplica sem Redis, o que é aceitável no MVP.
- O proxy de mesma origem é obrigatório. Se front e API forem servidos em domínios diferentes, a política de cookie e de CORS precisa de um novo ADR.
