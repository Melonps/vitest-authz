# AGENTS.md

Guidance for coding agents working in this repository.

## Repository overview

`vitest-authz` is a Vitest helper for authorization-matrix testing. You declare actors, resources and actions; it generates every combination, calls a real HTTP app (Hono's `app.request()` or an adapter) and fails when a request is allowed or denied against the declared `policy`. It is published to npm as ESM; the package ships only `dist/`, `README.md`, `LICENSE` and `package.json`.

- `src/scenario/`: actors, resources, actions and scenario generation.
- `src/judge/`: verdicts, response-data and state-change checks.
- `src/report/`: coverage and failure messages.
- `src/authz-test.ts`: the `authzTest` entry point; `src/index.ts` is the public API.
- `examples/`: Express, Fastify and Hono apps used as integration examples.

## Commands

```sh
pnpm install
pnpm lint        # biome check
pnpm typecheck   # tsc --noEmit
pnpm test        # vitest run tests
pnpm build       # tsc -p tsconfig.build.json -> dist/
```

Run all four before opening a PR; CI runs the same steps. `pnpm fix` applies Biome fixes, and the pre-commit hook (lefthook) runs Biome and the type check.

## Code conventions

- The build uses `NodeNext` resolution, so relative imports in `src/` end in `.js`.
- `peerDependencies.vitest` covers Vitest 3, 4 and 5. Check changes that touch the Vitest API against each major version.
- Judge on the response body as well as the status: a denied request that returns `2xx` with no data is not a leak. Keep the verdict table in `README.md` in sync with `src/judge/`.
- Tests and docs must not reuse a production authorization function as the `policy`; write the expected rules plainly.

## Worktree conventions

This repo uses `git worktree` under `.wt/<branch-name>/` (`git wt <branch>`; remove with `git wt -d <branch>` after merge). PRs are opened ready for review; use a draft only for work that is not finished yet.

## Git workflow

- Branches are `<type>/<short-kebab-slug>` (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`). Never commit to `main` directly.
- Commits and PR titles use Conventional Commits: `type(scope): subject`.
- PR bodies follow `.github/pull_request_template.md` (Summary, Why, Changes).
- Merge with **Squash and merge** only; `main` keeps a linear history. The squash subject is the PR title plus `(#<number>)`.
- Releases: a `chore(release): vX.Y.Z` PR bumps `package.json`, then push the tag `vX.Y.Z`; the release workflow publishes to npm. Never move or delete a pushed tag.
- Never commit secrets, `.env*`, `dist/` or `*.tgz`, and never skip hooks with `--no-verify`.

## Language

Conversation is in 日本語 with the human; commit messages, PR titles, PR bodies and code comments are in English (this is a public package with non-Japanese users).
