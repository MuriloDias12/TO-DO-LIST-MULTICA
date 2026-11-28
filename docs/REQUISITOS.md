# Requisitos — TaskFlow (To-Do List)

> Documento de requisitos para o time de agentes: `tech-lead`, `backend-dev`, `frontend-dev`, `qa-engineer`, `code-reviewer`, `security-reviewer` e `devops`. As regras de Git, branches e PRs estão em `CLAUDE.md`.

---

## 1. Visão geral

**TaskFlow** é uma aplicação web de lista de tarefas com contas de usuário. Cada pessoa cria, organiza e acompanha as próprias tarefas, agrupadas em listas, com prioridade, data de vencimento e tags.

**Objetivo do projeto:** entregar um MVP funcional, testado, seguro, em contêineres e com CI no GitHub, desenvolvido inteiramente pelo time de agentes seguindo um fluxo profissional de branches e pull requests.

### Fora do escopo (MVP)

- Compartilhamento de listas entre usuários
- Notificações por e-mail/push
- App mobile nativo
- Login social (Google, GitHub)

---

## 2. Stack definida

| Camada       | Tecnologia                                                  |
| ------------ | ----------------------------------------------------------- |
| Linguagem    | TypeScript (strict) em todo o projeto                       |
| Backend      | Node.js 22 LTS + Fastify                                    |
| ORM / Banco  | Prisma + PostgreSQL 16                                      |
| Validação    | Zod (compartilhado entre back e front quando possível)      |
| Autenticação | JWT de acesso (15 min) + refresh token em cookie `HttpOnly` |
| Frontend     | React 19 + Vite + TanStack Query + React Router             |
| Estilo       | Tailwind CSS                                                |
| Testes back  | Vitest + Supertest                                          |
| Testes front | Vitest + Testing Library                                    |
| E2E          | Playwright                                                  |
| Lint/format  | ESLint + Prettier                                           |
| Monorepo     | pnpm workspaces                                             |
| Infra        | Docker + docker-compose                                     |
| CI           | GitHub Actions                                              |

### Estrutura do repositório

```
taskflow/
├── apps/
│   ├── api/            # backend Fastify
│   └── web/            # frontend React
├── packages/
│   └── shared/         # schemas Zod e tipos compartilhados
├── e2e/                # testes Playwright
├── docs/
│   ├── REQUISITOS.md
│   ├── adr/            # decisões de arquitetura
│   └── api.md          # documentação dos endpoints
├── .github/
│   ├── workflows/ci.yml
│   ├── pull_request_template.md
│   └── ISSUE_TEMPLATE/
├── docker-compose.yml
├── CLAUDE.md
└── README.md
```

---

## 3. Requisitos funcionais

### RF01 — Cadastro de usuário

- Campos: nome (2–80 caracteres), e-mail (único, válido), senha (mín. 8 caracteres, com letra e número).
- Senha armazenada com hash argon2 ou bcrypt.
- Resposta não revela se o e-mail já existe de forma explorável (mensagem genérica + status 409 aceitável).

### RF02 — Login, refresh e logout

- Login com e-mail e senha retorna access token e define refresh token em cookie `HttpOnly`, `Secure`, `SameSite=Strict`.
- `POST /auth/refresh` emite novo access token e rotaciona o refresh token.
- `POST /auth/logout` invalida o refresh token.
- Bloqueio temporário após 5 tentativas de login falhas em 15 minutos.

### RF03 — Listas

- Usuário cria, renomeia, reordena e exclui listas.
- Toda conta nova recebe a lista padrão **"Inbox"**, que não pode ser excluída.
- Excluir uma lista exclui suas tarefas (com confirmação no front).

### RF04 — Tarefas (CRUD)

Campos da tarefa:

