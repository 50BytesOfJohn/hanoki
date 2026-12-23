// Runs in its own process (see parser.ts): a broken or hostile document can only take this down.
import { parseDocument, type ParsedDocument, type ParseRequest } from "./parse-document";

export type ParseReply = { ok: true; result: ParsedDocument } | { ok: false; error: string };

process.parentPort.once("message", ({ data }: { data: ParseRequest }) => {
  parseDocument(data).then(
    (result) => reply({ ok: true, result }),
    (error: unknown) =>
      reply({ ok: false, error: error instanceof Error ? error.message : String(error) }),
  );
});

function reply(message: ParseReply) {
  process.parentPort.postMessage(message);
}
