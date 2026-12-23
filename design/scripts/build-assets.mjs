#!/usr/bin/env node
// Builds every Hanoki brand SVG and token file from one source of truth.
// Run from the repo root:  node design/scripts/build-assets.mjs
// PNG / .icns / .ico exports: design/scripts/export-icons.sh (after this script).

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = (rel, text) => {
  const p = join(ROOT, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text.trim() + "\n");
};

// ---------------------------------------------------------------------------
// The dark window and sidebars share one canvas. The reading surface sits above it.
// ---------------------------------------------------------------------------
export const COLORS = {
  light: {
    bg: "#F6F5F1",
    panel: "#F9F8F5",
    surface: "#FDFCFA",
    pop: "#FFFFFF",
    line: "#E0DDD6",
    ink: "#1D1C1A",
    muted: "#605D57",
    primary: "#1D1C1A",
    accent: "#5E7F62",
    success: "#4F6E53",
    warn: "#7A5A00",
    danger: "#B0352B",
  },
  dark: {
    bg: "#0F0F0F",
    panel: "#0F0F0F",
    surface: "#171717",
    pop: "#272727",
    line: "#2F2F2F",
    ink: "#E6E4DF",
    muted: "#B6B4AF",
    primary: "#E6E4DF",
    accent: "#B6C7A3",
    success: "#B6C7A3",
    warn: "#E0BE82",
    danger: "#FFAEA3",
  },
};
const ROLES = {
  bg: "Window: top bar and rails",
  panel: "Sidebars and inspectors",
  surface: "The page: editor, chat, cards",
  pop: "Menus, popovers and the model picker: one step above the page",
  line: "Borders and dividers",
  ink: "Body text and the logo",
  muted: "Secondary text",
  primary: "Main buttons (ink on light, paper on dark)",
  accent: "Current branch, kept, yours. Shapes and marks, not running text",
  success: "Kept, saved, done. Use for sage-coloured text",
  warn: "Warnings",
  danger: "Delete and errors only",
};
const ICON = {
  sage: "#DAE5AF",
  earth: "#AE702D",
  tile: "#171020",
  moss: "#708473",
  bark: "#49332E",
};

// Trace the master in its original 1254 px coordinates. Omit the grain in vectors.
const bush =
  "M298 814C206 814 226 687 295 608C339 559 397 539 450 560C481 476 561 409 647 409C722 409 791 459 814 531C901 488 1003 594 1003 717C1003 779 976 814 940 814Z";
