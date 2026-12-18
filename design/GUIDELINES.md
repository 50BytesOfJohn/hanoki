# Hanoki brand guidelines · v0.1

## Logo

The logo has two parts: the **mark** (twig and seal) and the **wordmark** (lowercase _hanoki_ in Fraunces, with a square seal for the dot on the _i_).

| File                                               | Use                                                                          |
| -------------------------------------------------- | ---------------------------------------------------------------------------- |
| `brand/logo/lockup.svg`                            | Default. Mark and wordmark together, on light backgrounds                    |
| `brand/logo/lockup-dark.svg`                       | The same on dark backgrounds                                                 |
| `brand/logo/mark.svg`, `mark-dark.svg`             | Where space is square or tight: avatars, title bars, loading states          |
| `brand/logo/mark-small.svg`, `mark-small-dark.svg` | 24 px and below. The strokes are heavier so the twig survives                |
| `brand/logo/wordmark*.svg`                         | Where the mark already appears nearby, such as a footer next to the app icon |
| `*-mono-ink.svg`, `*-mono-paper.svg`               | One-colour use: print, embossing, single-colour UI                           |

**The seal.** The sage square appears on the mark and on the _i_, and it is the only colour in the logo. In one-colour versions the seals take the same colour as everything else. Never recolour the twig or the letters in sage.

**Clear space.** Leave at least the wordmark's x-height (the height of the _n_) on every side of the lockup.

**Minimum size.** Lockup: 80 px wide. Mark: 16 px, using `mark-small` at 24 px and below.

**Don't** rotate, outline, add effects, change the seal's shape, place the logo on busy images without a solid ground, or set the name in another typeface.

## App icon

An ink tile with a paper-coloured twig and a sage seal: ink on a night desk.

| File                                    | Use                                                          |
| --------------------------------------- | ------------------------------------------------------------ |
| `brand/icon/icon.svg`                   | Source for macOS (824 px body on a 1024 canvas, with shadow) |
| `brand/icon/icon-small.svg`             | Source for 16 and 32 px (heavier twig)                       |
| `brand/icon/icon-square.svg`            | Full-bleed square for platforms that apply their own mask    |
| `brand/icon/hanoki.icns`                | macOS app icon                                               |
| `brand/icon/hanoki.ico`                 | Windows app icon (16–256 px)                                 |
| `brand/icon/png/icon-*.png`             | 16, 32, 48, 64, 128, 256, 512, 1024 px                       |
| `brand/icon/favicon.svg`, `favicon.ico` | Web                                                          |

## Colour

Grounds, surfaces and text are neutral paper and ink, so the app never turns brown or green. **Sage marks what is yours**: the current branch, kept versions and success. The seal belongs to the logo only; the interface never draws it (DECISIONS.md, The open item, round 3). **Red is used only for danger.** Everything else is ink at different strengths.

| Token     | Light     | Dark      | Use                                                                 |
| --------- | --------- | --------- | ------------------------------------------------------------------- |
| `bg`      | `#F6F5F1` | `#0E0D0C` | Window frame in light mode, until light mode gets its round         |
| `panel`   | `#F9F8F5` | `#1A1917` | Dark window frame: top bar, rails, sidebars, status bar             |
| `surface` | `#FDFCFA` | `#252321` | The page: editor, chat, cards, popovers                             |
| `line`    | `#E0DDD6` | `#34312D` | Borders and dividers                                                |
| `ink`     | `#1D1C1A` | `#ECE9E3` | Body text and the logo                                              |
| `muted`   | `#605D57` | `#A29D95` | Secondary text                                                      |
| `primary` | `#1D1C1A` | `#ECE9E3` | Main buttons                                                        |
| `accent`  | `#5E7F62` | `#A3C3A6` | The logo's seal, current branch. Shapes and marks, not running text |
| `success` | `#4F6E53` | `#A3C3A6` | Kept, saved, done. Use this for sage-coloured text                  |
| `warn`    | `#7A5A00` | `#DCB866` | Warnings                                                            |
| `danger`  | `#B0352B` | `#E8796C` | Delete and errors only                                              |

The page, where you read and write, is always the lightest layer. Sidebars have no ground of their own: they sit on the window frame (`panel`), one step below the page (see [DECISIONS.md](DECISIONS.md#composer--round-2), which amends the “Stepped” grounds of the layout round). Every text colour (`ink`, `muted`, `success`, `warn`, `danger`) meets WCAG AA, 4.5:1 against all three grounds, in both themes. Light `accent` reaches 4.1:1, so it is for shapes, icons and markers, and sage text uses `success`.

In code, use the `hk-*` Tailwind utilities or `var(--hk-*)` from `@hanoki/ui` (see [SYSTEM.md](SYSTEM.md#tokens)); `tokens/colors.json` holds the same values for other tools. Never hard-code a hex value in the app.

## Type

- **Wordmark and occasional display:** Fraunces (SIL Open Font License) at weight 520, SOFT 30, optical size 48, WONK 0, tracking −0.015em. Use the outlined SVGs for the logo; never retype it.
- **Interface and reading text:** the system font: SF Pro on macOS, Segoe UI Variable on Windows, with Inter bundled as the fallback. One family for messages, menus and small text; small text differs by size, colour and tabular figures, not by another font. Token: `--hk-font-ui` (and `--hk-font-prose`, the same stack).
- **Code and raw tool output:** the system monospace, with Geist Mono as the fallback (`--hk-font-mono`).

## Voice, briefly

Calm, plain and warm. Name things the way people recognise them (“kept”, “branch”, “notes”), never by how the system works. No exclamation marks in the interface, and no AI sparkle language.
