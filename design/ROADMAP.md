# Design system roadmap

The redesign happens in phases. Each phase ends at an exit gate; don't start the next until the gate passes. The architecture is in [SYSTEM.md](SYSTEM.md).

| Phase | Goal                                  | Status   |
| ----- | ------------------------------------- | -------- |
| 0     | Foundation                            | **Done** |
| 1     | Gallery and core components           | Next     |
| 2     | Pilot: one settings section           | —        |
| 3     | Shell, navigation, global overlays    | —        |
| 4     | Core surfaces: chat, prose, workflows | —        |
| 5     | Retire legacy; assistant bridge       | —        |

## Phase 0 · Foundation

Set up the system without changing what users see.

- `@hanoki/ui` workspace package (`packages/ui`) with tokens, styles, `cn`, and empty `components/` and `primitives/`.
- `@ui-sdk/react` and `@ui-sdk/core` pinned to the exact same beta.
- Scope-aware brand tokens generated into the package; semantic tokens; `hk-*` Tailwind utilities; the `@layer ui-sdk` declaration.
- Lint boundaries in both directions; a smoke test through the whole chain.
- `SYSTEM.md`, this roadmap, `AGENTS.md`, the `ui-sdk` skill and the Hanoki UI skills.

**Exit gate.**

- Typecheck, lint and the full test suite pass.
- The compiled renderer CSS contains every existing rule unchanged, with only additions.
- No screen opts in.

## Phase 1 · Gallery and core components

- ~~Choose the interface typefaces~~ Done: the system font with Inter as fallback, recorded in `DECISIONS.md`, set in `--hk-font-ui` and `--hk-font-prose`. Still to do: bundle Inter and Geist Mono with `@hanoki/ui`.
- Add a dev-only gallery route (`/_dev/ui`, excluded from production builds) showing each component in light and dark, comfortable and compact, and with reduced motion.
- Add Vitest browser mode (Chromium) with axe, and Playwright screenshots of the gallery.
- Build the components the pilot needs first: Button, Field (label, description, error), Input, Textarea, Switch, Select, Segmented Control, Dialog, Menu, Tooltip, Separator, Scroll Area. Add more only when a surface needs them.
- Choose an icon wrapper on top of Hugeicons, with sizes tied to density.
- Tune the provisional values in `semantic.css` (radii, motion, ring strength) against the gallery.

**Exit gate.**

- Every gallery component passes axe and keyboard tests in both themes.
- Contrast is checked in a real browser.
- Screenshots are stable.
- A packaged Electron build renders the gallery correctly.

## Phase 2 · Pilot: one settings section

- Rebuild one self-contained settings section (Appearance is a good choice) inside `data-hk-scope`, in the Settings dialog (DECISIONS.md, Settings · the container), behind a flag that defaults to off.
- Add the light / dark / system preference, stored in settings and mirrored to Electron's `nativeTheme.themeSource`.
- Write the `hanoki-ui-migration` skill from what the pilot taught.

**Exit gate.**

- Saved values, validation, focus order, shortcuts and switching the flag back all work in a packaged build.
- No legacy imports remain in the migrated page.

## Phase 3 · Shell, navigation and global overlays

- Migrate the window chrome, sidebar, the notes and chapters tree, the command palette and the toast host (done early) as one unit, so every overlay comes from a single system.
- Then migrate the remaining settings pages.

**Exit gate.**

- One overlay system app-wide.
- The theme preference applies to the whole window.
- No mixed-system screens remain in the shell.

## Phase 4 · Core surfaces

- Chat: the conversation view, the composer (Trigger Menu for `@` and `/`, Token Input for context chips), the branch rail (a custom primitive) and model selection.
- The prose and notes editor canvas; the workflow canvas chrome around `@xyflow`.
- Move one surface at a time, each behind its own flag.

**Exit gate, per surface, before its flag defaults to on.**

- Drafts survive navigation.
- IME composition works (Japanese, Chinese, Korean).
- Switching branches keeps position.
- Scroll is restored.
- Long conversations stay smooth.

## Phase 5 · Retire legacy; assistant bridge

- Delete `src/renderer/components/ui`, the legacy block of `index.css`, `tailwind.config.js` and `components.json`.
- Remove the `@base-ui/react`, `cmdk` and `lucide-react` dependencies, and the root `DESIGN.md`. Remove the flags.
- Add UI SDK's agent bridge behind a permission model: what the assistant may read and change, and what it must ask about first.

**Exit gate.**

- An import search finds no legacy consumers.
- A packaged smoke test passes.
- An agent snapshot-and-act test passes under the permission rules.

## Keeping UI SDK current

UI SDK is in beta, so upgrades are deliberate.

- Do one upgrade at a time in its own change, bumping `@ui-sdk/react` and `@ui-sdk/core` together.
- Read the changelog for that version.
- Run the full suite, then look at the gallery in both themes.
- Keep pnpm's release-age policy on, and choose a version old enough to pass it.
