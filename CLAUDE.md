# CLAUDE.md — Regras do projeto TaskFlow

Leia este arquivo e `docs/REQUISITOS.md` antes de qualquer tarefa.

## Time e responsabilidades

| Agente              | Faz                                                                       | Não faz                        |
| ------------------- | ------------------------------------------------------------------------- | ------------------------------ |
| `tech-lead`         | Cria milestones, issues, ADRs; distribui tarefas; aprova merges em `main` | Implementar features           |
| `backend-dev`       | `apps/api`, `packages/shared`, migrações                                  | Mexer em `apps/web` sem issue  |
| `frontend-dev`      | `apps/web`                                                                | Mexer em `apps/api` sem issue  |
| `qa-engineer`       | Testes, `e2e/`, relatos de bug como issues                                | Corrigir bug sem issue própria |
| `code-reviewer`     | Revisar todo PR                                                           | Fazer commit no PR que revisa  |
| `security-reviewer` | Revisar PRs sensíveis e fazer auditoria no M4                             | Escrever exploits              |
| `devops`            | Docker, CI, `.github/`, releases                                          | `apply`/deploy sem aprovação   |

## Fluxo de Git (GitFlow simplificado)

### Branches

- `main` — sempre estável; só recebe merge de `develop` (release) ou `hotfix/*`. Protegida.
- `develop` — integração; recebe os PRs de trabalho. Protegida.
- Branches de trabalho, sempre criadas a partir de `develop` atualizado:
  - `feat/<nº-issue>-<descricao-curta>` — ex.: `feat/12-crud-tarefas-api`
  - `fix/<nº-issue>-<descricao>`
  - `chore/<nº-issue>-<descricao>` — config, dependências, CI
  - `docs/<nº-issue>-<descricao>`
  - `test/<nº-issue>-<descricao>`
  - `refactor/<nº-issue>-<descricao>`
- `release/vX.Y.Z` — preparação de release, a partir de `develop`.
- `hotfix/<descricao>` — correção urgente, a partir de `main`; mergeado em `main` e `develop`.

**Regra de ouro:** uma issue = uma branch = um PR. Nunca commitar direto em `main` ou `develop`.

### Commits (Conventional Commits, em português)

```
<tipo>(<escopo>): <descrição no imperativo>

[corpo opcional explicando o porquê]

Refs #<nº-issue>
```

Tipos: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `perf`, `ci`, `build`. Escopos: `api`, `web`, `shared`, `e2e`, `infra`, `ci`, `docs`. Exemplo: `feat(api): adiciona filtro por vencimento em GET /tasks`

Commits pequenos e coesos. Nunca commitar `.env`, segredos, `node_modules` ou arquivos de build.

### Pull Requests

1. `git checkout develop && git pull`
2. `git checkout -b feat/12-crud-tarefas-api`
3. Implementar + testes; rodar `pnpm lint && pnpm typecheck && pnpm test` localmente
4. `git push -u origin feat/12-crud-tarefas-api`
5. `gh pr create --base develop --title "feat(api): CRUD de tarefas" --body-file ...` usando o template, com `Closes #12`
6. Solicitar revisão do `code-reviewer` (e `security-reviewer` quando aplicável)
7. Corrigir os pontos bloqueantes em novos commits na mesma branch
8. Merge com **squash** quando: CI verde + aprovação + DoD cumprida
9. Apagar a branch após o merge

### Releases

1. `devops` cria `release/vX.Y.Z` a partir de `develop`, atualiza versão e CHANGELOG
2. PR de `release/vX.Y.Z` → `main` aprovado pelo `tech-lead`
3. Após merge: `git tag vX.Y.Z`, `gh release create vX.Y.Z --generate-notes`, e merge de `main` de volta em `develop`

## Setup inicial do GitHub (executado pelo `devops` no M0)

O repositório já existe: `MuriloDias12/TO-DO-LIST-MULTICA` (público). Labels e milestones já foram criados pelo `tech-lead`; o comando `--force` abaixo é idempotente.

```bash
git checkout -b develop && git push -u origin develop
gh repo edit --default-branch develop --delete-branch-on-merge --enable-squash-merge --enable-merge-commit=false --enable-rebase-merge=false

# Labels
for l in "backend:1d76db" "frontend:5319e7" "infra:0e8a16" "qa:fbca04" "security:b60205" "docs:c5def5" "bug:d73a4a" "feature:a2eeef" "chore:ededed"; do
  gh label create "${l%%:*}" --color "${l##*:}" --force
done

# Milestones
for m in "M0 Fundação" "M1 Autenticação" "M2 Listas e tarefas" "M3 Painel e acabamento" "M4 Qualidade e segurança" "M5 Release"; do
  gh api repos/{owner}/{repo}/milestones -f title="$m"
done
```

Proteção de `main` e `develop`: exigir PR, 1 aprovação, CI (`ci`) passando, branch atualizada e sem push direto. Configurar via `gh api repos/{owner}/{repo}/branches/<branch>/protection` ou pela interface do GitHub.

## Comandos do projeto

```bash
pnpm install
docker compose up -d db
pnpm dev            # api + web
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
```

## Regras gerais

- Sempre vincule o trabalho a uma issue. Se não existir, peça ao `tech-lead` (ou crie com label e milestone).
- Bugs encontrados viram issues com label `bug`, passos para reproduzir e severidade.
- Mudança de contrato de API → atualizar `packages/shared` e `docs/api.md` no mesmo PR.
- Mudança de esquema → migração Prisma no mesmo PR.
- Decisão de arquitetura relevante → ADR em `docs/adr/`.
- Na dúvida sobre requisito, consulte `docs/REQUISITOS.md`; se não estiver lá, registre a dúvida na issue e siga a opção mais simples.
