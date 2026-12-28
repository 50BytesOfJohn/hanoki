const BLOCK_SIGNS = [
  /^#{1,6}[ \t]+\S/m,
  /^ {0,3}(?:```|~~~)/m,
  /^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\S.*(?:\n[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+\S|\n*$)/m,
  /^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]/m,
  /^ {0,3}>[ \t]?\S/m,
  /^\|?.*\|.*\n[ \t]*\|?[ \t]*:?-{3,}:?[ \t]*(?:\|[ \t]*:?-{3,}:?[ \t]*)*\|?[ \t]*$/m,
];

const INLINE_SIGNS = [
  /(?<![\w*])\*\*(?=\S)[^\n]+?(?<=\S)\*\*(?![\w*])/,
  /!?\[[^\]\n]*\]\((?:<[^>\n]+>|[^\s()]+(?:\([^\s()]*\))?)(?:[ \t]+"[^"\n]*")?\)/,
  /\[\[[^[\]\n]+\]\]/,
  /(?<!`)`[^`\n]+`(?!`)/,
  /(?<![\w=])==(?=\S)[^\n=]+(?<=\S)==(?![\w=])/,
  /(?<![\w~])~~(?=\S)[^\n]+?(?<=\S)~~(?![\w~])/,
];

/** Whether plain text was written as Markdown, as when it comes from a chat or a text file. */
export function looksLikeMarkdown(text: string): boolean {
  if (text.length > 2_000_000) return false;
  return [...BLOCK_SIGNS, ...INLINE_SIGNS].some((sign) => sign.test(text));
}
