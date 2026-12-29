# Contributing

Thanks for your interest in Mini E-Commerce. This guide explains how work is planned, written,
checked and merged. The same rules apply to everyone, the author included.

## Where things happen

- **GitHub is the source**: issues, milestones, pull requests and the CI/CD (GitHub Actions) are
  all on <https://github.com/NawfalRAZOUK7/Mini-E-Commerce>.
- **GitLab is a mirror**: <https://git.univ-pau.fr/nrazouk/mini.e-commerce> receives a copy of every
  branch and tag, and the CI status of every commit. Do not push or open merge requests there:
  the next mirror run would erase them.

## 1. Start from an issue

Every change starts with an issue, opened from the
[issue chooser](https://github.com/NawfalRAZOUK7/Mini-E-Commerce/issues/new/choose):

- a **bug report** gives the steps from a fresh `docker compose up`, what was expected and what
  happened, and, for an API error, the `X-Request-Id` header of the answer;
- a **feature request** gives the part of the project, a user story ("As a ..., I want ... so
  that ...") and the acceptance criteria.

Issues get a priority (`P1` must have, `P2` should have, `P3` nice to have) and a milestone. Work
goes to the **oldest open milestone** first: a version is released only when all its issues are
closed.

## 2. One branch per issue

Create the branch from an up to date `main`:

```bash
git switch main
git pull
git switch -c feat/pickup-qr-code
```

Prefix the branch with the type of the change: `feat/`, `fix/`, `docs/`, `test/`, `ci/`,
`chore/`, `refactor/`.

## 3. Small commits, Conventional Commits

Make several commits, one per logical step, each one building and passing its tests. Their
messages follow [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat(orders): pickup QR code on the orders page
fix(auth): refuse the tokens issued before a password change
docs(runbook): restore a backup
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`,
`revert`. They matter: release-please computes the next version number and the changelog from
them (`feat` gives a minor version, `fix` a patch, `!` or `BREAKING CHANGE:` a major one).

## 4. Check locally

| Part | Commands |
|---|---|
| Backend | `cd backend && npm ci && npm run lint && npm test` |
| Frontend | `cd frontend && npm ci && npm run lint && npm run type-check && npm run test:unit -- --run` |
| Whole stack | `docker compose up -d --build`, then the shop on <http://localhost:8081> |

An entity changed: generate a migration (`npm run migration:generate` in `backend`) and commit
it with the change. Never edit a migration that was already released.

## 5. Open a pull request

Push the branch and open a pull request with the
[template](.github/pull_request_template.md): what changes and why, `Closes #<issue>`, and how it
was tested. Its title follows the same format as a commit (`feat(orders): pickup QR code`); the
Audit workflow checks it. Labels are added by themselves: what the pull request touches
(`backend`, `frontend`, `ci`…) and its size (`size/XS` to `size/XL`); a large one is easier to
review when split.

A change to a workflow or a composite action is checked by actionlint and zizmor (Audit); run
them before pushing if you can: `actionlint` and `zizmor .github`.

Update the documentation in the same pull request when needed: README, runbook,
`docs/conception/09-decisions.md` for a technical decision, `docs/roadmap.md`.

## 6. Merge when CI OK is green

The CI runs only the workflows concerned by the changed files, then the `CI OK` check sums them
up. A pull request is merged only when `CI OK` is green, by auto-merge, as a merge commit that
keeps every commit of the branch. The body of the merge commit must not repeat the title of the
pull request, otherwise release-please lists it in the changelog next to the commits (D43):

```bash
gh pr merge --auto --merge --delete-branch --body "Merged with its commits, listed one by one in the changelog"
```

The branch must also be up to date with `main`: two pull requests that are green alone could
break `main` together. You do not have to update it yourself: after each push to `main`, the
workflow "Update branches" merges `main` into the open pull requests that wait for their
auto-merge (it asks Dependabot to rebase its own), and their CI runs again (D44).

## Security and secrets

- Never put a password, a token or real customer data in the code, the tests, an issue or a
  pull request. Secrets live in `.env` (not versioned) or in the secrets of GitHub Actions.
- A security problem is never reported in a public issue: see [SECURITY.md](SECURITY.md).

## Code of conduct

Everyone taking part in this project follows the [code of conduct](CODE_OF_CONDUCT.md).

## License

By contributing, you agree that your contributions are released under the [MIT license](LICENSE).
