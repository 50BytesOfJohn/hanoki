# Hanoki · notes for agents

Hanoki is a calm desktop app for writing and everyday work with language models: chat with branches that are never lost, notes, journals, stories, role-play, simple workflows, and any provider. It is not a coding tool. Electron + React 19 + Vite + Tailwind CSS v4, pnpm workspace.

## Repository map

| Path                                | What                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `src/main-process/`, `src/preload/` | Electron main process and preload                                                         |
| `src/renderer/`                     | The app UI: `routes/` (TanStack Router), `features/`, `stores/`, `queries/`, `mutations/` |
| `src/renderer/components/ui/`       | **Legacy** UI components (shadcn on Base UI). Frozen: bug fixes only                      |
| `packages/ui/`                      | `@hanoki/ui`, the new design system, built on UI SDK                                      |
| `design/`                           | Brand, design system docs and asset generator                                             |
| `apps/web/`                         | Marketing site (separate styles)                                                          |

## UI work: read first

The interface is being rebuilt on a new design system, one surface at a time.

1. [design/SYSTEM.md](design/SYSTEM.md): architecture, tokens, theming, where to put things, the definition of done.
2. [design/ROADMAP.md](design/ROADMAP.md): which phase we're in. Don't jump ahead.
3. [design/GUIDELINES.md](design/GUIDELINES.md): brand, colour roles, voice.

Rules:

- New UI uses `@hanoki/ui` only. Never import `@ui-sdk/*` outside `packages/ui`, and never import legacy `@/components/ui/*` into new or migrated code. Lint enforces the package boundaries.
- Colours come from `hk-*` utilities or `var(--hk-*)`. No raw colours. Sage (`accent`) marks what is the user's (current branch, kept); it is never used for text. Red is for danger only.
- Theme scopes use `data-hk-scope`, `data-hk-theme` and `data-hk-density`, never `data-theme` or `.dark`.
- Before using UI SDK, follow the `ui-sdk` skill and read `node_modules/@ui-sdk/react/docs/llms.txt`. That copy matches the pinned version; the website may be newer. To build a new primitive, also search `node_modules/@ui-sdk/react/docs/core.md` by heading and read `rendering.md` next to it.
- Don't change how the current app looks or behaves unless the task is a migration step from the roadmap.
- Building a decided surface: follow "Building a surface" in [design/SYSTEM.md](design/SYSTEM.md). Read the exploration page's states, not just DECISIONS.md; features pick components and modifiers, they don't style them.

### Skills

| Task                                                                           | Skill                                                           |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Add or change a component in `@hanoki/ui`                                      | `hanoki-ui-component`, with `ui-sdk`                            |
| Review UI changes before merging                                               | `hanoki-ui-review`                                              |
| Anything involving UI SDK behaviours, primitives, agent-readiness or its tests | `ui-sdk`                                                        |
| Fix a bug in legacy `components/ui`                                            | `shadcn` (legacy only)                                          |
| Visual or motion polish                                                        | `frontend-design`, `improve-animations`, within the token rules |

## Commands

| Command                                | Use                                                         |
| -------------------------------------- | ----------------------------------------------------------- |
| `pnpm start`                           | Run the app (Electron Forge)                                |
| `pnpm run typecheck`                   | TypeScript, app and `packages/*`                            |
| `pnpm run lint`                        | oxlint, including the import boundaries                     |
| `pnpm run fmt:check`                   | oxfmt (`pnpm run fmt` to fix)                               |
| `pnpm test`                            | Vitest for `src` and `packages`                             |
| `node design/scripts/build-assets.mjs` | Rebuild brand assets and tokens after editing the generator |

Only one Electron Forge process (`start`, `package`, `make`) can run per checkout: each one deletes `.vite/`, which blanks an app already running from it. `forge.config.ts` refuses the second one. Don't work around that or stop the user's app; to run your own copy, use a separate git worktree with another port in `vite.renderer.config.mts`.

Commits follow Conventional Commits (`feat(scope): …`).
