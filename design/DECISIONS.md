# How the identity was chosen

A short record of the 2026 rebrand, so later decisions can build on the reasoning rather than repeat it. Claude led the exploration, with critique rounds from Sol 6.2 (via the `codex` CLI) and Gemini 4 Neon (via the `agy` CLI). The founder made every final call.

## Current identity · Bush

The Dock comparison settled the mark. A single grainy bush sits on a dark tile with sage and brown light at opposite corners. Both development and release use the same artwork. The wordmark uses lowercase Outfit at weight 515 with custom spacing (proposal B). The round dot on the _i_ shares the ink of the letters. This supersedes the earlier Fraunces and square seal decisions. Earlier rounds below document the exploration.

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

|                   | Decision                                                                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layout            | Two rails, two resizable sidebars, page in the middle                                                                                                                                     |
| Left rail         | Sidebar toggle, Search (⌘K); Library and Activity; up to 4 item types, the rest behind “More types”; tabs-in-sidebar switch; 3 workspaces then “More” below them; settings at the bottom  |
| Left sidebar      | Title, view options, then + (a menu of item types) at the end, the same in Library and Activity; a filter field for the list shown                                                        |
| Right rail        | This chat (model, system prompt, pinned branches, mini map, stacked), Map, Side chat, Scratch note, Tools, Context, Outline; Sumi at the bottom. New tools add a button, not a section    |
| Tabs              | In the top bar, starting right after the traffic lights. Shrink, then scroll; an “All tabs” list when many are open. Closing the sidebar brings tabs from the sidebar back to the top bar |
| Sizing            | Top bar 38 px, page and sidebar heads 36 px, rails 40 px with 28 px buttons and 14 px icons, rows and tabs 26 px, 13 px text, 6 px gaps, 12 px card radius                                |
| Material          | Solid by default. Translucency, if added, is one opt-in setting (tinted window with lightly frosted cards), never a set of materials                                                      |
| Grounds (dark)    | **Stepped**: window `#0E0D0C` (`bg`), sidebars `#1A1917` (`panel`), page `#252321` (`surface`). Same hue as Sumi, bigger steps so the layers read at a glance                             |
| Borders and shade | Sidebars one step darker than the page. No card borders on solid grounds; a 1 px hairline only on translucent ones                                                                        |

Moss (a trace of sage) and Hinoki (a touch of wood) were close, but tinted grounds break the rule that the app never turns green or brown, and sage in the grounds weakens what sage marks. They are candidates for optional themes later. An in-app wallpaper behind the page is a later idea; the layout leaves room for it.

## Chat window · round 1

Four ways to set a conversation were drawn on the Two rails layout (`exploration/chat-round1.html`) and tested with everyday chats, tool calls and a workflow, very short and very long messages, deep folder paths and many versions. Manuscript (replies as prose, your messages beside a thin rule) and Outline (your messages as headings) were dropped: a rule reads as a quote and a heading reads as a heading, so people could not tell their own messages from the replies. Script (a name line on every turn) was clearer but monotonous, and your own messages were hard to spot. Bubbles won because they are friendly, like messaging, and show at a glance which message is yours.

|                  | Decision                                                                                                                                                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shape            | Your messages in a soft block on the right (no border); replies full width as plain text. No avatars, no cards around messages                                                                                                      |
| Top bar          | Path, title (rename in place) and the chat menu. No branch picker; branches live on the map and in the right sidebar                                                                                                                |
| Deep paths       | Keep the first and last folder; the middle becomes “…”, which shows the full path on hover and lists the folders on click                                                                                                           |
| Reply bar        | One bar, always in the same place. Left: Copy, Write again, Edit, More, the same on every reply, shown on hover and always on the last reply. Right: versions (‹ 2 of 3 ›), the model only when it differs from the chat’s, the pin |
| Pinned           | The word is “Pinned”, not “Kept”: it is familiar and does not suggest that anything else gets lost. One pin for replies and branches. A sage pin icon in a fixed slot at the right end of the bar, visible once pinned              |
| Your message bar | Edit, Copy, More at the right edge on hover; versions of your wording to their left                                                                                                                                                 |
| Continue         | Once, at the end of the chat, never on a reply, so every reply keeps the same bar. It may move into the composer later                                                                                                              |
| More             | Write again with a note, Branch from here, Copy as Markdown, Open as a note, Details (model, tokens, cost, time), Move to trash                                                                                                     |
| Time             | Day breaks (“Today, 09:12”) instead of a time on every message; the exact time is in Details                                                                                                                                        |
| Attachments      | One muted line above your message: “With Characters, Style guide and 3 more”. No chips                                                                                                                                              |
| Long messages    | Your own messages fold after about five lines, with “Show all · 184 words”. Replies never fold                                                                                                                                      |
| Errors           | Said plainly under the partial reply, with Try again and Keep the partial reply                                                                                                                                                     |
| Removed          | The info button, Delete in the bar (now Move to trash in More), the green marker inside the version switcher                                                                                                                        |

Tool steps, questions that need you and workflow runs are placeholders in this round: quiet lines on one alignment grid, with a soft block only where you must act. They get their own round, as does the composer.

## Interface type

Seven faces were compared on the same chat excerpt at matched x-height (`exploration/type-round1.html`): the system font, Inter, Geist, Atkinson Hyperlegible Next, Source Sans 3, IBM Plex Sans and Literata. Research found no typeface that is fastest for everyone, and no consistent difference between serif and sans on screens; size, x-height and spacing matter more.

|                     | Decision                                                                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interface and prose | The system font (SF Pro on macOS, Segoe UI Variable on Windows), with **Inter** bundled as the fallback for Linux. One family for everything            |
| Stack               | `-apple-system, BlinkMacSystemFont, "Segoe UI Variable Text", "Segoe UI", "Inter Variable", sans-serif`. `system-ui` is left out so Linux reaches Inter |
| Secondary text      | Same family. The reply bar, tool steps and menus differ by size (12–12.5 px), muted colour and tabular figures, never by a second font                  |
| Monospace           | Code and raw tool input and output only: the system mono, with Geist Mono as the fallback                                                               |
| Display             | Fraunces stays for the wordmark and rare display moments, never in the chat                                                                             |

A reading-font choice in Appearance (System, Atkinson Hyperlegible, Literata) is a candidate for later, as an accessibility setting rather than a theme.

## Composer · round 2

Research first (`exploration/composer-round1.html`, Research tab): model and thinking effort shown before sending is now standard; “Low” reads as lower quality; paste and drop are expected and need previews; queues sit directly above the composer; button bloat is the most common complaint, and Hanoki's bar had eight controls. Four shapes were drawn in round 1; Sheet, the common one, won because Hanoki is for writing and the prompt should look like a place to write, not a one-line message field. Round 2 then tried six places for provider and context and for settings and workspaces, which led to flat sidebars.

|                   | Decision                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shape             | **Sheet**: one block of glass (Composer material), with a writing area above its own bar. The original size: it does not grow taller when empty                                                                                                                                                                                                                                  |
| Bar, left         | + (add files or photos, add a note, Tools, Run a workflow, Improve my wording), then the model and its thinking level as one word: “Sonnet 5.5 High”. Model in soft ink, level muted, both regular weight, no divider. All are `word` buttons, S: the + and the send chevron are 20 × 24 px with a 14 px icon. The gaps look equal, about 12 px, and hover grounds never overlap |
| Thinking          | One word per level. No descriptions. A model that can't think shows only its name                                                                                                                                                                                                                                                                                                |
| Bar, right        | A small chevron for the occasional ways to send (Continue the last reply ⌥↵, Send without a reply ⌥⇧↵), then Send. While a reply is written: Stop, and Queue once you type                                                                                                                                                                                                       |
| Continue          | Moves from the end of the chat into the chevron menu beside Send. It is occasional, so it never gets a button of its own                                                                                                                                                                                                                                                         |
| Stop              | Moves from under the reply into the composer, in place of Send. The reply keeps “Writing…”                                                                                                                                                                                                                                                                                       |
| Attachments       | Photos as small pictures, everything else as names with an icon. No chips, no boxes. Remove on hover. Paste or drop anywhere on the page                                                                                                                                                                                                                                         |
| Queue             | Inside the block, at the top: waiting messages as lines, “Next” and “Then”, with Send now, Edit and Remove on hover. Edit opens it in the box and your draft comes back after. Pauses after Stop or an error, says why, offers Resume                                                                                                                                            |
| Provider, context | Out of the composer, into a status bar: provider and “42% of context” with a small meter, at the right. Amber from 90%. Each opens a popover                                                                                                                                                                                                                                     |
| Status bar        | 36 px, only under the page, its ends on the page's edges. No islands: a band of text, not buttons. Beside a note: its view as one word, opening a menu of the three (also under View in the title's menu), then its lines and words, opening a popover with the rest of its counts                                                                                               |
| Sidebars          | **Flat**: no ground of their own. In dark mode the window takes `panel` (`#1A1917`), so the page (`surface`) is one step above its frame, not two. Sidebars run the full height beside the status bar                                                                                                                                                                            |
| Rails             | Full height. Each group of buttons is an **island**, one soft ground (4.5% ink, 10 px radius); the gap between islands replaces the divider. Islands stay when a sidebar is closed, so the rail never changes                                                                                                                                                                    |
| Left rail, bottom | Workspaces and More, then settings in its own island in the corner, as in layout round 2. An update gets an island above settings: a ring while it downloads, then a circled arrow, as muted as settings, that restarts to install it                                                                                                                                            |
| Right rail        | Sidebar toggle, then This chat, Map, Side chat, Tools. Beside a note, the toggle, Refine and Backlinks. Beside terminals and workflows, which have no panels yet, only the toggle, disabled, with the sidebar closed. Sumi leaves the rail and becomes “Improve my wording” under +                                                                                              |
| Leaves the bar    | Tools and Workflow buttons (into +), the always-on context meter (into the status bar), Sumi's button (into +)                                                                                                                                                                                                                                                                   |

