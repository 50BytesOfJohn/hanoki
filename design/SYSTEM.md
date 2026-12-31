# Hanoki design system · architecture

How the new interface is built and how it replaces the old one, a piece at a time. Read this before writing UI code. Brand rules (logo, colour roles, voice) are in [GUIDELINES.md](GUIDELINES.md); the order of work is in [ROADMAP.md](ROADMAP.md).

## Principles

1. **The writing is the colour.** The interface is ink and paper. One accent, sage, marks what is yours: the current branch, kept versions. Red is for danger only.
2. **Calm by default, power on demand.** Comfortable spacing for writing; compact density only where people scan or edit many things (inspectors, workflow panels).
3. **Behaviour comes from UI SDK, never from hand-rolled ARIA.** Keyboard, focus, selection, popups and screen reader support come from tested behaviours.
4. **Every control has a name.** People with screen readers and Hanoki's own future assistant find controls the same way.
5. **Built to be replaced in pieces.** The old interface keeps working until each surface is moved, and nothing in the new system depends on the old one.

## Where things live

| Path                          | What                                                                         | Rule                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `design/`                     | Brand source and docs: assets, generator, guidelines, this file              | Generated files are rebuilt by `design/scripts/build-assets.mjs`, never edited |
| `packages/ui/`                | `@hanoki/ui`, the design system code: tokens, styles, components, primitives | Imports UI SDK and generic helpers only, never app code or legacy UI libraries |
| `src/renderer/features/*`     | Product UI (chat, notes, workflows, settings)                                | Compose `@hanoki/ui`; product logic and state stay here                        |
| `src/renderer/components/ui/` | **Legacy** shadcn / Base UI components                                       | Frozen: bug fixes only, no new components or features                          |
| `src/renderer/index.css`      | **Legacy** "Sumi & Hinoki" theme, plus the `@hanoki/ui` import               | Don't add new tokens here                                                      |
| `.agents/skills/`             | Agent skills (symlinked into `.claude/skills/`)                              | See [Skills](#skills)                                                          |

### Where to create something new

| You need…                                                                        | Put it in                                                                                               |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| A brand colour change                                                            | `design/scripts/build-assets.mjs` (`COLORS`), then rebuild                                              |
| A derived token (state colour, radius, motion, density, type)                    | `packages/ui/src/styles/semantic.css`, plus a Tailwind alias in `theme.css` if utilities need it        |
| A generic control (button, field, menu, dialog, tabs…)                           | `packages/ui/src/components/<name>.tsx`, wrapping the matching UI SDK component                         |
| An interaction UI SDK doesn't ship                                               | `packages/ui/src/primitives/<name>.ts` with `definePrimitive`, rendered by a component in `components/` |
| A Hanoki-specific composition used by one feature (e.g. the branch rail in chat) | `src/renderer/features/<feature>/`, built from `@hanoki/ui`                                             |
| The same composition used by a second feature                                    | Promote it into `packages/ui/src/patterns/` (create the folder then)                                    |

Import components by entry: `import { Button } from "@hanoki/ui/components/button"`. There is no barrel file, so each screen only loads what it uses.

## Building a surface

How to turn a decided design into app code at the quality this system expects. The rest of this file says what to use; this says how to work.

**Start from the drawing, not the summary.** Read the surface's section in [DECISIONS.md](DECISIONS.md), then open its `exploration/*.html` page and click through every state tab (empty, queue, paused, open, folded…). The tables summarise; the drawings hold what they leave out, such as the thinking level being its own button or the queue sitting inside the composer. A decision often points at another round ("the same list as the picker"): read that one too. Measure the drawing in a browser when sizes matter.

**Screens use components with modifiers, not their own look.** Feature code chooses components and their props (`variant`, `size`, `current`, `selected`, `frame`) and lays them out. Colour, ground, radius, border and type size belong to `@hanoki/ui`. When a screen needs a look a component lacks, add a modifier to the component and use it, rather than styling it from the feature. Layout in features is fine: grid, flex, gap, width, margins, and `Stack` and `Spacer` for spacing. A colour class on a component (`text-hk-muted` on a ghost `Button`) loses to its variant's own selector; pick the variant that has the look (`toggle` is muted at rest) instead of overriding.

**One component per idea, shared where the design repeats it.** When two places show the same thing (the thinking levels in the composer and beside the picker), they share one component, so they can't drift. Promote it into `@hanoki/ui` when it's generic; keep it in the feature when it's product-specific.

**What isn't designed.** Leave it as it is, even if it looks out of place, or give it the simplest design that works, built from existing components. Don't draw a decided control the app can't support yet (a trash, Send without a reply): leave it out and list it under Applied early. Never invent a design for something a round explicitly left open.

**When something fights you, step back.** If a library behaves unexpectedly, reread its docs and reconsider the approach instead of layering workarounds. The final code should be the smallest that does the job. Known traps:

- Don't compose a legacy trigger with a UI SDK one through `render` (a legacy `TooltipTrigger` inside a `PopoverTrigger`): the popup silently never opens. Move the whole control to `@hanoki/ui`.
- A popup's first focus is set with `initialFocus` on its content, not `autoFocus` inside it.
- `@hanoki/ui` edits that don't show up in the running app mean Vite is serving a second copy: the aliases in `vite.renderer.config.mts` must point at `packages/ui/src`.
- A question that removes the thing it's about closes first, then removes it: `AlertDialogClose value="confirm"`, and the work in the `AlertDialog`'s `onOpenChange` when `returnValue` is `"confirm"`. With the work in `action`, its page can go while the question is still open, and the dialog below stays stepped back.

**Check it in the running app.** Compare each state with its drawing, in the app the user runs (`pnpm start`). The app opens on the user's real data: don't send messages, change settings or delete anything to test; say what you couldn't try instead. Popups render in the top layer, which background accessibility clicks can't reach; driving them needs full-screen control.

## Tokens

Three tiers. Each tier only references the one before it.

| Tier         | File                                                | Contents                                                                                                                                                                  |
| ------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Brand     | `packages/ui/src/styles/brand.gen.css` (generated)  | `--hk-bg`, `--hk-panel`, `--hk-surface`, `--hk-line`, `--hk-ink`, `--hk-muted`, `--hk-primary`, `--hk-accent`, `--hk-success`, `--hk-warn`, `--hk-danger`, light and dark |
| 2. Semantic  | `packages/ui/src/styles/semantic.css`               | Derived states (`--hk-hover`, `--hk-active`, `--hk-accent-soft`, `--hk-ring`, `--hk-on-primary`, `--hk-scrim`), type, radius, motion, density                             |
| 3. Component | Inside a component, only when it needs its own knob | e.g. `--hk-dialog-width`, always defined from tier 2                                                                                                                      |

Tailwind utilities for tiers 1 and 2 are defined in `theme.css` under the `hk-` namespace: `bg-hk-bg`, `bg-hk-panel`, `bg-hk-surface`, `text-hk-ink`, `text-hk-muted`, `border-hk-line`, `ring-hk-ring`, `font-hk-ui`, `rounded-hk-md`, `ease-hk`. They're declared with `@theme inline`, so every utility reads the variable where it's used and follows scoped themes. Legacy utilities (`bg-background`, `text-primary`…) are untouched.

Rules:

- Components use `hk-*` utilities or `var(--hk-*)`. No hex, rgb or oklch values, and no arbitrary colour brackets like `bg-[#fff]`, outside the token files.
- `accent` is for shapes and markers, never running text (it's 4.1:1 on light paper). Sage-coloured text uses `success`.
- Text needs 4.5:1 against its background. Icons and chevrons that identify a control, and focus rings, need 3:1 (the 55% ring is about 5:1 on dark `panel`). Check in a real browser; jsdom can't see colour.
- Grounds are not edges. Hover, resting fields and the on or open ground (6–10% ink, about 1.15–1.3:1 on dark `panel`) stay soft on purpose; the text, icon or chevron on them identifies the control. A state that matters (on, open, selected, checked) never relies on its ground alone: pair it with a second signal, the text going to full ink or a tick in a popup, and set `aria-current`, `aria-selected` or `aria-checked`.
- Semantic tokens are declared on every scope, not just `:root`, because a custom property resolves where it's declared. That's what lets a light island inside a dark window derive its own hover and ring colours.

## Theming and density

The contract is three attributes, plus `data-hk-canvas` for what is behind the controls. Any element can carry them, and they nest.

| Attribute         | Values                             | Effect                                                                                                                                                                                 |
| ----------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-hk-scope`   | present                            | Applies the Hanoki canvas: background, ink, UI font. Marks a surface as migrated                                                                                                       |
| `data-hk-theme`   | `light` · `dark` · `system`        | Sets the tier 1 and tier 2 tokens and the native `color-scheme` for that subtree                                                                                                       |
| `data-hk-density` | `compact` (default is comfortable) | Compact: controls 28 px, rows 26 px, the decided window frame (sidebars, rails, menus, tabs). Comfortable: controls 36 px, rows 32 px, for the page (forms, dialogs); not designed yet |
| `data-hk-canvas`  | `solid` (default) · `clear`        | Clear: an image or the desktop shows through, so fields and secondary buttons turn to glass. Pages, dialogs and popovers set `solid` themselves                                        |

The person's tint is separate: `data-hk-tint` sits on the root only, set by `features/appearance/theme.ts`, and recolours every dark scope. The switch follows it in light too (`--hk-switch-*`). A new dark ground needs a line in the Tinted theme block of `semantic.css`.

- Never use `data-theme` or the `.dark` class for the new system. The legacy CSS styles every `[data-theme]` element and forces `color-scheme: dark` on it.
- `:root` carries the `--hk-*` variables (following the OS) but no `color-scheme`, so the legacy app's native scrollbars and controls are unaffected until the shell migrates.
- When the app shell migrates, the user's choice (light, dark or system) is stored in settings and mirrored to Electron's `nativeTheme.themeSource`, so window chrome and web content agree.

## Spacing and alignment

The standard for sidebars, panels, menus and anything else built from fields and rows. It was settled in the This chat round (`exploration/this-chat-round2.html`, Spacing check tab) and applies to every new surface. Until spacing tokens exist, these numbers are the reference.

| Rule             | Measure                                                                                                                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text edge        | **20 px** from the panel's edge: the title, labels, field values, the icons of rows and lists. One edge, so the eye runs down one line                                           |
| Name edge        | **44 px**: names and list text, after a 16 px icon column and 8 px (20 + 16 + 8). A filter's word sits here too                                                                  |
| Ground edge      | **6 px**: every field, row, hover and block sits 6 px in from the panel's edge, and its inner start is 14 px, so its text lands on the 20 px edge                                |
| Inside a group   | **4 px** between things that are one setting (model and thinking; a prompt and its saved-prompt select)                                                                          |
| Between groups   | **16 px**. Never the same gap inside and between groups: that is what makes a panel look crowded                                                                                 |
| Labels           | 12 px, muted, above their control with 6 px to it; a 24 px line. Leave the label out when the value says what it is (“High” under a model)                                       |
| Controls         | Full width in a panel, no label column beside them. Fields 28 px, 7 px radius, value at the text edge, chevrons at the right. Menus open under the field, at least as wide as it |
| Rows and headers | Rows 26 px, 7 px radius. Panel and page heads 36 px (`--hk-head-h`), a panel's title on the text edge. List text 12.5 px on 18 px lines                                          |
| Grid             | Every measure on 4 px, except the 6 px ground edge                                                                                                                               |
| Type             | Hierarchy by size and colour only: 12 px muted labels, 12.5–13 px values in ink. No bold labels, no dividers between groups; the gap separates                                   |
| Grounds          | Ink over the panel: 4.5% island, 6% resting field and row hover, 9% field hover, 10% on or open, 15% strong. A resting control never takes 10%, which means “this one is on”     |

Check alignment by measuring in a real browser (`getBoundingClientRect` against the panel's left edge), not by eye: thin glyphs such as chevrons look inset even when they're on the edge, and they stay in their column.

## Cascade layers

`src/renderer/index.css` begins with `@layer ui-sdk;`, before `@import "tailwindcss"`. The compiled order is `ui-sdk → theme → base → components → utilities`. UI SDK's own runtime CSS (keeping closed popups hidden, removing native popover chrome) therefore loses to everything we write. Brand tokens sit in `theme`. The `[data-hk-scope]` canvas sits in `base`. Component styles use utilities.

Never import `@ui-sdk/core/web.css`. Our components are the look.

## UI SDK

- **Version.** `@ui-sdk/react` and `@ui-sdk/core` are pinned to the exact same version in `packages/ui/package.json` (currently `0.1.0-beta.26`). The library is in beta and ships almost daily. Upgrade both together in a dedicated change: read the changelog, update the pin, run the full test suite and look at the gallery.
- **Release age.** The pnpm minimum-release-age policy stays on. Pin a version old enough to pass it; don't add exclusions.
- **Boundary.** `@ui-sdk/*` is imported only inside `packages/ui`. oxlint enforces this (`no-restricted-imports` in `.oxlintrc.json`), along with the reverse rule: `packages/ui` may not import Base UI, Radix, cmdk, lucide or any app code.
- **Docs.** Read the installed docs, which match the pinned version. Start with `node_modules/@ui-sdk/react/docs/llms.txt`, then only the pages you need, such as `docs/components/select.md`. For custom primitives, search `docs/core.md` by heading and read `docs/rendering.md`. The `ui-sdk` skill walks through this.
- **Shipped first.** If UI SDK ships it, wrap it; don't rebuild it. Components worth knowing for Hanoki: Trigger Menu (`@` and `/` at the caret), Token Input (text with file, person and tag chips), Tree (notes, chapters), Command, Resizable, Timeline, Toast, Drawer.
- **Custom primitives** (`definePrimitive` + `createParts`) only for interactions UI SDK doesn't ship and Hanoki needs, such as a branch rail or margin notes. They go in `primitives/`.

### Wrapping a component

- Mirror UI SDK's part names and nesting (`Dialog`, `DialogTrigger`, `DialogContent`, `DialogTitle`), so its docs stay useful.
- Style through `data-slot` and state attributes (`data-open`, `data-pressed`, `data-disabled`, `data-starting-style`, `data-ending-style`) and the CSS variables a part exposes (`--anchor-width`, `--transform-origin`). Never style generated ids.
- Keep UI SDK's props intact: `className` and `style` can be functions of state, `render` changes the element, `ref` passes through. Merge our classes with `cn`, without losing function forms.
- Variants: a `data-variant` / `data-size` attribute plus styles for simple cases. Use `cva` only for real variant × size matrices.
- Accessible names: label parts (`FieldLabel`, `DialogTitle`) or `aria-label`. A wrapper never drops them.
- Icons: Hugeicons (`@hugeicons/react`), the set the app already uses. Decorative icons get `aria-hidden`.
- Motion: `--hk-motion-*` and `ease-hk`. Exit animations go on `data-ending-style`. Respect `prefers-reduced-motion`.

## Overlays

UI SDK popups (dialog, popover, menu, select, tooltip) use the browser's top layer and render in place, with no portals. They inherit the theme and density of the scope they're written in, and they always stack above anything positioned with `z-index`, including legacy Base UI portals.

- One overlay system per surface. Don't open a new-system popup over a legacy modal, or the reverse.
- App-wide overlays (toasts, command palette, global dialogs) move together, as one migration step.
- Keep popups outside clickable cards and links: their events bubble through the surrounding DOM.

## Content Security Policy

The renderer sets no CSP today, so UI SDK adds its small runtime stylesheet freely. If a CSP is introduced, follow UI SDK's guidance (`docs/styling-and-animation.md`, "Content Security Policy"): add `<meta property="csp-nonce">`, or let it fall back to constructed stylesheets. Then verify a packaged build.

## Coexistence and migration

1. New UI imports only from `@hanoki/ui`. Legacy `components/ui` is frozen.
2. Migrate whole surfaces, not single controls. A migrated surface is wrapped in `data-hk-scope` and contains no legacy components.
3. Each migration ships behind a flag that defaults to off, with the old and new paths reading the same feature state. Flip the default only after the surface passes its checks (ROADMAP).
4. Product state (drafts, branches, scroll position, IME composition) stays in feature code, so swapping the view can't lose it.
5. Legacy code is deleted only when an import search finds no remaining consumers. That includes `components/ui`, the legacy block of `index.css`, `@base-ui/react`, `cmdk`, `lucide-react`, `tailwind.config.js`, `components.json` and the root `DESIGN.md`.

### Applied early (December 2026)

The decided designs went in ahead of the phase order, so the app can be judged as a whole while the rest is designed. What changed from the plan above, and why:

- **No flag.** The window frame, library, activity, This chat, the page card and the composer's look replaced the old ones directly. Two paths would have doubled every fix while the design still moves.
- **Partly migrated surfaces.** Inside the page, legacy parts still run: the right-click quick menu on the composer's model, the model library (Manage models), the workflow pane's model popover, the composer's editor, markdown, terminal and workflow panes. They sit inside the new `data-hk-scope` until each gets its design round. The message bars, the + and send menus, the page header and the right-click menus for text and messages are on `@hanoki/ui`.
- **The shell** lives in `src/renderer/features/shell/`: `AppShell` (the grid: rails, sidebars, page, status bar), `LeftRail`, `RightRail` and `shell-store` (sidebars open, search open; ⌘B, ⌥⌘B, ⌘K).
- **Slots, not lifted state.** The This chat sidebar and the status bar read the focused chat pane's live chat context, so the pane renders them and `ShellPortal` puts them in the window's slots (`shell-slots.tsx`). Only the focused pane does.
- **The twig** is computed by `getTwig` (`features/chat/chat-tree-twig.ts`) from the visible rows and the library snapshot's parent links, and drawn with `RowTwig` pieces, grey, curving into the open item. The open row takes `Row current` (a 4% ink ground, `--hk-current`); there is no seal (DECISIONS.md, The open item, round 3). Activity lists every item type with the remembered type filter; leaves, news and "seen" wait for data the app doesn't keep yet.
- **The model picker** is `Command` (new in `@hanoki/ui`) inside `PopoverContent frame`. `frame` puts the list on `surface` through `--hk-command-page`; Search still uses `pop`. `CommandItem mark="ground"` marks the model in use without a tick. Rows (`ModelPickerItem`) are memoized and drawn 60 at a time. Thinking is a word on each row that opens a `Menu` of levels beside the picker. Arrow keys move through the grid one tile at a time. Details shows the context size only: prices and release dates aren't in the app's model data yet.
- **New tab** is `NewTabPage` (`features/new-tab/`), a pane with `itemType: "new"` and no library item; its `itemId` (`new:…`) names its draft in `chatDrafts`. Open it with `openNewTab()`, never by creating a chat. What is made there takes the pane through `fillNewTab`; the first message goes through the chat's queue, which `history-loading` holds until the chat is ready. Its composer shares `ModelPicker` and `ComposerPlusMenu` with the chat's. `NewTabSidebar` fills the right sidebar with the chat's own fields; what is set waits in `new-tab-settings-store` until the chat is made.
- **The composer** is `Sheet` (new in `@hanoki/ui`): the queue sits inside it at the top (`SheetQueue`, `SheetQueueItem`), then the editor, then `SheetBar`. ⌥↵ continues the last reply; Send without a reply (⌥⇧↵) waits for an API.
- **Files and photos** (`@hanoki/ui/components/attachments`, `features/chat/attachments/`). `Attachments` sits in the Sheet between the queue and the editor; `AttachmentLine` is the "With …" line above a sent message; `DropOverlay` covers the page a file would be added to. Unsent files are kept beside the text in `chatDraftAttachments`. The main process keeps one copy per content hash under `attachments/`, reads the text out of documents once, and decides per model what goes as it is and what goes as text (`src/main-process/attachments/`). A line under the files says when the chosen model can't see pictures or open a scanned PDF; that line isn't drawn in the round. Notes are still added as mentions, not dropped.
- **Shown media** is what the assistant puts in a reply with the `showMedia` tool: file paths or web links, sorted out by the app (`src/main-process/media/`). `ShownMediaBlock` (`features/chat/media/`) draws finished calls in the reply itself, not among its steps, and calls in a row as one: pictures and videos as a `MediaAlbum`, a lone video as a `VideoPlayer`, sound as an `AudioPlayer`, the rest as `MediaFile` rows. A click opens `MediaViewer` in a large dialog. Pictures are copied like attachments; videos and sound play from where they are, through `hanoki-file://media/`. Paths come from a model, so only known media and PDFs open in their app; anything else is shown in its folder. A right click on any of them, or in the viewer, leads to the source (`ShownMediaMenu`): Open and Show in Finder for a file, Open in browser for a link, and copying the path or link. One menu serves a whole block through `ShownMediaArea`. Except for the player, it has no design round of its own yet.
- **Sound** has one player, `AudioPlayer` (Moonlit, `DECISIONS.md`, Music player), in chats and in notes. The feature gives it the song and the items of its More menu (`menu`). It runs on a plain `<audio>`; only `VideoPlayer` uses Media Chrome. What moves is placed on the elements by one timer, never through React state, and the timer runs only while the song plays in view: keep it so when you change it. `playAlone` pauses the last sound or video when another starts.
- **Notes** (`features/markdown/`, `MarkdownEditor` in `note-editor.tsx`) are drawn by `hk-prose` (`packages/ui/src/styles/prose.css`), the one style for a written page; blocks the app draws mark their parts with `data-prose`. Tiptap keeps the text, `@hanoki/ui` the controls: `CaretMenu` for “/” and “[[”, `Toolbar` for what floats over a selection, a link or a table. A note is stored as Markdown, so a block may only be added with a Markdown form that reads back the same (`note-markdown.test.ts`). Callouts and toggles are Obsidian's `> [!note]`; pictures and files are in the attachments store and are copied beside the note on export. ⌘F finds in the open note in all three views (`note-find.ts`, `note-find-bar.tsx`), forgiving case and accents; it has no design round yet. The pane around the editor is still legacy.
- **One model picker, two openers.** The composer's word and This chat's Model field (`SelectButton`) open the same picker through `useModelPickerOpen`. Thinking moved out of the composer into This chat's select.
- **Chat settings** is the right sidebar's last panel (`ChatSettingsSidebar`), with its own rail button under Workflows (⇧⌘S); `shell-store` remembers which panel is showing. It holds the system prompt (the same field as This chat's), temperature and export, and replaces the old Chat settings page. Temperature is a select of tenths up to the model's limit until number fields get their round.
- **Notifications** are `toast()` from `@hanoki/ui/components/toast`, called from anywhere (DECISIONS.md, Notifications). Give it a type, a title, details and an `action`; it picks the icon and how long it stays, so callers set no times. `AppShell` mounts the one `ToastRegion` and places it at the page's corner. `showNoteCreated` (`features/markdown/note-created-toast.ts`) is the new note's, with its Undo.
- **Going to a message** has one path, `requestMessageReveal` (`features/chat/message-reveal.ts`): Messages, Pinned, Files, the map and Search all use it. The chat answers by switching branch if needed, waiting for the page to settle, then centring the message (one taller than the page starts at its first line) and lighting it with `message-glow.ts`: soft ink around a reply, a brighter ground in your bubble's own shape. Don't scroll to messages by hand: while the page grows, the chat puts back its own position. While a reply is written it stays on its branch and a toast says so.
- **Pinned** is the right sidebar's second panel (`PinnedSidebar`), with a pin button in the rail under This chat. It moved out of This chat and replaces the old Pinned page and its `/chat/pinned-branches` view; panes saved on that view open the chat. Rows are `Row multiline` with the sage pin and a 3-line `RowLabel`. A pin already on your branch only scrolls to its message: switching would move to the newest leaf under it. Unpinning stays on the message's pin: a row action waits for a design.
- **Files** is the right sidebar's panel for the files on a chat's messages (`FilesSidebar`, `features/chat/attachments/files-sidebar.tsx`), with its own rail button under Pinned. One `Row` a file, newest first and each file once (`collectChatFiles`): a small picture for a photo, else the type's icon. A click opens the file, + (`RowAction`) puts it on the message being written, and the right-click menu adds Go to message. The branch toggle in the header lists every branch; files that are only on another one end in a branch icon. It reads file parts of any role, so files a model makes will show once replies carry them. It has no design round of its own yet.
- **Tools and MCP** is the right sidebar's panel for what a chat's model may use (`ToolsSidebar`, `features/chat/tools-sidebar.tsx`), with its own rail button under Files. A `PanelRow` with a `Switch` for each tool, then approvals: the same choices as Tools in the composer's + menu, from one list (`chat-tools.ts`). A new tab shows the same `ToolsFields`. MCP servers follow with a `Switch` each, off until the chat turns one on. It has no design round of its own yet.
- **MCP servers** are a group in Settings › Tools and MCP (`McpServersGroup`, `features/settings/mcp-server-section.tsx`), a `SettingsLink` for each. Adding one (`tools/new`) and a server's own page (`tools/<id>`) replace the section with a way back (DECISIONS.md, Settings · the container). Built from existing components; they have no design round of their own yet.
- **Marketplace** is a section in Settings (`MarketplaceSection`, `features/settings/marketplace-section.tsx`): a search, a category select and a `SettingsLink size="l"` for each plugin. A plugin's page (`marketplace/<id>`) replaces the section with a way back, and adds its MCP server with the same sign-in as Tools and MCP (`mcp-sign-in.tsx`). A server added there keeps the plugin's and component's ids, so it shows its picture and links back. The main process keeps the catalog on disk for an hour, then downloads it again and falls back to the old copy; pictures come only from hanoki.app and stay in Chromium's own cache. Searching settings finds plugins by name in the saved copy, without going online. It has no design round of its own yet.
- **Workflows** is the right sidebar's fifth panel (`WorkflowsSidebar`, `features/workflow/workflows-sidebar.tsx`), with its own rail button under Tools and MCP. It replaces the floating workflow card beside the chat. At the top a `PanelRow` “Run through a workflow” with its `Switch`, and the `Select` of the workspace's workflows under it (DECISIONS.md, Switch · round 1); picking a workflow turns it on, a new one doesn't; then each step as a label, its model for this chat (a `SelectButton` opening the composer's picker under the Workflow's and Chat's model defaults) and a note on how it's set up; then Edit workflow and New workflow. Off clears the chat's `workflowId`; the pick is remembered per chat in the renderer (`chat-workflow-store.ts`), so switching on brings it back. While a workflow runs, This chat shows only its name (opening Workflows) and the switch. `PanelNote tone="warn"` says why a workflow can't run. Workflows has no design round of its own yet; its top follows the switch round.
- **Backlinks** is one of a note's two panels in the right sidebar, next to Refine (`BacklinksSidebar`, `features/markdown/backlinks-sidebar.tsx`), with its own rail button. It replaces the section under the editor. Rows are `Row multiline` with the title and two lines around the link; a click opens that note beside. `right-sidebar.ts` decides whose panels show: the focused pane's, or, when that is a terminal or workflow, the first pane in the split that has some.
- **Refine** changes a whole note in one click (`RefineSidebar`, `features/markdown/refine-sidebar.tsx`), with its own rail button above Backlinks. Not drawn in a round: model and thinking on top, then a button for each preset, the built-in ones first and the person's own under them. The button that was pressed says what it is doing and holds Stop (`Button busyLabel`); a notification then says what came of it, with Undo while the note is unchanged. The reply lands at the end as one undoable edit, and never on a note that changed in the meantime. `NoteSidebarSlot` picks the panel; the choice is kept for all notes. People's own presets are made in Settings, Refine, which the panel links to.
- **A note's status bar** (`NoteStatusSlot`, `features/markdown/note-status.tsx`) shows lines and words, and a popover (`PopoverFacts`) with the rest. `getNoteCounts` is one cheap pass over the source, run 300 ms after typing pauses and only for the focused note; `getNoteStats` parses the Markdown, so it runs only while the popover is open.
- **A note's view** (Preview, Rich text, Markdown) is one word in the status bar, before the lines and words, naming the view in use and opening a `Menu` of the three (`NoteViewMenu`, `features/markdown/note-view-menu.tsx`). The title's menu offers the same choices in a View submenu (`NoteViewSubmenu`). It left the page header, which was getting crowded. Each pane still keeps its own view: the status bar shows and changes the focused pane's, a title's menu its own pane's.
- **The mascot** (`features/mascot/`) walks the status bar in the room its text leaves; off by default, in Settings › Appearance. It has no design round. A mascot is only data (`types.ts`: poses, a walk, acts and their weights), so a new one is a file in `mascots/` listed in `registry.ts`. `behaviour.ts` decides what it does next, one timer per frame; it stops while the window is hidden and stands still under reduced motion. Its colours mix the decorative `--hk-icon-*` tokens.
- **Right-click menus.** `TextContextMenu` (the whole app: editing commands, a selection) and `MessageContextMenu` share `useTextContextMenu`; a message's menu is the selection menu on selected text and the editing menu while it's edited. An area with its own menu handles its right-clicks, and the app's menu stands aside. Items the app can't do yet aren't drawn (Branch from here, Open as a note, Other language…, Translate the whole chat, Quote in reply, Ask in a side chat, Add to scratch note); Show in Graph, Collapse and Write again with a workflow stay, undesigned. Translate keeps one level, so picking a model is "Translate again with a model…" on the language shown. The picked row's blink is not in yet. The More menu still holds only the less used items.
- **Dialogs** are `Dialog` (M and L) and `AlertDialog` (S), sharing `lib/dialog.ts`: the size, Pop and Step back (DECISIONS.md, Dialogs). A dialog or alert dialog written inside another's content joins its stack.
- **Search** (⌘K) is `SearchDialog` (`features/search/`), mounted in `AppShell`, so it also works with the sidebar closed (DECISIONS.md, Search). `Command` on a `DialogContent size="command" ground="frame"`; `CommandBar` holds the filters and `CommandMatch` marks the letters found. `search-data.ts` turns the library snapshot into entries and ranks them with `lib/fuzzy-search.ts`, the model picker's index. The query isn't deferred, so Enter always opens the best match for what is typed. Rows are drawn 60 at a time. **Inside text** is opt-in: `use-text-matches.ts` asks the main process (`main-process/search/`), which reads an FTS5 index. Triggers on `messages` and `items` keep the index current, so a migration that rebuilds either table must create them again (see `searchTexts` in `db/schema.ts`). A found message is shown with `requestMessageReveal`.
- **The chat map** is `ChatMapDialog` (`features/chat/modules/graph/`), a large dialog mounted with This chat's slots and opened from “Open map” in This chat's Tools section or ⇧⌘G (`useChatMapOpen`). The canvas is still React Flow, restyled with `hk-*` tokens and no legacy cards (`ChatGraphNodeView`: 16 px radius, your messages on the raised ground, your branch in sage with the newest message outlined, other branches muted); the map's own round may still redraw it. The `/chat/graph` pane view and route are gone.
- **Code blocks** in replies are `CodeBlock` (`@hanoki/ui`), rendered through Streamdown's `code` component (`features/chat/chat-code.tsx`), highlighted by Shiki into `--hk-code-*` tokens (DECISIONS.md, Code blocks). The block carries `not-prose` so the reply's typography styles stay out. Workflow output and tool steps still use the legacy look.
- **Tables** in replies and workflow output are `MarkdownTable` (`features/chat/chat-table.tsx`). In the reply they keep Streamdown's look; “Open table” shows one in a large dialog, in place of Streamdown's full-screen view. It has no design round of its own yet.
- **Settings** is `SettingsDialog` (`features/settings/`), a large dialog on the frame's ground with the Stepped navigation (DECISIONS.md, Settings · round 1), mounted in `AppShell` and opened by the rail's button, ⌘, and links. Its address is the `settings` search parameter on `/chat` (`settings-address.ts`); ⌘, opens the last section shown. The `/settings` routes and pages are gone. Sections are built from `SettingsPage`, `SettingsHeader`, `SettingsGroup`, `SettingsRow` and `SettingsMessage` (new in `@hanoki/ui`), and every popup inside is `@hanoki/ui`, because legacy popups would open behind the dialog. So the old radio cards are selects, the provider's Configure modal is groups on its page, and Sumi's models are chosen with the composer's picker, which lists models that are on (the old one could pick any). Search filters every app section's rows in place; workspaces and providers filter by name. A new workspace's name and a new provider's key ask before the dialog closes. Appearance shows the one theme.
- **Reordering a list** is `ReorderList` and `ReorderItem` (`@hanoki/ui`), built on UI SDK's `createReorder`, around rows or menu choices. Workspaces use it in the rail's menu and on their page in Settings (`WorkspacesSection`, rows are `SettingsLink`). How many the rail shows is `railWorkspaceCount` in `shell-store` (DECISIONS.md, Workspace order).
- **Vite aliases `@hanoki/ui/*` to `packages/ui/src`.** Through the workspace link Vite also served a second copy under `node_modules` that edits never refreshed.
- **Not there yet, so not drawn:** a trash (the menus say "Delete…" until it exists), "Send without a reply", "Branch from here", "Open as a note", saved system prompts, the undo line at the sidebar's foot, Pinned above the tree, item-type buttons on the left rail, Side chat and Tools in the right rail.
- **Tailwind sources.** `@hanoki/ui/styles.css` scans `components/`, `primitives/` and `lib/` (shared class strings live in `lib/`).
- **Hugeicons** resolve from the root `node_modules`; adding them to `packages/ui/package.json` made pnpm re-resolve unrelated `latest` ranges, so it waits for a lockfile clean-up.

## Definition of done for a component

- Wraps a UI SDK component or primitive; no hand-written `role=` for anything UI SDK ships.
- Uses `hk-*` tokens only. Checked in light, dark, comfortable and compact.
- Visible focus ring (`--hk-ring`), disabled and loading states where relevant, reduced motion respected.
- Accessible name required or forwarded; keyboard behaviour matches the UI SDK docs page.
- Tests: behaviour in Vitest. From phase 1, also browser tests with axe and a gallery entry with screenshots.
- A short usage note at the top of the file, or in the component's gallery entry.

## Testing

- **Now:** Vitest + Testing Library (jsdom) for behaviour. `packages/ui/src/lib/foundation.test.tsx` proves the package, UI SDK and the token utilities work together.
- **Phase 1:** a dev-only gallery route (`/_dev/ui`, excluded from production builds) that shows every component in both themes and densities; Vitest browser mode with axe for focus, keyboard and contrast; Playwright screenshots of the gallery. jsdom can't test the top layer, anchor positioning or transitions, so popups are tested in a real browser.

## Skills

| Skill                                   | Use it for                                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `ui-sdk` (upstream, vercel-labs/ui)     | Anything that touches UI SDK: choosing components, building primitives, agent-readiness, tests |
| `hanoki-ui-component`                   | Creating or changing a component in `@hanoki/ui`                                               |
| `hanoki-ui-review`                      | Reviewing UI changes before they merge                                                         |
| `shadcn`                                | Legacy maintenance only: bug fixes in `src/renderer/components/ui`                             |
| `frontend-design`, `improve-animations` | Visual and motion craft, always within these tokens and rules                                  |

A `hanoki-ui-migration` skill will be written during the first pilot migration (phase 2), once that workflow has actually been exercised.

## Agents inside Hanoki

UI SDK's agent bridge (`createAgent` from `@ui-sdk/react/agent`) lets an assistant read the components on screen and act on them, with permission checks. Hanoki will use it for the personal assistant later. The groundwork is the naming rule above. The bridge itself waits until there's a permission model for what the assistant may read and change (ROADMAP, phase 5).
