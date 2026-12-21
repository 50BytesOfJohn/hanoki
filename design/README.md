# Hanoki design

The home of Hanoki's brand and design system docs. Everything visual starts here: the logo, app icon, colour tokens, and the architecture and roadmap of the new interface. The design system code lives in [`packages/ui`](../packages/ui/README.md) (`@hanoki/ui`).

This folder replaces the earlier identity described in the root `DESIGN.md` and the files in `assets/`.

## The idea in one paragraph

Hanoki is a calm place to write and think with language models: notes, journals, stories, role-play and simple workflows, where nothing you write is ever lost. The name comes from **ha**nashi (話, talk), **nō**to (note) and **ki** (木, tree). The mark is a grainy, three-lobed bush on a dark tile lit by sage and warm brown. Ink and paper carry the interface, and sage is the only accent.

## Structure

```
design/
├── README.md              ← you are here
├── GUIDELINES.md          ← how to use the logo, icon, colour and type
├── DECISIONS.md           ← how the identity was chosen, round by round
├── SYSTEM.md              ← design system architecture: tokens, theming, UI SDK, migration
├── ROADMAP.md             ← phases and exit gates of the redesign
├── brand/
│   ├── logo/              ← mark, wordmark, lockup (light, dark, mono, small)
│   ├── icon/              ← app icon SVGs, PNG sizes, .icns, .ico, favicon
│   └── src/               ← bush.png, media background and Fraunces outlines
├── tokens/
│   └── colors.json        ← colour tokens with roles, light and dark (the CSS is generated
│                            into packages/ui/src/styles/brand.gen.css)
├── scripts/
│   ├── build-assets.mjs   ← single source of truth: writes every SVG and token file
│   ├── export-icons.sh    ← native icons, logo PNGs and web assets
│   └── outline_wordmark.py← re-outlines the wordmark from the Fraunces font
└── exploration/          ← working pages, open in a browser
    ├── brand-studio.html  ← the final brand foundation page
    ├── layout-*.html      ← layout rounds (Two rails)
    ├── chat-round1.html   ← the chat window (bubbles)
    ├── composer-round1.html ← the composer (Sheet) and flat sidebars
    ├── tree-round1.html   ← the library tree: four concepts, with research notes
    ├── dialog-round1.html ← dialogs and nested dialogs, on the chat map
    ├── settings-round1.html ← the settings dialog: frame, navigation, General
    └── type-round1.html   ← reading type comparison (needs fonts/, see below)
```

## Exploration fonts

`type-round1.html` and the Type switch in `chat-round1.html` load the candidate faces from `exploration/fonts/`, which is not committed. To fill it, copy the Latin and Latin Extended `woff2` files from the `@fontsource-variable` packages named in `exploration/type-faces.css`. Without them every face falls back to the system font. Serve the folder over HTTP (for example `python3 -m http.server --directory design/exploration`) so the files load.

## Rebuilding the assets

Never edit the generated SVGs or token files by hand. Change `scripts/build-assets.mjs` and rebuild:

```bash
node design/scripts/build-assets.mjs
```

```bash
design/scripts/export-icons.sh
```

`export-icons.sh` uses ImageMagick 7 and macOS `iconutil` (for ICNS). It also refreshes the packaged assets, renderer mark and web icons, lockups, banners and social preview. The tagline uses Georgia on macOS. Set `BRAND_FONT` to a local serif font path elsewhere.

The wordmark outlines only need regenerating if its type settings change. That step needs `fonttools` and `uharfbuzz` in Python, plus the variable font `Fraunces[SOFT,WONK,opsz,wght].ttf` from [google/fonts](https://github.com/google/fonts/tree/main/ofl/fraunces):

```bash
python design/scripts/outline_wordmark.py path/to/Fraunces.ttf design/brand/src/wordmark.json
```

## Status

| Area                       | State                                              |
| -------------------------- | -------------------------------------------------- |
| Name story, mark, wordmark | Decided (v0.3)                                     |
| App icon                   | Bush on a sage and brown gradient                  |
| Colour                     | Decided: Sumi grounds, Sage accent, light and dark |
| Wordmark type              | Fraunces, outlined. Final hand-kerning still to do |
| Interface type             | Decided: system font, Inter as fallback            |
| Design system foundation   | Done: `packages/ui`, see SYSTEM.md and ROADMAP.md  |
| Layout                     | Decided: Two rails, flat sidebars, rail islands    |
| Chat window                | Decided: bubbles (tool steps still open)           |
| Composer                   | Decided: Sheet, queue inside, status bar           |
| Library tree               | Decided: Twig (one column, grey twig, ink ground)  |
| This chat sidebar          | Decided: selects on top, message list, 20 px edge  |
| Dialogs                    | Decided: S, M, L; window-wide; Pop; Step back      |
| Components, UI patterns    | Next (roadmap phase 1)                             |