Tried and dropped: a bare one-line prompt; a big Continue button in the composer; provider and context in the prompt, in a line under it (split, or at its right as a ring) and at the page's edge; settings alone in the rail's corner beside a sidebar with a ground, in five positions; settings and workspaces in the status bar; the current workspace as a big tile in the corner; a status bar across the whole window or from sidebar edge to sidebar edge; islands only beside an open sidebar, which made the rail's buttons shift with every toggle.

This amends the layout round: sidebars lose their ground, and the window frame (top bar, rails, sidebars, status bar) uses `panel` in dark mode. The thinking menu, the model picker, reordering the queue, / commands and asking before turning a long paste into a file are not designed yet.

## Model picker and thinking · rounds 1–2

Three picker concepts were drawn in round 1 (`exploration/model-picker-round1.html`): Rows (today's picker, cleaned up), Footer (the highlighted model and its thinking in a band at the bottom) and Columns (a detail pane for the highlighted model). Rows won: it is what works today, made calmer. Footer repeats what the composer already shows just below; Columns needed a second click to pick. Seven thinking pickers were compared, then four styled versions of the favourites (dither, halftone, a dithered shader, LED pixels) in round 2.

|               | Decision                                                                                                                                                                                                                                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Picker        | **Rows**: sections on the left (Pinned, Recent, All models, then providers with logos), one row per model                                                                                                                                                                                                              |
| Frame         | **Frame and page**, on the app window's own two grounds: the list is the page (`--surface`), sections and footer sit flat on the frame (`--panel`) around it, with one 6 px gutter everywhere. No hairlines. (Was `--pop`: in dark it made a light slab in a near-black frame, a pair used nowhere else in the window) |
| Search        | The page's first row, the full width of the list, its icon at the page's own inset (not past the tick's gutter). 5 px between the search and the first model                                                                                                                                                           |
| Views         | List, Details and Grid, as three S toggles (24 px, 14 px icons) at the right of the search row, the same as a note's view. No island around them                                                                                                                                                                       |
| Details       | No table: each model gets a second, muted line with its provider, context, price and release (“Anthropic · 1M context · $3 in · $15 out · Oct 2026”)                                                                                                                                                                   |
| Footer        | The fold button under the sections, the shortcuts as plain text under the page. Only the keys you wouldn't guess, and ↵: no ↑↓                                                                                                                                                                                         |
| Folded        | Folding takes the names away and **moves nothing**: every icon keeps its place, centred in a 34 px column. Manage models is the column's last row, the fold button always sits under it at the foot                                                                                                                    |
| Remembered    | **Every view setting persists**: the view (List, Details, Grid), folded sections and the last section shown, across pickers and restarts                                                                                                                                                                               |
| Thinking, row | The level is a muted word at the right of the row; clicking it (or ⌘E) opens a **nested list** beside the picker. Choosing a level uses the model with it. No arrows, no ←/→ stepping. “Default” shows only on the row under the pointer or the highlight                                                              |
| Thinking menu | **List**: every level as a word, its digit shortcut beside it. No descriptions, no slider                                                                                                                                                                                                                              |
| Counts        | On the sections only while searching, where they say where the matches are                                                                                                                                                                                                                                             |
| Active item   | **A 4% ink ground** and the name in full ink, in every view, with no tick and no gutter; hover (6%) and the highlight (10%) win over it. Levels keep the menus' tick                                                                                                                                                   |

A check was first rejected for the active item because it reads as one of several selections, and the seal was used; round 3 of the open item retired the seal everywhere as too loud, and a quiet tick took its place. Frames tried: hairlines (round 1), the search alone as an island, islands throughout (search, both section groups and the footer buttons). In Frame and page the search was also tried across both columns, as its own island over the page, and bare on the frame. Tried and dropped: Casual (descriptions with paced dots), Ticks (a scrubbable ruler), Crown (a drum, poor on desktop), Twig (the mark growing branches, too much long term), Standard and Worm (close runners-up), and the dither, halftone, shader and pixel styles.

## Library tree · round 1

Research first (`exploration/tree-round1.html`, Research tab): Primer, Fluent 2, the WAI-ARIA tree pattern, Apple's sidebar guidance, write-ups on tree anti-patterns and Linear's 2026 refresh. They agree on chevrons only on what opens, names at one level always aligned, focus distinct from selection, remembered expansion, and “between” and “into” drop feedback with undo. They disagree on depth (Apple: two levels; Primer: about ten). Always-on guide lines are the main source of noise in dense trees. Four whole concepts were drawn and stress-tested with an everyday, a heavy (about 300 items, seven levels, long names) and an empty library: Ledger (the familiar desktop tree, quieted), **Twig**, Contents (30 px rows, hanging chevrons, a date column) and Shelf (two levels at a time, deeper folders opened in place). Twig won: it is the calmest at rest and the only one that is Hanoki's own.

|           | Decision                                                                                                                                                                                                              |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concept   | **Twig**                                                                                                                                                                                                              |
| Columns   | One column before the name: folders show their chevron (no folder icon), everything else its type icon. Folder names in full ink, items a step softer                                                                 |
| The twig  | No guide lines, except the path from the top of the library to what is open: a 1 px line (30% ink) that steps down through each folder and curves (5 px) into the item. A closed folder on the way ends it            |
| Open item | **Grey twig & ink** (see The open item, round 3): the twig curves into the item; the row takes a 4% ink ground and its name full ink; also on its Pinned row                                                          |
| Grounds   | Only for the pointer, the keyboard, and rows picked on purpose (⌘ or ⇧ click). The open item's 4% ground sits under all of them                                                                                       |
| Measures  | Rows 26 px, 13 px text, 7 px radius, 6 px from the sidebar's edges. Inset 14 px. Column 16 px (chevron 12 px, type 15 px), then 8 px. Indent 16 px a level                                                            |
| Pinned    | Above the tree under a plain “Pinned” label, Hide or Show on hover; dropping an item there pins it                                                                                                                    |
| Pointer   | Click opens an item; a folder toggles from anywhere; ⌥-click toggles everything inside. ⌘ and ⇧ click select. Right-click or … on hover for the menu                                                                  |
| Drag      | A line for “between”, a ground for “into”. On the last row of a group, how far left the pointer is picks the level. Closed folders open after 0.6 s. Illegal drops refused. Sorted by name or date: into folders only |
| Keyboard  | The WAI-ARIA tree pattern, plus type-ahead, F2 rename in place, ⌘⌫ move to trash, * open siblings                                                                                                                     |
| States    | “Writing” as a muted word for a chat replying in the background; “Empty” under an open empty folder; one line with ellipsis, full name on hover                                                                       |
| New       | Notes and folders appear in place with their name selected; a new chat opens and is named after its first exchange                                                                                                    |
| Undo      | Every move, rename and trash shows one line at the sidebar's foot, beside the status bar, for 8 seconds; ⌘Z                                                                                                           |
| Menus     | Icons on key actions (see Context menus); what a folder can hold sits in one “New” submenu, with the tree's type icons; choices stay text, a tick marks the sort in use; red only for Move to trash                   |

No counts, badges, borders, icon tiles or pills in the tree. Tried and dropped: Ledger (two icons on every folder row, nothing of Hanoki's own), Contents (fewer rows on screen, a wider sidebar for the dates) and Shelf (no overview of the whole library). Still open for the tree: light mode, and whether 16 px of indent is enough without guides in very deep libraries.

## Activity · round 1

Research first (`exploration/activity-round1.html`, Research tab): Slack's 2026 Activity rebuild (an inbox, not a feed; recall is not triage), Stream's guidance on feeds, notifications, grouping and seen versus read, SaaS activity-feed patterns, timestamp guidance (Cloudscape, Close), and complaints about ChatGPT and Codex desktop (every background run floods the list; requests for input get missed). Four whole concepts were drawn for every item type and tested with an everyday, a busy and a brand-new workspace, with a running clock: Day book (one two-line row per item per day), Desk (an inbox: Needs you, Working, New, Earlier), Logbook (one sentence per event, times instead of icons) and **Stems**. Stems won: it is the calmest when nothing happened, and it uses the library's twig, so it is Hanoki's own.

Hanoki is general purpose: creative writing comes first, but chats, notes, journals, workflows and terminals for everyday use are just as much its activity. Stems has no writing-only states; the same row, leaves and words serve a meal plan, a novel or a backup script.

|              | Decision                                                                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concept      | **Stems**                                                                                                                                                                                         |
| Rows         | One row per item, newest activity first, under two plain labels: Today and Earlier. The library's columns and measures (26 px, gutter 14 · type 16 · 8 · name)                                    |
| Right edge   | When (“12 min”, “3 h”, “Mon”, “28 Nov”), or what it is doing (“Writing”, “Running”, “Step 2 of 4”). Full date and time on hover                                                                   |
| Leaves       | What is new for you hangs from the item on the library's twig (1 px, 30% ink, 5 px curve), in words with its own time. Up to three, then “2 more”. Leaves 22 px, 12.5 px, at the name's column    |
| What is new  | Only what happened while you were elsewhere: replies, finished runs, errors, questions. Your own actions are history, never news. Names with news in ink, quiet ones a step softer                |
| Needs you    | A leaf in full ink (“Wants to run `ollama pull qwen4`”, “Asks which chapters to compare”). Allow and Answer live on the item's page, where you see what you agree to; the sidebar only points     |
| Errors       | A leaf in red. Nothing else in the list is coloured                                                                                                                                               |
| Runs         | Belong to their item: ten runs of a workflow are one row with its events, not ten rows. Running work is a word, never a spinner or a dot                                                          |
| Seen         | Opening an item sees it. It keeps its place and leaves until you open something else, so nothing moves under the pointer. Menu: Mark as seen or new, Show in library, Hide from activity (Undo)   |
| Open item    | **Grey twig & ink** (see The open item, round 3): a 4% ink ground and the name in full ink; the twig stays grey. Hover is 6%; the keyboard gets a ring, so open, hover and focus never look alike |
| View options | Everything, Chats, Notes, Workflows, Terminals (one at a time, remembered), and Mark everything as seen                                                                                           |
| Empty        | “Nothing here yet” and one line on what will appear                                                                                                                                               |

The seal was tried first for the open item. On items taller than one line it sat beside the first line and did not say which lines belonged to the item, so activity uses a ground. Round 3 of the open item brought that ground back for every list and retired the seal. No cards, pills, count badges, dots, borders or tinted icon tiles. Tried and dropped: Day book (two lines per row, an item repeated on every day it changed), Desk (items jump between piles; a work queue more than a desk; actions in the sidebar) and Logbook (one busy chat fills the screen, names cut off at 248 px, no icons to scan by).

## This chat · rounds 1–3

The right sidebar's first panel: the controls for the chat in front of you and a map of where you are in it. Research first (`exploration/this-chat-round1.html`, Research tab): ChatGPT and Claude have no built-in message map, and browser extensions add one (marks on the right edge, a preview on hover, click to jump; outlines built from your prompts); Notion's and Obsidian's floating contents; editor minimaps; inspector guidance (Apple; Mario Guzmán: about 225–275 pt minimum, 350–400 pt maximum, dense, grouped); LM Studio and TypingMind keeping model, system prompt and sampling together. Round 1 drew four whole concepts: Contents (the chat listed as small bubbles and replies), Prompts (only your messages, numbered, controls at the foot), Margin (marks on the page's edge, the sidebar only controls) and Miniature (the chat drawn small, with a window). Round 2 (`exploration/this-chat-round2.html`) took the controls on top from Contents and the list from Prompts, and settled the spacing against alignment, proximity and target-size rules (Spacing check tab). Round 3 (`exploration/this-chat-round3.html`) separated the list's scrolling from the chat's: a list that follows the page moves beside your reading and can't be browsed on its own. It compared a line, brighter entries and nothing marked; the button alone won, because it already says where you are.

|               | Decision                                                                                                                                                                                                                                                                                                          |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope         | Model, thinking, system prompt, Messages. **Pinned** is its own panel with a pin button in the right rail (December 2026). Temperature, length and the rest live in **Chat settings**, a separate panel with its own sliders button in the right rail (the system prompt shows there too)                         |
| Model         | A field that opens the **full model picker** (Rows, as decided), not a short menu. Changing it here changes the composer's word, and back                                                                                                                                                                         |
| Thinking      | **Always a select**, directly under the model, **no label**. A model that can't think keeps the place with “No thinking”, so nothing below moves. Its menu is the decided thinking List                                                                                                                           |
| Fields        | One kind of control: 28 px, full width, the filter's ground (6% ink; 9% on hover, 10% while open), 7 px radius, value at the text edge, up-and-down chevrons at the right. Menus open under the field, at least as wide as it                                                                                     |
| System prompt | The label, the text in a field of the same ground (4 lines), then the **saved prompt** select under it. Click the text to edit in place; click away keeps it, Esc undoes. “Editor voice · edited” when it no longer matches                                                                                       |
| Pinned        | Its own panel (December 2026): this chat's pinned replies and branches, one row each with the sage pin and up to 3 lines of the message, in the Messages list's type. A click switches to its branch and brings the message in. Replaces the old Pinned page                                                      |
| Messages      | The branch you are on, as a list: a person icon for yours (up to 3 lines, soft ink), a leaf for replies (2 lines, muted), 12.5 px on 18 px lines, in the library's columns. No numbers, no bubbles. 6 px between exchanges                                                                                        |
| Scrolling     | **The list and the chat scroll separately.** The list starts at the part the page shows when a chat opens; after that it moves only when you move it. Nothing in it is marked as in view                                                                                                                          |
| Jump          | Click moves the page, not the list: it scrolls smoothly and the message glows once (2 s, held until the scroll lands): soft ink behind a reply, your own bubble a step brighter, never sage. ⌥↑ and ⌥↓ step between your messages. Reduced motion: no animation                                                   |
| Way back      | **“Back to where you are”** at the list's edge, on the side where the page's part is, with an arrow; it scrolls the list there. Shown only while that part is out of the list's sight and the pointer or focus is in the sidebar. No button means you are there. The menus' ground and shadow, 26 px, 7 px radius |
| Text edge     | **20 px** for the title, labels, values and list icons; names and list text at 44 px. Grounds 6 px from the sidebar's edge                                                                                                                                                                                        |
| Spacing       | 4 px inside a group (model and thinking; prompt and saved prompt), 16 px between groups, labels 12 px muted with 6 px to their field. Title in the 36 px header on the same edge                                                                                                                                  |

The field ground stays at 6% rather than lighter: 10% already means “this one is on” (open tab, pressed rail button, open activity item), states need room above rest, and 6% over the sidebar sits at about the page's own lightness, one step up. The ground alone is about 1.2:1 against the sidebar; the value and chevrons identify the control, as with the filter. Tried and dropped: thinking as words in an island (no room for more levels), labels beside fields (the label column cost 92–104 px), a name above the system prompt, Show all and Edit, bubbles in the list (distracting, too tall), numbers (felt odd), the controls at the foot, the list following the page, a line or brighter entries marking what the page shows, marks on the page's edge and the miniature (unreadable without hovering).

These measures are now the standard for every panel: **Spacing and alignment** in `SYSTEM.md`. **This amends the sidebar header:** both sidebars put the title and the filter's icon on the 20 px text edge (they were at 14 px), so the left sidebar has one text edge too. “Filter” starts at 44 px, with the names in the tree.

## The open item · rounds 1–2

_Superseded by round 3 below: the seal is retired and the twig is grey._

The library marked the open item with the seal and activity with a ground, so one idea had two looks. The seal sat in the gutter, about 54 px from a deep item's name, and at 6 px it was the smallest thing in the sidebar; the activity ground was 4 points above hover, the same 10% as ⌘-click selection, and its second signal (the name going to full ink) was about 1.1:1. Research first (`exploration/active-item-round1.html`): Primer (one current item, not colour alone, 3:1), Fluent 2 (the indicator moves to a closed category that holds the active item), Atlassian and Apple (current, selected and focused look different), and common apps (Windows 11's accent bar, Material's pill, the grey ground in VS Code, Linear and Notion, browser tabs that share the page's colour). Round 1 drew six rules, each for both sidebars: Today, Paired (ground and seal), Notch (a 2 px sage bar as tall as the item), **Twig & seal**, Full stop (the seal after the name) and Bridge (the row takes the page's ground and runs into it). Round 2 (`exploration/active-item-round2.html`) settled its details with an everyday and a deep library (seven levels, long names), every state at once, and both themes.

|               | Decision                                                                                                                                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule          | **Twig & seal**, the same in the library and activity: the path to the open item ends in the seal, beside the item. The mark is the logo, a twig with a seal                                                         |
| The seal      | 6 px sage, as in the model picker. In the tree it sits on the parent folder's twig column, 5 px before the item's icon, at the item's own depth. With no path (top level, Pinned, activity) it sits in the gutter    |
| Path          | **Last step**: the path from the top stays grey (30% ink); only the line from the item's folder down to the seal is sage. That last step ends in the seal instead of curving into the item                           |
| Activity      | **From the seal**: the open stem's twig leaves the seal and runs through its leaves in sage. Closed stems keep their grey twig under the icon                                                                        |
| Closed folder | When the open item is inside a closed folder, the path and the seal end on that folder                                                                                                                               |
| Grounds       | None for the open item. Grounds stay for hover (6%), ⌘-picked rows (10%) and the drop target; the keyboard gets the ring                                                                                             |
| Second signal | The name in full ink, and `aria-current="page"` on the open item                                                                                                                                                     |
| Motion        | **Grow**: the sage step grows down from the folder, one row every 45 ms, and the seal lands at the end (about 300 ms on a long branch). Only on the item just opened, never on hover or scroll. Reduced motion: none |
| Contrast      | Sage 9.1:1 on the dark panel, above 3:1 on the light one; the grey twig stays decoration                                                                                                                             |

Activity's round dropped the seal because it marked only an item's first line; the sage twig through the leaves now says which lines belong to it. Tried and dropped: Paired (heavy, and open looks like ⌘-picked), Notch (the most legible on a busy list, a close second, but nothing of Hanoki's own), a sage twig with no seal (at 1 px hardly different from the grey twig), Full stop (not in one column, reads as unread, first line only), Bridge (loud, no sage, crosses the sidebar's scroll box), the whole path in sage (five or six sage lines in a deep library) and the seal alone on a grey path (activity loses what ties the leaves to the item). Quiet motion (the seal scales in, the twig fades to sage) is the fallback if Grow feels busy in use.

This amends the library tree (the twig's last step and the open item) and activity (the open item): both sidebars now follow one rule, and the seal means the same thing in menus, the picker and the sidebars.

## The open item · round 3

In use, the seal was the loudest thing in the tree: a solid sage square that pulled the eye away from the names, and in a deep library it floated in the indent, away from the item. The twig itself was liked. Round 3 (`exploration/active-item-round3.html`) kept the twig and tried ending it without the seal: a sage curve, a grey curve, and four highlights (none, sage tint, ink, a sage bar). Founder: sage looks good as an accent, but this is about calm, readability and no distraction, and ink is all three. **The seal is retired from the interface everywhere.** It stays only in the logo.

|               | Decision                                                                                                                                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rule          | **Grey twig & ink**, the same in the library, Pinned and activity                                                                                                                                                                                                             |
| Path          | Grey all the way (30% ink). Every step, the last too, curves 5 px into the next row; nothing sits at its end                                                                                                                                                                  |
| Open row      | A 4% ink ground (`--hk-current`) and the name in full ink. It sits under hover (6%), ⌘-picked rows (10%) and the drop target, so they still read on it                                                                                                                        |
| Closed folder | When the open item is inside a closed folder, the path ends on that folder and the folder takes the ground (without `aria-current`)                                                                                                                                           |
| Activity      | The open stem's row takes the ground; its twig stays grey, under the icon                                                                                                                                                                                                     |
| Popups        | **A tick** marks the choice in use in menus, selects and search: 12 px, the row's own text colour, in a 22 px gutter. Popups use the ground for the pointer, so it can't also mean “in use”. The model picker, a small window rather than a menu, takes the 4% ground instead |
| Second signal | The name in full ink, and `aria-current="page"` (lists) or the checked state (popups)                                                                                                                                                                                         |
| Motion        | None for now; the ground appears with the item                                                                                                                                                                                                                                |

Tried and dropped: the seal (too big for what it says, and far from the item in a deep library), a sage curve (a 1 px coloured line still pulls the eye, and round 2 found it hardly reads on its own), a sage tint (green grounds break the rule that the app never turns green), and a sage bar (nothing of Hanoki's own). This amends the library tree, activity, context menus and the model picker.

## Context menus · round 1

Menus for acting on things, drawn on the message menu, the busiest one (`exploration/context-menu-round1.html`), with a working Translate submenu. Research (Notes, Research tab): Apple's menu guidance (group with separators, most used first, shortcuts, an ellipsis when more input follows, one level of submenu), the critique of macOS 26 putting an icon on every item, the WAI-ARIA menu pattern, the safe triangle for submenus, and motion guidance for UI used many times a day. Three materials (Solid, Frost, Clear), three icon rules (None, Key actions, Every item) and three motions (None, Quick, Soft) were compared in both themes, with a photo and a quoted letter behind the menu.

|                | Decision                                                                                                                                                                                                                                |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One menu       | Right-click, the More button and Shift F10 open the same list. Right-click on selected text gives the selection menu (Copy, Quote in reply, Ask in a side chat, Translate selection, Add to scratch note)                               |
| Material       | **Frost**: the menu's ground (`--pop`) at 68%, blur 24 px, saturation 1.5; a 1 px light hairline inside, a 0.5 px dark edge outside, one soft shadow. Reduce transparency falls back to solid                                           |
| Icons          | **Actions get icons; choices get a tick.** Action menus have an icon column; menus of things to pick (languages, sort, thinking) stay text only and a tick marks the one in use                                                         |
| Which icons    | **Key actions** only: Copy, Translate, Write again, Edit, Branch, Pin, Move to trash. The column is always reserved, so every label starts on one edge                                                                                  |
| Icon colour    | Muted at rest, ink with the row. Pin is sage when pinned (the label says Unpin); Move to trash is red, label and icon. Nothing else is coloured                                                                                         |
| Box            | 4 px padding, 10 px radius, 220–320 px wide. Rows 26 px, 6 px radius (10 − 4), 13 px text                                                                                                                                               |
| Columns        | Icon 16 px at 12 px from the edge, 8 px, label at 36 px. Without icons, the tick's gutter and the label at 26 px. Shortcuts (12 px, muted, tabular) and the submenu chevron end 12 px from the edge, 24 px clear                        |
| Grounds        | Highlight 10% ink, 12% on glass; the row that opened a submenu keeps it while the submenu is open. Move to trash highlights in red at 14%                                                                                               |
| Dividers       | 1 px, 8% ink (11% on glass), 4 px above and below, 8 px in from each side. Only between groups, never around a group of one                                                                                                             |
| Labels         | 12 px muted on a 24 px line, on the label edge (“Translate to”)                                                                                                                                                                         |
| Message menu   | Copy, Copy as Markdown, Translate · Write again, Write again with a note…, Edit · Branch from here, Pin, Open as a note, Details · Move to trash, alone and last. Your message: Copy, Edit, Translate · Branch, Details · Move to trash |
| Submenus       | One level. 2 px from the parent, its first row level with the row that opened it; flips left at the window's edge. Opens after 100 ms of rest, at once on click or →. A safe triangle keeps it open while the pointer heads for it      |
| Translate      | “Translate to”, your languages from Settings (1–3), Other language… (the submenu becomes a filter and the full list in place), then Show original (only when translated), Translate the whole chat, Your languages…                     |
| Translated     | In place, with one muted line above the reply: “Polish, translated from English · Show original”. A tick marks the language shown. A selection's translation opens beside the text                                                      |
| Motion         | **Soft, tuned**: open 170 ms, opacity and scale 0.95 → 1 from the corner at the pointer; submenus 80 ms, opacity only; close 110 ms fade; the picked row blinks once (140 ms). Opacity and transform only, never blur                   |
| Fast paths     | No animation when the keyboard opens a menu or submenu, or when a menu opens within 300 ms of one closing. Reduced motion: none                                                                                                         |
| Never blocking | A menu takes the pointer and keys from its first frame; a closing one takes neither, and its action has already run                                                                                                                     |
| Keyboard       | The WAI-ARIA menu pattern: ↑ ↓, Home, End, → and ← for submenus, Esc closes one level, Tab closes all, type-ahead; focus returns where it was                                                                                           |

Clear (42%, 14 px) let the letter behind read as a second layer of text. Every item (the macOS 26 approach) made a 13-row menu noisy, with near-identical icons for Copy and Copy as Markdown, Write again and Write again with a note. None was calm but slower to scan in the longest menus. Quick (90 ms, 0.98) was close; Soft's first open felt calmer, and the fast paths keep repeated use quick. Animating blur was ruled out, and in Chromium the open animation must fill `backwards`, not `both`, or the blur is lost.

This amends the layout round's material for menus only: they are small, short-lived and above everything, where translucency helps most and costs least; grounds and cards stay solid. It amends the library tree's “Menus: text only, no icons”, which stays true for its menus of choices (sort).

## Buttons and fields · round 1

Buttons and text fields were designed together, because a button so often sits beside or inside a field (`exploration/buttons-inputs-round1.html`). Research first (Research tab): WCAG 2.2 (24 px targets, a 2 px focus outline, 3:1 for a field told apart only by its edge), Apple's button roles (one default on Return, a destructive button never the default), macOS 26's control sizes, Vercel's interface guidelines (`:focus-visible`, a delayed spinner, don't pre-disable submit), NN/g on placeholders and feedback, Primer and Atlassian on disabled buttons, and Tailwind v4's defaults. Four concepts were compared in every state, size and view, in both themes and on both grounds: Soft (grounds only), Seam (a 3:1 line under fields), Paper (hairlines) and Bezel (raised buttons, sunk fields, with five field treatments).

|                    | Decision                                                                                                                                                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Concept            | **Soft**, buttons and fields alike: grounds only, no edges. The frame’s decided field (6% ink, 7 px radius) carried to every control, as the rails, islands and the composer already are                                                                           |
| Selects            | The same field, with up-and-down chevrons at the right. A field and a button are told apart by shape: a field is wide with its value at the text edge, a button compact with its label centred                                                                     |
| Sizes              | S 24 px (8 px sides, 12.5 px text, 6 px radius), M 28 px (12 px, 13 px, 7 px), L 36 px (16 px, 14 px, 9 px). M in the frame, L on pages. Fields use the same heights and radii, value 14 px in (8 px in S, 12 px in L)                                             |
| Labels             | Weight 500. Icons 16 px (14 px in S), a leading icon sits 2 px closer to the edge than a label would; icon-only buttons are square                                                                                                                                 |
| Variants           | Primary (ink; one per view, Return), Secondary (6% ground, 9% hover, 12% pressed), Ghost (no ground until hover), Toggle (`aria-pressed`, 10% and ink when on), Danger (red text on 12% red), Confirm (solid red, only in a confirmation, beside a focused Cancel) |
| Field hover, focus | Hover 9%; the ground stays 6% on focus and the ring appears. Invalid: a 1 px red edge at 70% plus the message under the field with an icon, never colour alone                                                                                                     |
| Read only          | No ground, an 8% hairline, the text still selectable. Disabled: 42% opacity                                                                                                                                                                                        |
| Focus              | **Ring**: 2 px at 2 px, the same on buttons and fields, keyboard only (`:focus-visible`), no fade in. Fields show it whenever they hold the caret                                                                                                                  |
| Press              | **Sink**: 1 px down and one step of ground, 40 ms in, 120 ms back. Reduced motion: the same step, without a transition                                                                                                                                             |
| A field and button | **Beside, 4 px** apart, the same height. **Inside** when width is tight: the button sits an even 4 px from the field's top, bottom and end (6 px in L), one size down. Joined only for steppers and segmented controls                                             |
| Groups             | Icon buttons 4 px apart; the ring at 2 px out touches the neighbour's edge and never covers it                                                                                                                                                                     |
| Pending            | The press is handled at once; the label hides and a spinner shows after 150 ms and stays at least 400 ms. The width never changes. `aria-busy`, still focusable                                                                                                    |
| Disabled           | `aria-disabled`, so it stays focusable and can say why. Never pre-disable Save or Add: let it be pressed and say what is missing                                                                                                                                   |
| Caret              | **Ink**. Sage would pull the eye from the text                                                                                                                                                                                                                     |
| Motion             | Named properties only (background-color, color, box-shadow, outline-color, opacity, translate), 120 ms. Messages under a field fade in with a 2 px drop. Never `transition: all`                                                                                   |

An empty field is about 1.2:1 against its ground, short of 3:1: every form field has a label above it, and the label and the placeholder carry it, as the frame’s fields already do (“Grounds are not edges”). Paper fields (the page’s colour and a 14% hairline, with Soft buttons) were recorded first and dropped the same day: no ground sat right in dark mode (a well read as a hole, the page’s colour left only the hairline on pages, a 3% lift barely showed), and they would have been the only boxes in an app of grounds. The hairline reached only 1.45:1 anyway. Seam was the only concept to reach 3:1 without a box, but its line read as a form from the web. Bezel was liked most for its feel, and Lit well (a shallow dip lit along its lower lip) was the best of its fields, but raised buttons compete with the text in an app used for hours a day; Sink keeps some of its feel without raising anything at rest.

This extends This chat’s fields and the frame standard (`SYSTEM.md`) to every button and field; nothing there changes.

## Dialogs · round 1

One dialog in three sizes, and one way for a dialog to open above another (`exploration/dialog-round1.html`), drawn on the chat map, which moves out of the page into a dialog: Map → a message → Delete branch…, three deep. Research (Notes, Research tab): UI SDK's nested dialogs (`data-nested-open`, `--dialog-stack`, Escape and the backdrop close only the top one, closing a parent closes its children), Base UI's and shadcn's nested example, Vaul's scaled drawers, macOS sheets, and NN/g on keeping modals short and few. Four nested styles (Step back, Sheet, Recede, Plain), three openings (Pop, Rise, Fade) and two scopes (Window, Page) were compared in both themes.

|          | Decision                                                                                                                                                                                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sizes    | **S** 360 px, a question (`AlertDialog`). **M** 480 px, a short task or a form. **L** the window less 32 px, at most 1240 px, a tool (the map; later search or the model library)                                                                                                     |
| Scope    | **Window**: every dialog sits over the whole window with one scrim. Nothing behind stays clickable, so switching chats with the map open can't happen. A dialog for one split pane names its chat instead                                                                             |
| Material | Solid `pop`, 16 px radius, the menus' edge and highlight, a deeper shadow (`--hk-dialog-shadow`). Not frosted: dialogs hold reading and fields. Scrim `--hk-scrim`                                                                                                                    |
| S, M     | Title 15 px semibold (14 px in S) on the 20 px edge, the description in soft ink 4 px under it, body 16 px below. Actions at the end, the agreeing one last; a destructive one alone at the start                                                                                     |
| Close    | A 28 px ghost × 12 px from the top and end, on M and L. S has none: it is answered                                                                                                                                                                                                    |
| L        | A 44 px bar in place of the heading: the title, context in muted, tools, then ×. The work fills the rest                                                                                                                                                                              |
| Open     | **Pop**: opacity and scale .96 → 1 in 200 ms, `ease-hk`; L from .985, so a big surface doesn't zoom. Close 120 ms to .98                                                                                                                                                              |
| Nested   | **Step back**: the dialog below shrinks 3.5%, rises 12 px and dims (`--hk-dim`, 30%) as the new one pops in front; L steps 2% and 8 px. One scrim for the stack: a nested backdrop is clear                                                                                           |
| Depth    | Two levels is normal; a third only for a confirmation                                                                                                                                                                                                                                 |
| Dismiss  | Esc and the scrim close the top one only, and focus returns to what opened it. A dialog with unsaved input asks first (UI SDK's `dismissible` and `onDismissAttempt`)                                                                                                                 |
| Reduced  | No movement; the stack still dims                                                                                                                                                                                                                                                     |
| The map  | A large dialog over the chat, which keeps its scroll and draft. Opened by “Open map”, a full-width button in a Tools section of This chat (above the system prompt), and ⇧⌘G, which also closes it. Clicking a message opens it there and closes the map. Its look gets its own round |

Recede (the parent stays, a static blur and dim come between) was liked but felt like too much, and blur over blur costs frames and hides the dialog the question is about. Sheet (the new one drops from the parent's top edge, as on macOS) read well from the map but like a box hanging off a box from a small dialog. Plain, UI SDK with nothing added, darkens the window twice. Rise was close to Pop; Fade felt flat. Page scope kept the sidebars live, but put the planned sidebar map beside the big one.

This amends the right rail (Layout and Composer rounds): the Map leaves the rail for This chat's Tools section. The map pane view, the title menu's “Open the map” and the message menu's “Show in Graph” are gone; panes saved on the map open the chat.

## Code blocks · round 1

Code in replies was Streamdown's default: a bordered box with a second bordered box inside, line numbers on every block, download and copy floating over the code, and syntax colours with sage keywords. It moved to `@hanoki/ui` (`CodeBlock`), drawn in the app rather than in an exploration page; a later round may still redraw it.

|               | Decision                                                                                                                                                                                                                |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shape         | One soft ground (`island`, 4.5% ink) with the 10 px island radius. No edge, no box inside it; the header and the code share the ground                                                                                  |
| Header        | 32 px: the language as people call it (“TypeScript”, “Shell”, “Changes” for a diff), 12 px muted on the 14 px inner edge; nothing for plain text. Actions at the end, 4 px in                                           |
| Actions       | Copy (S ghost icon, “Copy”, a sage tick and “Copied” for 2 s, announced). Wrap lines (S toggle) only when a line is longer than the block. Download is gone: Copy covers it                                             |
| Code          | The system mono at 13 px on 20 px lines (`text-hk-code`), 14 px sides, 12 px below. Code scrolls sideways; plain text and Markdown fences wrap                                                                          |
| Colour        | **Ink and paper** (`--hk-code-*`): structure is ink at different strengths (keywords and names in ink, the rest softer, punctuation and comments muted); only literals take a warm hue. No sage: it marks what is yours |
| Line numbers  | Off. Shown, muted and tabular, only when the fence gives a start line (` ```ts startLine=40 `), because then the lines are being referred to                                                                            |
| Diffs         | Added and removed lines get a faint ground (success 11%, danger 9%) as well as their colour, so they read without colour too                                                                                            |
| Long blocks   | Never folded or capped: replies never fold (Chat window, round 1)                                                                                                                                                       |
| Inline code   | Mono at 0.87 em on the resting field ground (6% ink), 5 px radius                                                                                                                                                       |
| While writing | The block grows as the reply streams; highlighting follows as each part arrives, plain ink before that                                                                                                                  |

Tool steps keep the legacy code block until their own round. Mermaid fences show as code: the app doesn't draw diagrams.

## Settings · the container

Settings open in a large dialog over the window, not as a page. This was decided before any drawing, because every settings round starts from it. Research: Smashing's modal-or-page decision tree (2026), Apple's guidelines on settings and modality, NN/g on modal dialogs and accidental dismissal, the EU component library, and how comparable apps do it. Writing and everyday-work apps (Notion, Slack, ChatGPT, Obsidian, Linear's preferences) use a large overlay with navigation on the left. Tools whose settings behave like documents (Chrome, VS Code, Cursor) use a page or a tab.

|            | Decision                                                                                                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Container  | **Dialog L** (Dialogs, round 1): the window less 32 px, at most 1240 px, Window scope, one scrim. The chat behind keeps its scroll, draft, tabs, splits and a reply that's still being written |
| Inside     | Section navigation on the left, the section on the right. Deeper levels (a provider, a workspace, adding an MCP server) replace the section with a way back, never a dialog on top             |
| On top     | Only a confirmation (S) or a short form (M), with Step back. Never settings over settings                                                                                                      |
| Opening    | ⌘, and the rail's settings button open the last section shown. Links from elsewhere (Translation › “Your languages…”, adding a workspace) open their section directly                          |
| Addressing | Each section has an address (a search parameter, such as `?settings=providers/openai`), so links, restarts and tests reach it without a route of its own                                       |
| Saving     | Changes save as they are made. Forms with typing that isn't saved yet (a new API key) ask before closing (`onDismissAttempt`)                                                                  |
| Scope      | App-wide settings only. What belongs to one chat stays in Chat settings in the right sidebar                                                                                                   |

A page was dropped because it has no good place in Two rails: replacing the rails is today's jump away from the chat, a page between them puts a third column of navigation beside the left sidebar, and a tab mixes settings in with chats and notes. A separate native window, as Apple describes, was dropped too: a second Electron window has to keep theme and state in step for little gain. A page would win only if settings grew into an admin console (members, billing), which Hanoki is not.

This amends Dialogs, round 1: L also holds Settings. It replaces the `/settings` route and its own window frame as each section is rebuilt.

## Settings · round 1

The dialog's frame, its navigation and a section's page, drawn on General with the app's real settings (`exploration/settings-round1.html`). Research (Notes, Research tab): macOS System Settings since Ventura (the list stays visible, search shows results in the sidebar, critics found the grouping hard to guess), KDE's list and detail with a way back, Baymard, CDC and UXmatters on labels beside or above a control, Shopify Polaris's settings layout, and NN/g and Primer on switches that act at once. Three frames (Stepped, One sheet, Toolbar) and three pages (Rows, Groups, Stacked) were compared with everyday and heavy data, search, both themes and a narrow window.

|            | Decision                                                                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frame      | **Stepped**: the dialog is a small Hanoki window. The navigation sits on the frame's ground (`panel`), the section on a page card (`surface`, 12 px radius) 6 px in from the top, end and bottom, with × 12 px from its corner |
| Navigation | 232 px. “Settings” 13 px semibold on the 20 px edge in a 52 px header (4 px below centre, so it clears the dialog's corner), then a search field (the library's filter, 28 px, ⌘F) with 10 px under it                         |
| Groups     | The app's sections first with no heading (General, Appearance, Sumi, Web search, Tools and MCP), with icons. Then **Workspaces** and **Providers**, as today, each with a 12 px muted heading and + at its end                 |
| Rows       | 30 px (Row size L), on the frame's 20 / 44 px edges: a 16 px icon, workspace avatar or provider mark, then the name. The open section is **Row current** (4% ink, ink text), as the library's open item                        |
| Search     | Searches every setting by title and description. The list keeps sections with matches (and a count), and workspaces and providers by name; the page shows the matching rows under “Section › Group”, still working             |
| Page       | **Rows**: title 13 px ink and description 12 px muted at the left, the control at the right, 32 px between them. Groups are open, with a 12 px muted heading; no boxes, no dividers. The column is at most 800 px, centred     |
| Title      | 18 px semibold, the description 4 px under it in soft ink; groups start 28 px below. Deeper levels (adding a provider, a new workspace) put a way back above the title                                                         |
| Controls   | **M** (28 px), as in the frame. Selects 220 px. Switches for anything on or off, saved at once. Width stays **L**                                                                                                              |

One sheet (one ground, space alone between list and page) blurred the two into one column on a wide dialog. Toolbar (Dialog L's bar with search in it) spent 44 px on a title the list already gives, and its search read as searching the page. Groups (rows in soft blocks, macOS's look) nested three grounds and needed hairlines. Stacked (label above, the sidebars' rule) doubled the page's length and left its right half empty; it stays the rule for narrow panels. A 10% current row read as a pressed toggle. On a narrow window a row's control moves under its text.

The switch is drawn here before Buttons and fields designs it: a 32 × 18 px track, 15% ink when off and ink when on, with a 14 px knob. Superseded by Switch · round 1.

## Workspace avatars

Requested directly, without a drawn round. They replace the coloured orbs in Settings and the initials in the rail.

|             | Decision                                                                                                                                                                                                               |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| From a name | What every workspace starts with: two or three colours blended on a dark ground under a fine grain, like the app icon's light. The name picks the hues, so the same name always looks the same and renaming redraws it |
| Hanoki's    | 32 pictures: ten marks in the app icon's style, six anime portraits, seven animals, five abstracts and four scenes. Generated with Codex; `src/renderer/features/workspace/avatars/`, 256 px WebP                      |
| Your image  | Any image the app can draw, cut to its middle square at 512 px. Hanoki keeps its own copy with the workspace, also while another avatar is shown; choosing a new image replaces it                                     |
| Shape       | A rounded square, the app icon's shape: 16 px in rows and menus, 22 px in the rail, 36 px beside a title, 40 px in the picker                                                                                          |
| States      | In the rail the open workspace has the 10% ground and its avatar at full strength; the others sit at 55% until hovered. In the picker the chosen one has an ink ring                                                   |
| Picker      | In the workspace's settings, all of them in one wrapping row, saved at once. Arrows move, Enter picks, so moving through them saves nothing                                                                            |

## Workspace order

Requested directly, without a drawn round. One order everywhere; the rail shows the first few.

| Part            | Decision                                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Where           | On the Workspaces page in Settings and in the rail's Workspaces menu, by dragging. Settings' sidebar lists them in that order but nothing drags there: grips beside the avatars crowded it |
| The page        | “Workspaces” in Settings' sidebar is an item, not a heading, above the workspaces themselves, with + on hover. Its page lists them in 40 px rows with a chevron that opens each one        |
| In the rail     | 1 to 7, set on the page, 3 to start with. The rest are in the menu                                                                                                                         |
| Grip and gap    | A muted grip before the avatar, with the grab hand, and a gap where the rail stops. Only the page says it in words; in the menu a line of text was tried and dropped                       |
| While dragging  | The row lifts onto a solid ground and the others slide aside. Escape puts it back. A drag never opens or switches a workspace, and the menu stays open                                     |
| Without a mouse | ⌥↑ and ⌥↓ move the focused workspace; screen readers hear its new place                                                                                                                    |
| New workspaces  | Added at the end                                                                                                                                                                           |

## Workspace appearance

Requested directly, without a drawn round. A workspace can have its own look in place of the app's.

|                | Decision                                                                                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation     | In Settings, a workspace's row unfolds its pages under it (Appearance, one level in), with a chevron at its end. One is open at a time; picking the open one again folds it |
| Page           | One switch, Custom appearance, off by default. On, every setting of the app's Appearance page shows under it, the mascot too                                                |
| First time     | Starts as a copy of the app's look, image included, so turning it on changes nothing yet. Turning it off keeps the choices                                                  |
| Switching      | The look changes in the same paint as the tabs and library. Images are loaded ahead, so nothing flashes                                                                     |
| Preview window | Shows the look being edited, whichever workspace is open                                                                                                                    |

## Switch · round 1

Its look and colours are superseded by Switch · round 2.

The switch's own look, and how it sits with a select when one thing is both “which” and “on or off” (`exploration/switch-round1.html`), drawn on Settings rows, sidebar rows and the Workflows sidebar. Research (Notes, Research tab): NN/g and Primer on switches that act at once, Apple's HIG on switches and checkboxes in macOS, GNOME and PatternFly, the WAI-ARIA switch pattern, WCAG 2.2's non-text contrast (1.4.11) and use of colour (1.4.1), and macOS's “Show toggle on/off labels”. Twenty-six looks were compared in every state, in both themes: five first (Ink, Lifted, Sage, Marked, Outline), then shape, colour, material and signal variants and their mixes. Five ways to pair a select with a switch were compared in the Workflows sidebar.

|                  | Decision                                                                                                                                                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Look             | **Squircle + Sweep**: the fields' corner carried to the switch, and ink that fills the track from the start edge as the knob travels                                                                                             |
| Sizes            | S 26 × 16 (knob 12, radii 5 and 3) in 26 px rows, M 32 × 18 (14; 6 and 4) in the frame and Settings, L 38 × 22 (18; 8 and 6) on pages. 2 px inset, corners concentric                                                            |
| Colour           | Off: track 15% ink, knob 75% ink. On: ink fill, knob `surface`. No sage: it marks what is yours, not what is on                                                                                                                  |
| Motion           | Fill and knob share 200 ms (`--hk-motion-switch`) on `--hk-ease`, so the fill's edge stays under the knob. Once on, the track takes the fill's colour (no grey at the corners). Reduced motion: none                             |
| Hover, press     | Hover one step on what shows: the track 15 → 20% when off, the fill to 86% ink when on. Press widens the knob 4 px toward its travel                                                                                             |
| Disabled         | Its own colours, not 42% opacity: off track 8%, knob 34%; on fill 34%, knob `surface`. At 42% the off knob nearly vanished on the dark ground                                                                                    |
| Focus            | The ring, 2 px at 2 px, keyboard only                                                                                                                                                                                            |
| Label            | Always a visible name beside it, which is also a target; never “On” or “Off” as the name                                                                                                                                         |
| Select + switch  | **Switch, then the list** (W2): a row with the setting's name and the switch, the select under it. The list stays usable while off; picking from it turns the switch on. Turning off keeps the pick, so one click brings it back |
| “None” in a list | Where a choice includes none and is set once (a default in Settings), “Off” as the list's first item instead of a switch (W4)                                                                                                    |

Ink (the provisional switch) was the safe choice and stays the base: Squircle squares it to the 7 px fields so it reads as Hanoki's rather than iOS's, and Sweep gives it motion that belongs to ink. Lifted, Well and Gradient were raised or shiny in an app of flat grounds (Bezel was dropped for the same reason). Every sage variant spent the colour that means yours on “on”. Rail's knob overhangs its track and misaligns rows (Material dropped it in M3). Outline reached 3:1 at rest only with an edge; the knob already carries the state. Words was wide and breaks in other languages. Brush was the most memorable and too much repeated twenty times in Settings. A tick in the knob (Tick) is the candidate for increased contrast. Beside (today's) left the switch unnamed on screen; Inside put two targets in one field's shape; a joined toggle borrowed the segmented join and a power icon.

## Switch · round 2

The switch takes the tint, with a little depth (`exploration/switch-round2.html`, 17 variants beside round 1's, and `exploration/switch-round3.html`, the chosen one in every state). Founder: the switch should pick up the theme, and feel cozier. This amends round 1's Look, Colour, Hover and Disabled, and its “flat grounds” reason for dropping raised and gradient looks: the send button already carries light and grain, and the switch now belongs with it. Sizes, corners, press, focus, labels and the select pairing stay.

|           | Decision                                                                                                                                                                                                                     |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Look      | **Dusk**: a slightly sunk track, a gradient fill and a softly raised squircle knob                                                                                                                                           |
| Fill      | The tint, with a touch (22%) of the second hue at the start edge, gone by 30%; the second is the image's other colour, or 50° away. At 100°, lightness 0.56 to 0.61. The canvas grain over it at 40%, overlay, a 128 px tile |
| Knob      | Dim when off, paper when on, in both themes                                                                                                                                                                                  |
| Off track | The knob's colour at 24% (32% hovered, 12% disabled) with a 1 px edge at 26%, so it steps away from any ground                                                                                                               |
| Neutral   | A warm grey with little chroma. No sage: it marks what is yours, not what is on                                                                                                                                              |
| Themes    | Tinted in dark and light. The switch is the first control to take the tint in light, where the grounds stay neutral                                                                                                          |
| Motion    | The fill stays still and is uncovered under the knob, 200 ms (`--hk-motion-switch`) on `--hk-ease`. Reduced motion: none                                                                                                     |
| Hover     | The track one step when off; the fill a little deeper when on                                                                                                                                                                |
| Disabled  | Its own flat colours: no gradient, grain or shadow                                                                                                                                                                           |
| Contrast  | At least 3:1 for the knob on its track, in both themes, on solid grounds and on a canvas like the founder's                                                                                                                  |
| Tokens    | `--hk-switch-*` in `semantic.css`: formulas once, lightness per theme                                                                                                                                                        |

Changed after use on an image: the fill ran the whole way from the second hue, and a magenta second colour turned a blue theme's switches purple; the off track was solid and vanished on a canvas of its own lightness. The round 3 page shows both as first drawn.

Tried and dropped: flat tints (Washed ink, Midtone, Lamp), other knobs (nubs, ridges, a keycap, a dimple, clay), and other gradients (Top light, Two lights, Ember). Nubs read as dice at real size and got busy down a page of settings.

## Composer material · round 1

The composer's own material, so it stands apart from your messages and sits well on a new chat's glow (`exploration/composer-material-round1.html`).

|                      | Decision                                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------------------------- |
| Material             | **Glass**: the page's colour (`surface`) at 72%, an 18 px blur at 120% saturation. Your messages keep `raise`  |
| Edge                 | 0.5 px ink, 9% in dark and 10% in light, with a 1 px highlight along the top inside                            |
| Shadow               | Soft: a 2 px contact shadow and a 28 px (dark) or 24 px (light) drop below                                     |
| Holding the caret    | The edge goes to 16% in dark and 18% in light, 120 ms. No ring                                                 |
| Reduced transparency | Solid `surface`                                                                                                |
| Tokens               | `--hk-composer`, `--hk-composer-shadow`, `--hk-composer-shadow-focus` (`bg-hk-composer`, `shadow-hk-composer`) |

On a see-through page (`data-hk-page="clear"`) the ground is 95%: the mask that fades content under the page's head keeps the blur from hiding the text behind the composer.

This amends the Composer round's “the material of your messages” and Menus' “grounds and cards stay solid” for the composer.

## Send button · round 1

The composer's send button (`exploration/send-button-round1.html`, D3).

|                 | Decision                                                                                                                                        |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Ground          | Light-theme ink (`#1D1C1A`) in both themes, a paper arrow, a 0.5 px edge of white at 10%. A tint replaces the ink and the lights (Theme colour) |
| Light           | Sage at 75% from the top left and earth at 95% from the bottom right, screen-blended at 85%                                                     |
| Grain           | The canvas grain at 35%, overlay                                                                                                                |
| Hover           | The light goes to 100% and grows to 115%, 180 ms                                                                                                |
| Nothing to send | `active` ground and a muted arrow, no light, grain or edge                                                                                      |
| Use             | `variant="send"` on Button, only for sending in the composer                                                                                    |
| Tokens          | `--hk-send`, `--hk-on-send`, `--hk-send-edge`, `--hk-send-glow` (`bg-hk-send`, `text-hk-on-send`, `shadow-hk-send`)                             |

## Controls on the canvas

Solid dark fields read as patches once an image or the desktop shows through the frame. They turn to glass there, and only there.

|               | Decision                                                                                                                                                                                            |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where         | Fields and secondary buttons on the frame, while a background image or a window material shows                                                                                                      |
| Material      | Ink at 9%, 13% on hover, 17% pressed or open; a 20 px blur at 130% saturation; a 1 px inner edge of ink at 5%. Over the bare panel it matches the solid fills                                       |
| Stays solid   | The default window, pages (unless made see-through, Theme colour), dialogs (Settings too: the tint, but no image, grain or window material) and popovers, and everything under reduced transparency |
| Bright images | The panel's colour is laid over the image until its bright parts (95th percentile) are no lighter than `#474747`, where muted text reads at 4.5:1. Dark images are untouched                        |
| Tokens        | `--hk-field*` choose between `--hk-solid-field*` and glass by `data-hk-canvas`; `--hk-field-backdrop`, `--hk-field-edge`                                                                            |

## Theme colour

A tint for the whole window, chosen by the person. Neutral stays the default. This amends “the app never turns green or brown” (Layout, Moss and Hinoki): neutral by default, tinted only by choice.

|                   | Decision                                                                                                                                                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choices           | Neutral, From background image, Custom. Custom works without an image                                                                                                                                                                                       |
| Method            | Every dark ground keeps its OKLCH lightness and takes the tint's hue, with chroma in step with lightness (up to 20% of it, 10% by default). Contrast stays within 2% of neutral                                                                             |
| Colour from image | Material Color Utilities ranks the image's colours; the first tints the grounds, never its palettes. An image without colour leaves the theme neutral                                                                                                       |
| New chat glow     | Follows the tint, a little stronger than sage and earth so it shows on a tinted page: the tint from the top left, the image's second colour (or a hue 50° away) from the bottom right. Neutral keeps sage and earth                                         |
| Send button       | The ground and both lights take the tint; the second light has a touch (30%) of the glow's second hue. The first light is darker than sage, since a light blue turns grey. The arrow stays paper. Neutral keeps ink, sage and earth                         |
| Switch            | Takes the tint in dark and light (Switch · round 2)                                                                                                                                                                                                         |
| Never tinted      | Text, sage and red. Sage means yours and red means danger, whatever the theme                                                                                                                                                                               |
| Page transparency | 0% by default, up to 80%: a blurred copy of the image, dimmed as the canvas dims it. Past that the page melts into the frame. Over a window material the page itself is see-through, and content fades out under its head. Solid under reduced transparency |
| Tokens            | `data-hk-tint`, `--hk-tint`, `--hk-tint-second` and `--hk-tint-strength` on the root; `--hk-page-ground` for the page                                                                                                                                       |
| Component         | `ColorField`: a field with the colour and its hex, the picker in a popover                                                                                                                                                                                  |

## Search

⌘K searched chats only, by exact letters, in a legacy dialog that didn't open with the sidebar closed. Built straight in the app from decided parts (the model picker's Frame and page, Dialogs, Empty states), without an exploration page, so its look is open to a round. Research: Superhuman, Retool and Mobbin on command palettes, Raycast and Linear on ranking and filters, and lists of generic AI-made design (pills, badges, icon tiles, gradients, accents as decoration), none of which it uses.

|                      | Decision                                                                                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Size                 | A dialog of its own size, 640 × 464 px, not L: it is glanced at, not worked in. The height never changes, so the field stays put                                                                              |
| Finds                | Every item and folder in the workspace, by name. A folder's name also finds what is inside, last                                                                                                              |
| Matching             | Forgives typos, accents (“zolw” finds “Żółw”) and word order. Best match first, whatever its type; the most recent on a tie. Names with only some of the words show when nothing has them all                 |
| Marks                | The letters found are semibold in full ink. No colour. A misspelling marks nothing                                                                                                                            |
| Row                  | Type icon, name, folder path in muted, age at the end. A tick for the open item. No type label: the icon says it (and names it for screen readers)                                                            |
| Filters              | Words under the field: Everything, Chats, Notes, Workflows, Terminals, Folders. ⇥ and ⇧⇥ step through them. Filters without a match dim. No counts: they pushed the filters about while typing                |
| At rest              | The most recent items. The first that isn't already open is highlighted, so ⌘K ↵ goes back                                                                                                                    |
| Keys                 | ↵ opens, ⌘↵ or ⌘-click in a new tab. ⌘K closes it again; Esc clears the text first. The cursor lands in what was opened                                                                                       |
| A folder             | Shows in the library, opening the sidebar if it is closed                                                                                                                                                     |
| Nothing              | Says so, and leads back to Everything when only the filter hides the matches                                                                                                                                  |
| Scope                | Doesn't open over another dialog, as nothing behind one may change                                                                                                                                            |
| Inside text          | Off each time search opens: it finds far more than names do and would bury them. “Inside text” at the end of the filters or ⌘F turns it on, and so does a button when no name matches. Never mixed with names |
| Text rows            | Two lines: the name, and the line with the words, semibold. One row a chat or note, its newest match, newest first. Only Everything, Chats and Notes are left as filters                                      |
| Text matching        | Every word in the same message or note, from its start (“light” finds “lighthouse”). Forgives accents, not typos. From two letters. Reasoning and tool results are left out                                   |
| Opening a text match | Scrolls the chat to the word and lights the message, switching to its branch. A note opens at its top                                                                                                         |

Grouping results by type was rejected: it pushes the best match below weaker ones. Open: finding the word in an opened note, all workspaces at once, actions and settings.

## Empty states · round 1

Four directions in the right sidebar and in every other place (`exploration/empty-state-round1.html`): Words (a title and a line, nothing drawn), Outline (the list's shape fading out), **Stem** and Island (the words on a soft block with an icon). Stem won: it shows what the list will hold and is no taller than the words alone. Outline reads as loading; Island looks like one more field.

|               | Decision                                                                                                                                     |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Drawing       | The list's own two icons, muted at 70%, joined by a 1 px line in the twig's grey: you and a reply for Messages, a reply and a pin for Pinned |
| Place         | Icons in the rows' icon column (20 px), words on the name edge (44 px). Centred in dialogs and pages, the stem lying flat above the words    |
| Words         | A title in ink that says what is empty; one muted line on what will appear, or how to fill it                                                |
| Button        | Secondary, under the words, only when the next step can be taken right there: New chat in Activity (opens a new tab), none in Pinned         |
| Nothing found | A filter without a match is passing: words and a way out (“Clear filter”, “Show every type” in Activity), no stem                            |
| Loading       | Nothing is shown until the list is known to be empty                                                                                         |
| Entrance      | The words rise 4 px, the line grows from the first icon to the second, once, about 0.7 s. None under reduced motion                          |
| Component     | `Empty` in `@hanoki/ui`. In use: Messages, Pinned, Activity, the library's filter, the chat map, Refine                                      |

This gives the grey line a second use beside the library's twig, which shows the way to the open item. The two never meet: a stem only shows where there are no rows.

## New tab

Making a chat used to save it at once, so trying the button twice left two empty chats in the library. Now nothing is saved until there is something to save.

| Part            | Decision                                                                                                                                                                                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New tab button  | + at the start of the top bar, before the tabs, so it never moves. Stays there when the tabs are in the sidebar. Not in the rail                                                                                                                                                             |
| Keys            | ⌘T and ⌘N both open it                                                                                                                                                                                                                                                                       |
| The page        | The composer at the bottom, exactly where a chat has it, with the cursor in it. Above it Note, Terminal, Workflow and Empty chat, and above those five recent items. The small mark, without words, in the space left                                                                        |
| Sending         | Makes the chat in the same tab and sends the message                                                                                                                                                                                                                                         |
| Picking a type  | The tab becomes that item. With text in the composer, it opens in a tab of its own and the text stays                                                                                                                                                                                        |
| Right sidebar   | The same panels as beside a chat, setting up the chat the first message makes: model, thinking, system prompt, temperature, workflow. Messages and Pinned say they are empty. Not hidden, so the page keeps its width when the message goes. A tab with a system prompt counts as written in |
| Empty chat      | For setting a chat up before writing. Takes the text and the chosen model along                                                                                                                                                                                                              |
| Only one blank  | Opening a new tab goes to the blank one if there is one. Anything opened from a blank new tab takes its place                                                                                                                                                                                |
| Unsent text     | Belongs to the tab: kept through a restart, back with ⇧⌘T after closing. A tab with text is never replaced                                                                                                                                                                                   |
| From a folder   | “New chat” in a folder's menu opens the page and says where the chat goes                                                                                                                                                                                                                    |
| No tabs open    | The same page, without a tab                                                                                                                                                                                                                                                                 |
| Old empty chats | With three or more, the page offers once per workspace to clear them out, listing them first. Only chats with no messages, no draft, no title and no setup                                                                                                                                   |

## Dragging tabs

Built without a design round, from what browsers and editors do. The tab under the pointer is a copy above the window, so a narrow strip never cuts it off.

| Part            | Decision                                                                                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| On the strip    | The tab slides along it and the others make room. It holds on until the pointer is 16 px off, so a shaky reorder never splits the page                         |
| Onto the page   | Opens beside the pane under the pointer: left, right, above or below. The tab goes away, a split moves whole. Nothing shows on the page until the tab is on it |
| No center zone  | Replacing would close what is there; a swap would only look like a reorder                                                                                     |
| Narrow panes    | Under 566 px there is no room for two side by side, so only above and below                                                                                    |
| The open tab    | Only reorders: it can't open beside itself                                                                                                                     |
| Back out        | Dragging a pane's head onto the strip gives it a tab of its own, right after the split                                                                         |
| Without a mouse | “Open beside current tab” in the tab's menu                                                                                                                    |

## Page head

The bar at the top of a chat, a note or any other item. Three were tried on the real pages, at rest, hovered, scrolled, split and over a background image: a compact bar, the path and title in an island with the same fade, and the island alone as glass with no bar.

| Part     | Decision                                                                                                                                                        |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Size     | 36 px, with 24 px controls 6 px in on every side, so their 6 px corners follow the page's 12 px. Sidebar heads are the same, so titles and buttons share a line |
| Type     | 12.5 px: the path muted, the title medium, not semibold. The page's own headings carry the weight                                                               |
| Hover    | The title's ground only, clear of the slash                                                                                                                     |
| Scrolled | Chats, new tabs and notes run under the head and fade out, solid to 28 px and clear by 48 px. Terminals and workflows sit below it                              |

Dropped: the island, because a ground that is always there draws the eye to the title; and glass without a bar, because text shows above and beside it while scrolling.

## Notifications · round 1

What the app says about something that just happened (`exploration/notifications-round1.html`): a chat moved, an export done, an error, an Undo. Research: Sonner for the stack, GNOME and Polaris on short titles and ten seconds for anything with a button, Primer's case against toasts (failures must stay), and WCAG 2.2.1 on time to act. Three shapes were compared on the same messages, in both themes and live in the window: Slip, Stem and Line. **Slip** won, with colour on the icon only, at the top right of the page. The old one was see-through because its ground read a variable that no longer exists.

| Part     | Decision                                                                                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ground   | A solid sheet, never glass: `pop`, the menus' edge and shadow, 12 px radius, 340 px wide. Buttons on it are tints of the ink, as the solid field colours are darker than the sheet         |
| Layout   | A 16 px icon at 14 px, the title medium beside it, the details muted under it. Text wraps and is never cut. × is always there                                                              |
| Colour   | The icon only. Plain: the thing's own icon, muted. Done: a tick in `success`. Warning: `warn`. Danger: `danger`. Work: the spinner, muted. The ground and the words never change           |
| Buttons  | Size S. One sits on the title's line, secondary. Two sit under the words, the second ghost and only closing. Never red                                                                     |
| Undo     | Pressing it turns the same notification into what happened (“Note removed”) for 2.5 seconds                                                                                                |
| Time     | 5 seconds; 10 with a button or a warning. Danger, work and questions stay until closed. The clock stops under the pointer, with the keyboard in it, and while the window is behind another |
| Place    | Top right of the page: 12 px from its right edge, 44 px from its top, under the head. It moves with the right sidebar and stays clear of the composer                                      |
| Stack    | Newest in front, two more peeking 8 px below. Pointing at it or reaching it from the keyboard opens the stack with 8 px gaps                                                               |
| Motion   | In from 10 px above, in the dialogs' time; out by fading. The rest glide                                                                                                                   |
| Keyboard | F6 goes to the newest and back, Tab through its buttons, Esc closes it. Danger is read out at once, the rest when there's a pause                                                          |
| New note | “Note created”, in which folder, with Undo. The offer goes as soon as the note has text or a name, and a note with either is never removed                                                 |

Dropped: Stem (a row more for every button, and a third meaning for the twig), Line (an error's reason gets cut off), a tinted ground (a small problem looked like an alarm), a time-left bar, and the bottom right (over Send) and bottom centre (over the last lines).

## Music player

The player for a song in a reply or a note. Round 1 (`exploration/music-player-round1.html`) tried timelines on the real card; round 2 (`exploration/music-player-round2.html`) mixed the two best, Ripple's wave and Lamp's light, and added seven more ideas. The mix, **Moonlit**, won.

| Part     | Decision                                                                                                                                                              |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Card     | 56 px on `island`: the cover, the name with the artist muted, the time, More. Under 300 px or so the full length goes, the time stays                                 |
| Play     | On the cover, under a scrim. Without a cover, or when it fails, the same square in `hover`                                                                            |
| Knob     | The switch's: a 12 × 14 px rounded square, 4 px wider while dragged                                                                                                   |
| Line     | The switch's fill, lighter toward the knob. While it plays, the last 150 px are a wave that grows toward the knob; the track starts at the knob, never under the wave |
| Light    | The tint around the knob, with grain in the dark. Faint at rest, full while playing                                                                                   |
| More     | What the right click offers: Open, Show in Finder and Copy path in a chat; Open and Delete in a note. Speed is left out                                               |
| Keyboard | Arrows move 5 seconds, Page Up and Page Down 30, Home and End to the ends                                                                                             |
| At rest  | The wave settles into a line when paused, dragged or loading, and is always a line with reduced motion                                                                |

Speed: the wave is 48 frames drawn once and slid past a window 20 times a second, by a timer that stops when paused, off screen or in a hidden window. Measured in Electron at 60 Hz, renderer and GPU together, in ms of CPU per second of playing: the old player 282, this one 80 to 105, the audio alone 12. Paused it costs nothing, and off screen only the audio. Files are read when a player comes near the screen: with 60 songs on a page, 5 instead of 60.

Dropped: redrawing the wave on every frame (twice the cost for the same picture), a canvas, and Media Chrome for sound, which moved its line by layout 60 times a second.

## Open

- Notifications: light mode, moves and trash in the library (its Undo line at the sidebar's foot isn't built and could be one of these).
- Activity: light mode, all workspaces at once, system notifications and the dock badge, snooze (until a time or until something new happens).
- Bundle Inter (`@fontsource-variable/inter`) and Geist Mono with `@hanoki/ui`, so the fallbacks exist on Linux.
- Design rounds for tool steps and workflow runs.
- Flat sidebars in light mode, and what `bg` is for now that the dark window uses `panel`.
- Light mode grounds: the light `panel` sits halfway between `bg` and `surface` for now; tune the light steps when light mode gets its own round.
- Spacing tokens for the rules in `SYSTEM.md` (Spacing and alignment), the radius scale; components and UI patterns.
- The open item when it is scrolled out of the list: a quiet mark at the list's edge that scrolls to it is a candidate.
- This chat: Chat settings (temperature, length and the rest), the saved prompts library, the map while a reply is being written, light mode.
- Buttons and fields: number fields with steppers, segmented controls, checkboxes and radios, and the fields' light mode in use.
- Switch: a tick in the knob under `prefers-contrast: more`; the select's value and the steps muted while a workflow is off (W2 drew both).
- Context menus: Settings › Translation (your languages, the model used, translating automatically), the popover for a translated selection, and the icon set for key actions in Hugeicons.
- Dialogs: light mode's scrim and dim (one dark value for now), the map's own look, the sidebar's small map.
- Settings: each section's own round (Appearance, a provider, a workspace, Tools), Appearance behind the scrim (a lighter scrim or a preview inside), first run with no provider.
