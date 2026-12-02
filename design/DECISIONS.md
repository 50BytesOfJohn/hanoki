# How the identity was chosen

A short record of the 2026 rebrand, so later decisions can build on the reasoning rather than repeat it. Claude led the exploration, with critique rounds from Sol 6.2 (via the `codex` CLI) and Gemini 4 Neon (via the `agy` CLI). The founder made every final call.

## Brief

Hanoki is not a coding agent. It is a calm, powerful LLM app for creative writing and everyday personal use: notes, journaling, role-play, book writing and easy workflows. Nothing gets lost, branches included, and any provider works. The brand should feel calm and stress-free, with advanced features that stay easy.

The name: **ha**nashi / hanasu (話, talk), **nō**to (note), **ki** (木, tree). Read as Japanese, it also lands on 葉の木, “tree of leaves”, and a leaf is also a page.

## Round 1 · four directions

Living Notebook (moss, a note-and-speech-bubble with a sprout), Ink & Seal (ink and vermilion, a spine-tree), Crest (木 in a ring), Quiet Leaf (mineral blue).

- Ruled out early: terracotta on cream. It reads as Claude/Anthropic and is a common AI-product default.
- Ruled out early: purple gradients, sparkles, bonsai, torii, chat-bubble-only marks, and developer cues.
- Founder: liked **minimal ink with one accent** (Ink & Seal). The spine looked like an airplane. No crest or ring (a circled 木, ㊍, also means Thursday). Cool palettes are out.

## Round 2 · abstract marks, warm light

Eighteen marks drawn by Claude, Sol and Gemini. Shortlist: Twig & Seal, Seal Branch, Word Leaves, Leaf Ledger, Folio Hinge. Palettes moved toward a low-light desk feeling (Lamplight, Moss & Lamp, Sumi & Shu, Ink & Moss).

- Founder: liked Word Leaves and the seal family. Liked Lamplight and Sumi & Shu, but did not want an all-brown app, so **neutral Sumi grounds** were preferred.

## Round 3 · the missing piece

Both models independently diagnosed the gap: two liked ideas telling different stories, and no designed wordmark or crafted icon. Answer: Leaf Seal (the leaves cut out of the hanko), the **seal as the dot on the i**, crafted macOS icons, and all palettes on neutral Sumi grounds.

- A stamped-edge texture filter was tried and removed: it rendered as jagged, low-quality edges in browsers.

## Round 4 · finalists in green

Founder: Twig & Seal is the favourite, Leaf & Stop a close second, Fraunces for the wordmark. Then: “don't overthink”. Optimising the twig to avoid letter readings (such as ƒ) was costing it its beauty, and the vermilion felt wrong. **Green felt more Hanoki.**

The twig was rebuilt for craft only: one continuous tapered trunk and fine branch tips. Four greens were tested on neutral grounds: Pine, Moss, Sage and Matcha.

## Final decisions (v0.1)

|          | Decision                                    |
| -------- | ------------------------------------------- |
| Mark     | Twig & Seal, fuller version                 |
| Accent   | Sage                                        |
| Grounds  | Sumi: neutral paper and ink, light and dark |
| App icon | Ink tile                                    |
| Wordmark | Fraunces, lowercase, seal as the i-dot      |
| Seal     | On both the mark and the i in the lockup    |
| Red      | Danger only                                 |

## Layout · dark mode, round 2

Four concepts were compared (`exploration/layout-concepts.html`): Two rails, Desk, Folio and Native. Folio and Native looked fine with friendly mock data but struggled with more workspaces, more item types and long lists, so Two rails was taken forward and stress-tested with heavy data (`exploration/layout-round2.html`).

|                   | Decision                                                                                                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layout            | Two rails, two resizable sidebars, page in the middle                                                                                                                                              |
| Left rail         | Sidebar toggle, New (⌘N), Search (⌘K); Library and Activity; up to 4 item types, the rest behind “More types”; tabs-in-sidebar switch; 3 workspaces then “More” below them; settings at the bottom |
| Left sidebar      | Title, view options, + for the type in view, a filter field for the list shown                                                                                                                     |
| Right rail        | This chat (model, system prompt, pinned branches, mini map, stacked), Map, Side chat, Scratch note, Tools, Context, Outline; Sumi at the bottom. New tools add a button, not a section             |
| Tabs              | In the top bar, starting right after the traffic lights. Shrink, then scroll; an “All tabs” list when many are open. Closing the sidebar brings tabs from the sidebar back to the top bar          |
| Sizing            | Top bar 38 px, rails 40 px with 28 px buttons and 16 px icons, rows and tabs 26 px, 13 px text, 6 px gaps, 12 px card radius                                                                       |
| Material          | Solid by default. Translucency, if added, is one opt-in setting (tinted window with lightly frosted cards), never a set of materials                                                               |
| Grounds (dark)    | **Stepped**: window `#0E0D0C`, sidebars `#1A1917`, page `#252321`. Same hue as Sumi, bigger steps so the layers read at a glance                                                                   |
| Borders and shade | Sidebars one step darker than the page. No card borders on solid grounds; a 1 px hairline only on translucent ones                                                                                 |

Moss (a trace of sage) and Hinoki (a touch of wood) were close, but tinted grounds break the rule that the app never turns green or brown, and sage in the grounds weakens the seal. They are candidates for optional themes later. An in-app wallpaper behind the page is a later idea; the layout leaves room for it.

## Open

- Hand-kerning of the outlined wordmark (_ok_, _ki_, seal position).
- Interface and reading typefaces.
- Brand tokens for the Stepped grounds: a third ground for sidebars, and updated dark `bg` and `surface` in the generator.
- Light mode grounds to match Stepped.
- Spacing and radius scale; components and UI patterns.