| Campo                                     | Tipo           | Regras                                                      |
| ----------------------------------------- | -------------- | ----------------------------------------------------------- |
| título                                    | texto          | obrigatório, 1–200 caracteres                               |
| descrição                                 | texto          | opcional, até 2000 caracteres                               |
| status                                    | enum           | `pendente`, `em_andamento`, `concluida` (padrão `pendente`) |
| prioridade                                | enum           | `baixa`, `media`, `alta` (padrão `media`)                   |
| vencimento                                | data           | opcional                                                    |
| lista                                     | referência     | obrigatória (padrão Inbox)                                  |
| tags                                      | lista de texto | opcional, até 10 tags de até 30 caracteres                  |
| posição                                   | inteiro        | ordenação manual dentro da lista                            |
| criada_em / atualizada_em / concluida_em  | timestamp      | automáticos                                                 |

- Marcar como concluída preenche `concluida_em`; reabrir limpa o campo.

### RF05 — Listagem, filtro e busca

- Filtros combináveis: lista, status, prioridade, tag, vencimento (`hoje`, `atrasadas`, `proximos_7_dias`, `sem_data`).
- Busca por texto no título e descrição.
- Ordenação: posição manual, vencimento, prioridade, data de criação.
- Paginação por cursor, 20 itens por padrão, máximo 100.

### RF06 — Reordenação

- Arrastar e soltar tarefas dentro da lista e entre listas (front), persistindo a posição (back).

### RF07 — Painel resumo

- Contadores: pendentes, atrasadas, vencendo hoje, concluídas nos últimos 7 dias.

### RF08 — Interface

- Telas: Login, Cadastro, App principal (barra lateral com listas + lista de tarefas + painel de detalhes da tarefa), Painel resumo.
- Criação rápida de tarefa com Enter no campo do topo.
- Tema claro e escuro, respeitando a preferência do sistema.
- Responsivo: no mobile a barra lateral vira menu.
- Atualização otimista ao concluir/editar tarefa, com reversão em caso de erro.

---

## 4. API (contrato inicial)

