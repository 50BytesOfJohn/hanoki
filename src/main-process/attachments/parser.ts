import path from "node:path";
import { utilityProcess } from "electron";

import type { ParsedDocument, ParseRequest } from "./parse-document";
import type { ParseReply } from "./parse-worker";

const PARSE_TIMEOUT_MS = 60_000;

/** Reads a document in a separate process, so a bad file can't freeze or crash the app. */
export function parseInProcess(request: ParseRequest): Promise<ParsedDocument> {
  return new Promise((resolve, reject) => {
    const child = utilityProcess.fork(path.join(__dirname, "parse-worker.cjs"), [], {
      serviceName: "Hanoki document reader",
      env: {},
      stdio: "ignore",
    });
    const timer = setTimeout(
      () => finish(() => reject(new Error("Reading the document took too long."))),
      PARSE_TIMEOUT_MS,
    );
    let isDone = false;
    const finish = (settle: () => void) => {
      if (isDone) return;
      isDone = true;
      clearTimeout(timer);
      settle();
      child.kill();
    };

    child.once("spawn", () => child.postMessage(request));
    child.once("message", (reply: ParseReply) =>
      finish(() => (reply.ok ? resolve(reply.result) : reject(new Error(reply.error)))),
    );
    child.once("exit", (code) =>
      finish(() => reject(new Error(`The document reader stopped (${code}).`))),
    );
  });
}