const markInner = (ink) => {
  const gradient = `<defs><linearGradient id="bush" x2="95%" y2="85%"><stop stop-color="${ICON.sage}"/><stop offset="1" stop-color="${ICON.earth}"/></linearGradient></defs>`;
  return (ink ? "" : gradient) + `<path fill="${ink || "url(#bush)"}" d="${bush}"/>`;
};
const svg = (vb, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${title ? ` role="img" aria-label="${title}"` : ""}>${title ? `<title>${title}</title>` : ""}${body}</svg>`;

// ---------------------------------------------------------------------------
// Outfit 515 with the native i-dot. Preserve the proportions of the approved
// drawing (76 units tall, 138 units from the left edge of the bush to the h).
const WM = JSON.parse(readFileSync(join(ROOT, "brand/src/wordmark.json"), "utf8"));
const unit = WM.height / 76;
const pad = 5 * unit;
const wordmark = (ink, mark = null) => {
  const offset = mark ? 138 * unit : 0;
  const scale = 0.142 * unit;
  const bushGroup = mark
    ? `<g transform="translate(${-34 * unit} ${-125 * unit}) scale(${scale})">${markInner(mark === "mono" ? ink : null)}</g>`
    : "";
  return svg(
    `${-pad} ${-WM.height - pad} ${offset + WM.width + 2 * pad} ${WM.height + 2 * pad}`,
    bushGroup + `<path transform="translate(${offset} 0)" fill="${ink}" d="${WM.path}"/>`,
    "Hanoki",
  );
};

const SQ =
  "M300 100H724C870 100 924 154 924 300V724C924 870 870 924 724 924H300C154 924 100 870 100 724V300C100 154 154 100 300 100Z";
const tile = (path, transform) =>
  svg(
    "0 0 1024 1024",
    `<defs><linearGradient id="ground" x2="100%" y2="100%"><stop stop-color="${ICON.moss}"/><stop offset=".43" stop-color="${ICON.tile}"/><stop offset=".66" stop-color="${ICON.tile}"/><stop offset="1" stop-color="${ICON.bark}"/></linearGradient></defs>` +
      `<path fill="url(#ground)" d="${path}"/><g transform="${transform}">${markInner()}</g>`,
    "Hanoki",
  );
const L = COLORS.light;
// Keep the exported logo inks independent of the desktop theme.
const paper = "#ECE9E3";
for (const [name, color] of Object.entries({
  mark: null,
  "mark-dark": null,
  "mark-mono-ink": L.ink,
  "mark-mono-paper": paper,
  "mark-small": L.ink,
  "mark-small-dark": paper,
})) {
  out(`brand/logo/${name}.svg`, svg("174 165 894 894", markInner(color), "Hanoki"));
}
out("brand/logo/wordmark.svg", wordmark(L.ink));
out("brand/logo/wordmark-dark.svg", wordmark(paper));
out("brand/logo/lockup.svg", wordmark(L.ink, "gradient"));
out("brand/logo/lockup-dark.svg", wordmark(paper, "gradient"));
out("brand/logo/lockup-mono-ink.svg", wordmark(L.ink, "mono"));
out("brand/logo/lockup-mono-paper.svg", wordmark(paper, "mono"));
out("brand/icon/icon.svg", tile(SQ, "translate(100 100) scale(.6571)"));
out("brand/icon/icon-small.svg", tile(SQ, "translate(46 53) scale(.75)"));
out("brand/icon/icon-square.svg", tile("M0 0H1024V1024H0Z", "scale(.8166)"));
out(
  "brand/icon/favicon.svg",
  tile(
    "M224 0H800Q1024 0 1024 224V800Q1024 1024 800 1024H224Q0 1024 0 800V224Q0 0 224 0Z",
    "translate(-47 -38) scale(.9)",
  ),
);

const keys = Object.keys(ROLES);
out(
  "tokens/colors.json",
  JSON.stringify(
    {
      $description: "Hanoki colour tokens. Sumi grounds, Sage accent. Light and dark themes.",
      roles: ROLES,
      light: COLORS.light,
      dark: COLORS.dark,
      icon: ICON,
    },
    null,
    2,
  ),
);
// Tier 1 brand tokens for @hanoki/ui. Variables only on :root, so the app's own
// color-scheme is never touched. Theme scopes use data-hk-theme, never data-theme,
// which the legacy renderer CSS already styles.
const block = (pal, indent) => keys.map((k) => `${indent}--hk-${k}: ${pal[k]};`).join("\n");
out(
  "../packages/ui/src/styles/brand.gen.css",
  `/* Hanoki brand tokens (tier 1). Generated by design/scripts/build-assets.mjs. Do not edit by hand. */
:where(:root),
[data-hk-theme="light"],
[data-hk-theme="system"] {
${block(L, "  ")}
}

@media (prefers-color-scheme: dark) {
  :where(:root),
  [data-hk-theme="system"] {
${block(COLORS.dark, "    ")}
  }
}

[data-hk-theme="dark"] {
${block(COLORS.dark, "  ")}
}

/* The app icon's light, the same in both themes. Decoration only, never text or controls. */
:where(:root) {
  --hk-icon-sage: ${ICON.sage};
  --hk-icon-earth: ${ICON.earth};
}

[data-hk-theme="light"] {
  color-scheme: light;
}

[data-hk-theme="dark"] {
  color-scheme: dark;
}

[data-hk-theme="system"] {
  color-scheme: light dark;
}`,
);
console.log("Built logo, icon and token files in", ROOT);
