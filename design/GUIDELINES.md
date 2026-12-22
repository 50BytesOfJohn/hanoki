# Hanoki brand guidelines · v0.3

## Logo

The logo has two parts: the **mark** (three-lobed bush) and the **wordmark** (lowercase _hanoki_ in Fraunces, with a square seal for the dot on the _i_).

| File                                               | Use                                                                          |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| `brand/logo/lockup.svg`                            | Default. Mark and wordmark together, on light backgrounds                    |
| `brand/logo/lockup-dark.svg`                       | The same on dark backgrounds                                                 |
| `brand/logo/mark.svg`, `mark-dark.svg`             | Where space is square or tight: avatars, title bars, loading states          |
| `brand/logo/mark-small.svg`, `mark-small-dark.svg` | High contrast at 24 px and below                                             |
| `brand/logo/wordmark*.svg`                         | Where the mark already appears nearby, such as a footer next to the app icon |
| `*-mono-ink.svg`, `*-mono-paper.svg`               | One-colour use: print, embossing, single-colour UI                           |

**Colour.** The bush blends pale sage into warm earth with a fine grain. Use `brand/logo/png/mark.png` for the transparent textured mark and the SVGs for smooth gradients or single-colour work. The sage square remains on the wordmark’s _i_.

**Clear space.** Leave at least the wordmark's x-height (the height of the _n_) on every side of the lockup.

**Minimum size.** Lockup: 80 px wide. Mark: 16 px, using `mark-small` at 24 px and below.

**Don't** rotate, outline, add effects, change the seal's shape, place the logo on busy images without a solid ground, or set the name in another typeface.

## App icon

The approved master is `brand/src/bush.png`. Both release and development use the same bush on a dark gradient with sage light at the top left and warm brown at the bottom right. Use the full-bleed version when the platform masks its own corners. The SVGs simplify the grain into smooth gradients.

| File                                    | Use                                                       |
| --------------------------------------- | --------------------------------------------------------- |
| `brand/icon/icon.svg`                   | macOS layout (824 px body on a 1024 canvas)               |
| `brand/icon/icon-small.svg`             | Larger silhouette for small sizes                         |
| `brand/icon/icon-square.svg`            | Full-bleed square for platforms that apply their own mask |
| `brand/icon/hanoki.icns`                | macOS app icon                                            |
| `brand/icon/hanoki.ico`                 | Windows app icon (16–256 px)                              |
| `brand/icon/png/icon-*.png`             | 16, 32, 48, 64, 128, 256, 512, 1024 px                    |
| `brand/icon/favicon.svg`, `favicon.ico` | Web                                                       |

## Colour

Grounds, surfaces and text are neutral paper and ink by default. People can tint the grounds ([Theme colour](DECISIONS.md#theme-colour)); text, sage and red never change. **Sage marks what is yours**: the current branch, kept versions and success. The seal belongs to the logo only; the interface never draws it (DECISIONS.md, The open item, round 3). **Red is used only for danger.** Everything else is ink at different strengths.

| Token     | Light     | Dark      | Use                                                                 |
| --------- | --------- | --------- | ------------------------------------------------------------------- |
| `bg`      | `#F6F5F1` | `#0F0F0F` | Window frame in light mode, until light mode gets its round         |
| `panel`   | `#F9F8F5` | `#0F0F0F` | Dark window frame: top bar, rails, sidebars, status bar             |
| `surface` | `#FDFCFA` | `#171717` | The page: editor, chat, cards                                       |
| `pop`     | `#FFFFFF` | `#272727` | Menus and dialogs                                                   |
| `line`    | `#E0DDD6` | `#2F2F2F` | Borders and dividers                                                |
| `ink`     | `#1D1C1A` | `#E6E4DF` | Body text                                                           |
| `muted`   | `#605D57` | `#B6B4AF` | Secondary text                                                      |
| `primary` | `#1D1C1A` | `#E6E4DF` | Main buttons                                                        |
| `accent`  | `#5E7F62` | `#B6C7A3` | The logo's seal, current branch. Shapes and marks, not running text |
| `success` | `#4F6E53` | `#B6C7A3` | Kept, saved, done. Use this for sage-coloured text                  |
| `warn`    | `#7A5A00` | `#E0BE82` | Warnings                                                            |
| `danger`  | `#B0352B` | `#FFAEA3` | Delete and errors only                                              |

In dark mode the window and Settings share a fine grain on near-black. The page is smooth, with messages from you raised to `#252525` and the composer as glass in the page's colour. Dark fields and secondary buttons use a solid `#232323` fill. Sidebars have no ground of their own: they sit on the window frame (`panel`), one step below the page (see [DECISIONS.md](DECISIONS.md#composer--round-2), which amends the “Stepped” grounds of the layout round). Every text colour (`ink`, `muted`, `success`, `warn`, `danger`) meets WCAG AA, 4.5:1 against all three grounds, in both themes. Light `accent` reaches 4.1:1, so it is for shapes, icons and markers, and sage text uses `success`.

In code, use the `hk-*` Tailwind utilities or `var(--hk-*)` from `@hanoki/ui` (see [SYSTEM.md](SYSTEM.md#tokens)); `tokens/colors.json` holds the same values for other tools. Never hard-code a hex value in the app.

## Type

- **Wordmark and occasional display:** Fraunces (SIL Open Font License) at weight 520, SOFT 30, optical size 48, WONK 0, tracking −0.015em. Use the outlined SVGs for the logo; never retype it.
- **Interface and reading text:** the system font: SF Pro on macOS, Segoe UI Variable on Windows, with Inter bundled as the fallback. One family for messages, menus and small text; small text differs by size, colour and tabular figures, not by another font. Token: `--hk-font-ui` (and `--hk-font-prose`, the same stack).
- **Code and raw tool output:** the system monospace, with Geist Mono as the fallback (`--hk-font-mono`).

## Voice, briefly

Calm, plain and warm. Name things the way people recognise them (“kept”, “branch”, “notes”), never by how the system works. No exclamation marks in the interface, and no AI sparkle language.
