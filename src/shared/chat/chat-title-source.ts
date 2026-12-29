/**
 * The opening message names the chat, but its specifics often sit after a long
 * shared setup, so it gets most of the room. The next few show where it went.
 */
const FIRST_USER_LENGTH = 4_000;
const FOLLOW_UP_LENGTH = 500;
const FOLLOW_UP_COUNT = 3;

export interface ChatTitleMessage {
  role: string;
  text: string;
}

function humanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Keeps the start and the end: instructions can come before or after pasted text. */
function clip(text: string, length: number): string {
  if (text.length <= length) return text;
  const tail = Math.floor(length / 4);
  return `${text.slice(0, length - tail)} […] ${text.slice(-tail)}`;
}

export function buildChatTitleSource(messages: readonly ChatTitleMessage[]): string | null {
  const textsOf = (role: string) =>
    messages
      .filter((message) => message.role === role)
      .map((message) => humanText(message.text))
      .filter(Boolean);

  const [first, ...rest] = textsOf("user");
  const lines: string[] = [];
  if (first) {
    lines.push(`User: ${clip(first, FIRST_USER_LENGTH)}`);
    for (const text of rest.slice(0, FOLLOW_UP_COUNT)) {
      lines.push(`User: ${clip(text, FOLLOW_UP_LENGTH)}`);
    }
  } else {
    const reply = textsOf("assistant")[0];
    if (!reply) return null;
    lines.push(`Assistant: ${clip(reply, FOLLOW_UP_LENGTH)}`);
  }

  // Ending on the task keeps smaller models from answering the chat instead.
  return `<chat>\n${lines.join("\n")}\n</chat>\n\nName this chat.`;
}

export function firstUserTitleLine(messages: readonly ChatTitleMessage[]): string | null {
  const first = messages.find((message) => message.role === "user");
  if (!first) return null;
  const line = humanText(first.text);
  return line.length > 0 ? line : null;
}
