# 01. Resume work and refactor source structure

## Verified remote status

GitHub read on 2026-12-03:

| Branch | HEAD |
|---|---|
| `main` | `3e0eff6d97f37bb1b004251ab99f3516cf153dda` |
| `release` | `3e0eff6d97f37bb1b004251ab99f3516cf153dda` |
| `chore/repository-governance` | `96856cd1d462e1497466394fbdaf408171f51958` |
| `feature/cloudflare-runtime` | `96856cd1d462e1497466394fbdaf408171f51958` |

Open PR #1: [chore: configure repository governance and verification CI](https://github.com/ajambor91/adamantum/pull/1), from `chore/repository-governance` to `main`. Commit 96856cd's tree includes `.github/workflows/ci.yml`, `IMPLEMENTATION_STATUS.md`, `ROADMAP.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `specification/README.md`, `scripts/core-independence.mjs` and `scripts/run-tests.mjs`. In both trees, sources still reside in large `index.ts` files. The local worktree and current CI results were not checked. Branches returned `protected: false` at read time; this does not authorize direct pushes.

### Stages 0–1: previous report status

npm workspaces: `@adamantum/core`, `@adamantum/in-memory`, `@adamantum/cloudflare`, `@adamantum/browser`, `@adamantum/example-minimal`. Core ES2022, strict TS, no runtime dependencies or platform types. Working vertical flow: client endpoint → RouterDispatcher → MessageDispatcher → InMemoryTransport → ServiceDispatcher → AbstractService → FakeDatabaseAdapter → inline RESPONSE/ERROR. ConfigProvider and OperationRegistry, controlled entrypoints, context isolation, JSON and policy validation. The report on main states 47/47 tests and a working example; this is not a freshly executed measurement. Cloudflare/browser remain placeholders on main. No HTTP/WSS, JWT, D1, real gateways, durability or retry.

## 0. Preflight

- `git status --short --branch`, `git remote -v`, `git worktree list`, `git fetch origin`, `git log --oneline --decorate --all -20`. Check local changes and PR #1 status. Do not delete or overwrite user work.
- If PR #1 is not integrated, do not duplicate governance. Prepare the refactor on current main according to AGENTS.md or, after the owner's deliberate decision, as a stacked PR based on governance. Do not merge PR #1 yourself. Do not hide branch dependencies. Do not reset the existing Cloudflare branch; refresh it nondestructively after integration.
- Determine scripts from actual package.json. Run `npm ci` according to local policy, plus `npm run check` and `npm run example`; record Node/npm versions and baseline results. If the environment blocks execution, record the error rather than reporting passed tests.
- Scan for secrets before pushing (files and published history). Do not print secrets. Do not publish .env files, credentials or private data.

## 1. Refactor: one significant type / class per file

Branch: `refactor/core-file-structure` (reuse the existing branch when appropriate; do not delete it).

Priority sources on main:

| File | Extraction scope (confirm in code) |
|---|---|
| `core/messaging/index.ts` | OperationRegistry, MessageDispatcher, RouterDispatcher, ServiceDispatcher, validators/policies |
| `core/protocol/index.ts` | Message, JsonValue, Schema, FrameworkError, RuntimePrimitives, MessageLimits, validation and factories |
| `core/config/index.ts` | ConfigProvider, manifest/policy types, validators |
| `core/service/index.ts` | AbstractService, context, operation registration mechanism |
| `core/routing/index.ts`, `core/runtime/index.ts`, `core/persistence/index.ts`, `core/transport/index.ts` | Actual classes/contracts after inspection |
| `adapters/in-memory/src/index.ts` | InMemoryTransport, FakeDatabaseAdapter, createInMemoryRuntime |
| `examples/minimal/src/index.ts` | RecordService, IngressRouter, manifest, schemas, createMinimalApp |

`core/index.ts` is currently an export barrel; retain it. Sources are TS; `index.js` in build output may be valid. Do not edit generated JS or commit unnecessary artifacts.

Example layout; adapt to actual types:

```text
core/messaging/
  index.ts                 # public re-exports only
  OperationRegistry.ts
  MessageDispatcher.ts
  RouterDispatcher.ts
  ServiceDispatcher.ts
  validation/...
core/config/
  index.ts
  ConfigProvider.ts
  Manifest.ts
  OperationPolicy.ts
  validation/...
```

Rules:

- Classes and significant contracts use named PascalCase files; functions/factories use named camelCase modules. Group small closely related types and private helpers; do not mechanically split every alias.
- `index.ts` only re-exports the public API; put no logic, class declarations or initialization there. Internal imports point directly to modules, not their own barrel, to avoid cycles. Preserve the existing ESM/extension and package export conventions.
- Do not expand the public API. Private handler registry mechanisms, endpoint factories, binding maps and trusted contexts remain private. If extraction needs an internal export, do not re-export it at the package boundary; check the actual `exports` boundary.
- Preserve behavior, error semantics, limits, data copies, configuration immutability and policies. Introduce no new patterns, mechanisms, dependencies or protocol migrations in this PR.
- Update documentation paths and imports. Add `docs/CODE_STRUCTURE.md` and a simple barrel-only check for source `index.ts` files (prefer AST analysis using existing TypeScript; exclude dist/node_modules; exceptions must be explicit and justified). Do not remove tests or weaken CI.

## 2. Definition of done

- Existing public imports/API and example work; compare declarations/exports before and after.
- All previous tests retained; `npm run check` and `npm run example` executed. Check Core independence, import cycles and barrel-only structure.
- Commit, for example `refactor(core): split implementation into focused modules`, push and PR. If governance is not integrated yet, record the dependency.
- Update `IMPLEMENTATION_STATUS.md`: actual branch, last meaningful commit, working features, commands executed, test count, limitations and next step. Do not invent the current commit's own SHA. Update CHANGELOG and documents according to repository policy.
- Next task after refactor acceptance: benchmark baseline (06), then HTTP/Cloudflare (02, 06).

## 3. Resilience to the end of an agent session

Work in small units that can be built and checked. Commit logical stages and push verified code according to AGENTS.md. Record a checkpoint before moving to a larger task: branch, last commit, dirty state, completed files, unfinished tests and exact next command. Do not start another large stage with a small token budget. Do not leave an unfinished refactor marked ready to merge.