Prefixo: `/api/v1`. Respostas JSON. Erros no formato:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Descrição legível", "details": [] } }
```

| Método | Rota              | Descrição                                     |
| ------ | ----------------- | --------------------------------------------- |
| POST   | `/auth/register`  | Cadastro                                      |
| POST   | `/auth/login`     | Login                                         |
| POST   | `/auth/refresh`   | Novo access token                             |
| POST   | `/auth/logout`    | Logout                                        |
| GET    | `/me`             | Dados do usuário logado                       |
| GET    | `/lists`          | Listas do usuário                             |
| POST   | `/lists`          | Criar lista                                   |
| PATCH  | `/lists/:id`      | Renomear / reordenar                          |
| DELETE | `/lists/:id`      | Excluir lista                                 |
| GET    | `/tasks`          | Listar com filtros, busca, ordenação e cursor |
| POST   | `/tasks`          | Criar tarefa                                  |
| GET    | `/tasks/:id`      | Detalhe                                       |
| PATCH  | `/tasks/:id`      | Atualizar campos                              |
| PATCH  | `/tasks/:id/move` | Mudar posição e/ou lista                      |
| DELETE | `/tasks/:id`      | Excluir                                       |
| GET    | `/stats`          | Contadores do painel                          |
| GET    | `/health`         | Health check (inclui banco)                   |

Toda rota, exceto `/auth/*` e `/health`, exige autenticação. Todo acesso a lista ou tarefa verifica se o recurso pertence ao usuário (retorna 404 se não pertencer).

---

## 5. Requisitos não funcionais

### Segurança

- Queries só via Prisma (parametrizadas); nenhuma SQL concatenada.
- Rate limit: 100 req/min por IP no geral; 10 req/min em `/auth/login` e `/auth/register`.
- Headers de segurança (`@fastify/helmet`), CORS restrito à origem do front.
- Limite de payload de 100 KB.
- Segredos apenas em variáveis de ambiente; `.env.example` versionado, `.env` no `.gitignore`.
- Nenhum dado sensível (senha, token) em logs.
- `pnpm audit` sem vulnerabilidades altas ou críticas.

### Qualidade

- TypeScript `strict`, sem `any` implícito.
- Cobertura de testes mínima: **80%** no backend e **70%** no frontend.
- E2E cobrindo: cadastro → login → criar lista → criar tarefa → concluir → filtrar → logout.
- Lint e type-check sem erros.

### Performance

- p95 de leitura da API < 200 ms com 10 mil tarefas por usuário (índices em `userId`, `listId`, `status`, `dueDate`).
- Lighthouse do front: Performance ≥ 90, Acessibilidade ≥ 95.

### Acessibilidade

- WCAG 2.1 AA: navegação completa por teclado, foco visível, labels, contraste.

### Observabilidade

- Logs estruturados (pino) com `requestId`.
- `/health` retorna status do banco.

### Operação

- `docker compose up` sobe banco, API e web prontos para uso local.
- Migrações Prisma versionadas e aplicadas no start da API em ambiente local.
- Seed opcional com usuário de demonstração.

---

## 6. Plano de entrega (milestones e issues)

O `tech-lead` cria estes milestones e issues no GitHub antes do início do desenvolvimento. Cada issue gera uma branch e um PR (ver `CLAUDE.md`).

### M0 — Fundação (`devops` + `tech-lead`)

1. Criar repositório, monorepo pnpm, ESLint, Prettier, TypeScript base
2. Docker + docker-compose (Postgres, API, web)
3. CI no GitHub Actions: install, lint, type-check, testes, build
4. Templates de PR e issue, labels, proteção da branch `main`
5. ADR 0001: escolha da stack

### M1 — Autenticação (`backend-dev`, `frontend-dev`)

6. Modelo de usuário e migração
7. Endpoints de cadastro, login, refresh, logout, `/me`
8. Rate limit e bloqueio por tentativas
9. Telas de login e cadastro, armazenamento do token, rota protegida

### M2 — Listas e tarefas (`backend-dev`, `frontend-dev`)

10. Modelos de lista e tarefa, migrações, índices, lista Inbox
11. CRUD de listas (API)
12. CRUD de tarefas (API)
13. Filtros, busca, ordenação e paginação (API)
14. Endpoint de reordenação (API)
15. Layout principal com barra lateral e listas (front)
16. Lista de tarefas, criação rápida, painel de detalhes (front)
17. Filtros e busca (front)
18. Arrastar e soltar (front)

### M3 — Painel e acabamento (`backend-dev`, `frontend-dev`)

19. Endpoint `/stats` e tela de painel
20. Tema claro/escuro e responsividade
21. Estados de carregamento, vazio e erro em todas as telas

### M4 — Qualidade e segurança (`qa-engineer`, `security-reviewer`)

22. Plano de testes e testes E2E do fluxo principal
23. Revisão de segurança completa e correções
24. Testes de performance com 10 mil tarefas
25. Auditoria de acessibilidade

### M5 — Release (`devops`, `tech-lead`)

26. README completo (como rodar, testar, variáveis de ambiente)
27. `docs/api.md` atualizado
28. Tag `v1.0.0` e release notes no GitHub

---

## 7. Definição de pronto (DoD)

Uma issue só é fechada quando:

- [ ] Critérios de aceite da issue atendidos
- [ ] Testes escritos e passando; cobertura mínima mantida
- [ ] Lint e type-check sem erros
- [ ] CI verde no PR
- [ ] PR revisado pelo `code-reviewer` (e pelo `security-reviewer` se tocar em auth, permissões, entrada de dados ou dependências)
- [ ] Documentação atualizada (`docs/api.md`, README, ADR quando aplicável)
- [ ] PR mergeado em `develop` e branch removida

## 8. Critérios de aceite do MVP

- [ ] Todos os RF01–RF08 funcionando
- [ ] `docker compose up` sobe o sistema do zero
- [ ] E2E do fluxo principal passando no CI
- [ ] Nenhum achado de segurança crítico ou alto aberto
- [ ] Release `v1.0.0` publicada no GitHub
