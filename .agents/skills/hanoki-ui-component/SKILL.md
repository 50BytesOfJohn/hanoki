---
name: hanoki-ui-component
description: Creates or changes a component in Hanoki's design system package @hanoki/ui (packages/ui), wrapping a UI SDK component or a custom primitive and styling it with Hanoki's hk-* tokens. Use when adding, restyling or extending anything under packages/ui/src/components or packages/ui/src/primitives, when adding a design token, or when a feature needs a control the design system doesn't have yet. Not for fixing legacy src/renderer/components/ui (use shadcn there).
---

# Build a Hanoki UI component

`@hanoki/ui` is Hanoki's new design system: UI SDK behaviours, Hanoki's tokens, one component per file. The architecture and rules are in `design/SYSTEM.md`, which this skill applies step by step. Use the `ui-sdk` skill alongside it for everything about UI SDK itself.

## 1. Check it belongs

- Read `design/ROADMAP.md`. Components are built when a surface in the current phase needs them, not speculatively.
- Search `packages/ui/src/components/` first. Extend an existing component rather than adding a near-duplicate.
- Product-specific compositions (used by one feature) belong in `src/renderer/features/<feature>/`, built from `@hanoki/ui`. Only generic controls go in the package.
- A screen needing a different look is a reason to add a modifier (`variant`, `size`, a boolean such as `frame` or `current`) here, so the feature never styles the component itself. See "Building a surface" in `design/SYSTEM.md`.

## 2. Read before writing

- `node_modules/@ui-sdk/react/docs/llms.txt`, then the component's own page, e.g. `docs/components/select.md`. Read its Composition, Styling (data attributes and CSS variables) and keyboard sections. Use these installed docs, which match the pinned version, not the website.
- Shipped component missing? Follow the `ui-sdk` skill's create-component path and put the primitive in `packages/ui/src/primitives/`.
- `design/SYSTEM.md`, sections Tokens, Theming, Wrapping a component and Overlays.

## 3. Write it

File: `packages/ui/src/components/<ui-sdk-name>.tsx`, a public entry `@hanoki/ui/components/<name>`.

- **Part names.** Re-export the parts under UI SDK's names (`Select`, `SelectTrigger`, `SelectContent`, `SelectOption`…), each styled. Same nesting as the UI SDK docs.
- **Classes.** Merge with `withClassName` from `../lib/class-name`. It puts Hanoki's classes first and keeps a caller's `className` working, whether it's a string or a function of state:

  ```tsx
  import { Toggle as ToggleRoot } from "@ui-sdk/react/toggle";
  import type { ComponentProps } from "react";

  import { withClassName } from "../lib/class-name";

  function Toggle({ className, ...props }: ComponentProps<typeof ToggleRoot>) {
    return (
      <ToggleRoot
        {...props}
        className={withClassName(
          "inline-flex h-(--hk-control-h) items-center rounded-hk-md px-3 text-hk-ink hover:bg-hk-hover focus-visible:outline-2 focus-visible:outline-hk-ring data-pressed:bg-hk-accent-soft data-disabled:opacity-50",
          className,
        )}
      />
    );
  }

  export { Toggle };
  ```

- **State styling.** Target `data-slot` and state attributes (`data-open`, `data-pressed`, `data-disabled`, `data-side`, `data-starting-style`, `data-ending-style`) and the part's CSS variables (`--anchor-width`, `--transform-origin`, `--available-height`). Never style generated ids or use inline styles for state.
- **Tokens only.** Use `hk-*` utilities and `var(--hk-*)`, with no raw colours or `bg-[#…]`. `accent` and `accent-soft` are for shapes and markers; sage text uses `text-hk-success`. Red (`danger`) is for destructive actions only. Sizes come from `--hk-control-h` and `--hk-row-h`, so density works.
- **Variants.** Use `data-variant` / `data-size` attributes for simple cases, and `cva` only for a real variant × size matrix. Keep variants few. The brand rule is that buttons never shout: ink primary, quiet secondary.
- **Motion.** Use `duration-(--hk-motion-fast)` or `--hk-motion-base` with `ease-hk`, put exit styles on `data-ending-style`, and add `motion-reduce:transition-none`.
- **Names.** Keep label parts and `aria-label` flowing through. Never drop `ref`, `render`, `children` or `...props`.
- **Icons.** Use `@hugeicons/react`. Decorative icons get `aria-hidden`.
- **Imports.** Only UI SDK, React, `../lib/*`, Hugeicons and (if needed) `class-variance-authority`. Lint blocks Base UI, Radix, cmdk, lucide and any app code.
- **Comments.** Write them only for a browser quirk, an accessibility rule or a trade-off, in one or two lines. No JSDoc.

New token? Tier 2 goes in `packages/ui/src/styles/semantic.css` (declared on the scope selectors already there), plus an alias in `theme.css` if a utility needs it. Brand colours change only in `design/scripts/build-assets.mjs`, then run `node design/scripts/build-assets.mjs`.

## 4. Test it

Put the test next to the file: `<name>.test.tsx`, starting with `// @vitest-environment jsdom`, using Testing Library.

- Render it inside `<div data-hk-scope="" data-hk-theme="light">`.
- Query by role and accessible name. That doubles as the check that it can be named.
- Cover keyboard behaviour (Tab, arrows, Enter, Space, Escape) as described on the UI SDK page, controlled and uncontrolled use, disabled, and that a caller's `className` still applies.
- Follow the `ui-sdk` skill's `references/testing.md`.
- jsdom can't check colour, top-layer stacking or transitions. Note what needs a real-browser check. From roadmap phase 1, add the gallery entry and browser test.

## 5. Finish

Run these, and report each command with its exit code:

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

Then check the result against "Definition of done for a component" in `design/SYSTEM.md`, and say plainly what you could not verify: colour contrast in a real browser, light and dark, and both densities.
