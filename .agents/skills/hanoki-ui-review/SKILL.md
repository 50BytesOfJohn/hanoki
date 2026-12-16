---
name: hanoki-ui-review
description: Reviews UI changes in Hanoki against its design system before they merge, covering token use, accessibility, UI SDK usage, import boundaries, theming scopes and the migration rules. Use when asked to review, audit or check a UI diff, a new or changed component in packages/ui, or a screen being migrated to @hanoki/ui, and as the final step after building UI.
---

# Review Hanoki UI changes

Read the diff, then check it against `design/SYSTEM.md`. Report findings ranked by severity, each with `file:line`, what's wrong, why it matters to the person using Hanoki, and the fix. If nothing is wrong in a section, say so in one line. Don't pad.

## 1. Boundaries and migration

- `@ui-sdk/*` imported outside `packages/ui`? (Lint should catch it. Flag any disabled lint rule.)
- `packages/ui` importing app code (`@/…`, `@shared/…`, relative paths into `src/`) or legacy libraries (Base UI, Radix, cmdk, lucide)?
- Migrated or new UI importing `@/components/ui/*`? New components added to legacy `components/ui`?
- A migrated surface mixing legacy and new controls, or opening a new-system popup over a legacy modal or the reverse?
- Product state (drafts, branches, scroll, IME composition) moved into view components where a view swap could lose it?
- A migration not behind a flag that defaults to off, or a flag flipped without the roadmap's exit gate?

- Feature code giving a component its own colour, ground, radius, border or type size, instead of a modifier on the `@hanoki/ui` component? Layout (grid, gap, width, margins, `Stack`, `Spacer`) is fine.
- Does each state match its drawing in `design/exploration/*.html`, not just the DECISIONS.md table? The same idea drawn twice (a list in two places) should be one shared component.
- Undesigned or unsupported parts: left alone or given the simplest look, and listed under "Applied early" in `design/SYSTEM.md`, rather than invented?
- Workarounds stacked on a library instead of a simpler approach?

## 2. Tokens and brand

- Raw colours (hex, rgb, hsl, oklch, `bg-[#…]`) or legacy utilities (`bg-background`, `text-primary`…) in new code.
- `accent` used for text, or as decoration rather than for "yours, kept, current". Red used for anything but danger.
- `data-theme` or `.dark` used for the new system instead of `data-hk-theme`; a new scope missing `data-hk-scope`.
- Hard-coded heights and radii instead of `--hk-control-h`, `--hk-row-h` and `rounded-hk-*`.
- Copy: plain, calm, named the way people recognise things; no exclamation marks, no "AI magic" wording.

## 3. Accessibility and behaviour

- Any hand-written `role=` (listbox, menu, dialog, tablist, switch, slider, radiogroup, toolbar, tree…) where UI SDK ships the component.
- Every interactive control has an accessible name; wrappers pass through label parts, `aria-*`, `ref`, `render`, `children`.
- A visible focus ring on every focusable element (`--hk-ring`); a hover-only affordance with no keyboard equivalent.
- Contrast: 4.5:1 for text, 3:1 for control edges, focus rings and state fills, in both themes. Flag what can only be confirmed in a browser.
- Motion: tokens used, exits on `data-ending-style`, reduced motion respected.
- Lists keyed by value or id, never by index.

## 4. UI SDK usage

- Matches the component's composition in the installed docs (`node_modules/@ui-sdk/react/docs/components/<name>.md`).
- Styling uses `data-slot`, state attributes and the documented CSS variables, never generated ids.
- `@ui-sdk/core/web.css` not imported; `@layer ui-sdk;` still the first line of `src/renderer/index.css`.
- Version change? Then `@ui-sdk/react` and `@ui-sdk/core` must be pinned to the same exact version, with no release-age exclusions added to `pnpm-workspace.yaml`, and the changelog read.

## 5. Tests and verification

- Behaviour tests exist next to the component, query by role and name, and cover the keyboard.
- Ask for, or run, the commands below. Report their exit codes.

```bash
pnpm exec vitest run packages --root .
```

```bash
pnpm run typecheck
```

```bash
pnpm run lint
```

```bash
pnpm run fmt:check
```

- For changes that affect the live app: confirm screens outside the migration look the same. When `src/renderer/index.css` or the token files changed, compare the compiled renderer CSS before and after.

End with a one-line verdict: ready to merge, merge after fixes (list them), or needs rework.
