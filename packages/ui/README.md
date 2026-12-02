# @hanoki/ui

Hanoki's design system: tokens, styles and components, built on [UI SDK](https://ui-sdk.dev). The architecture and rules are in [design/SYSTEM.md](../../design/SYSTEM.md); this file is the practical part.

```
packages/ui/src/
├── styles/
│   ├── index.css        ← the one entry: import "@hanoki/ui/styles.css"
│   ├── brand.gen.css    ← tier 1 brand tokens (generated, don't edit)
│   ├── semantic.css     ← tier 2 tokens: states, type, radius, motion, density
│   └── theme.css        ← Tailwind hk-* utilities (@theme inline)
├── components/          ← styled wrappers around UI SDK components, one file each
├── primitives/          ← custom behaviours built with definePrimitive
└── lib/                 ← small helpers (cn)
```

## Using it

```css
/* global stylesheet */
@layer ui-sdk;
@import "tailwindcss";
@import "@hanoki/ui/styles.css";
```

```tsx
import { Button } from "@hanoki/ui/components/button";

<section data-hk-scope data-hk-theme="system">
  <Button>Write</Button>
</section>;
```

Each component and primitive has its own entry, and there is no root import.

## Rules

- **Imports in.** UI SDK (`@ui-sdk/*`), React, `cn`, Hugeicons, and `class-variance-authority` when a real variant matrix needs it. Lint blocks the legacy UI libraries and any app code.
- **Imports out.** The app imports `@hanoki/ui/...`, never `@ui-sdk/*` directly.
- **Tokens only.** Use `hk-*` utilities or `var(--hk-*)`, with no raw colours.
- **Docs.** Use the installed UI SDK docs, which match our pin: `node_modules/@ui-sdk/react/docs/llms.txt`.
- **Agent workflow.** Load the `ui-sdk` and `hanoki-ui-component` skills before adding a component.

## Commands

```bash
node design/scripts/build-assets.mjs
```

Rebuilds `brand.gen.css`, after editing brand colours in the generator.

```bash
pnpm exec vitest run packages --root .
```

Runs this package's tests. `pnpm test` runs them together with the app's.

```bash
pnpm run typecheck
```

Covers this package along with the app.
