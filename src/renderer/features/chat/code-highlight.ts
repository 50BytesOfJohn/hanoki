import { createCodePlugin, type HighlightOptions } from "@streamdown/code";

import { hanokiCodeTheme } from "./code-theme";

export type BundledLanguage = HighlightOptions["language"];

/** One highlighter for replies and notes: its grammars load once. */
export const codePlugin = createCodePlugin({ themes: [hanokiCodeTheme, hanokiCodeTheme] });

// Names people recognise, not file extensions (GUIDELINES.md, Voice).
export const LANGUAGE_NAMES = new Map(
  Object.entries({
    bash: "Shell",
    c: "C",
    cpp: "C++",
    cs: "C#",
    csharp: "C#",
    css: "CSS",
    diff: "Changes",
    go: "Go",
    html: "HTML",
    java: "Java",
    javascript: "JavaScript",
    js: "JavaScript",
    json: "JSON",
    jsx: "JSX",
    kotlin: "Kotlin",
    latex: "LaTeX",
    markdown: "Markdown",
    md: "Markdown",
    php: "PHP",
    py: "Python",
    python: "Python",
    rb: "Ruby",
    ruby: "Ruby",
    rust: "Rust",
    rs: "Rust",
    sh: "Shell",
    shell: "Shell",
    sql: "SQL",
    swift: "Swift",
    toml: "TOML",
    ts: "TypeScript",
    tsx: "TSX",
    typescript: "TypeScript",
    xml: "XML",
    yaml: "YAML",
    yml: "YAML",
    zsh: "Shell",
  }),
);

// Fences that usually hold writing rather than code wrap by default.
export const PROSE_LANGUAGES = new Set(["", "text", "txt", "plain", "plaintext", "markdown", "md"]);

export function languageName(language: string) {
  if (PROSE_LANGUAGES.has(language) && !LANGUAGE_NAMES.has(language)) return "";
  return LANGUAGE_NAMES.get(language) ?? language;
}
