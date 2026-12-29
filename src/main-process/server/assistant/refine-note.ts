const FILE_URL_PATTERN = /hanoki-file:\/\/attachment\/[0-9a-f]{64}/g;
const SHORT_URL_PATTERN = /hanoki-file:\/\/(\d+)(?![\w/])/g;

export function buildRefineInstructions(instructions: string): string {
  return `You edit Markdown notes. The user's message is the note. Edit it, never reply to it.

${instructions}

Unless told otherwise above, keep the note's language, and leave links, images, [[note links]] and frontmatter as they are.
Return only the whole edited note, without comments or a code fence around it.`;
}

/** Long file addresses become short numbers for the model, which could miscopy one and lose the file. */
export function shortenFileUrls(markdown: string): {
  prompt: string;
  restore: (reply: string) => string;
} {
  const urls: string[] = [];
  const prompt = markdown.replace(FILE_URL_PATTERN, (url) => {
    if (!urls.includes(url)) urls.push(url);
    return `hanoki-file://${urls.indexOf(url) + 1}`;
  });
  return {
    prompt,
    restore: (reply) =>
      reply.replace(SHORT_URL_PATTERN, (short, id: string) => urls[Number(id) - 1] ?? short),
  };
}

/** The note out of a reply: without thinking some models write out, or a fence around it all. */
export function readRefinedNote(reply: string, source: string): string {
  const note = reply.replace(/^\s*<think>[\s\S]*?<\/think>/i, "").trim();
  if (/^\s*(```|~~~)/.test(source)) return note;
  const fenced = /^(`{3,}|~{3,})(?:markdown|md)?[ \t]*\n([\s\S]*)\n\1$/i.exec(note);
  return fenced ? fenced[2]!.trim() : note;
}
