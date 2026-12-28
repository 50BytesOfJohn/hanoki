import path from "node:path";

import { isAttachmentId, type ChatAttachment } from "@shared/chat/attachments";
import { IPC_CHANNELS } from "@shared/ipc";
import { openAttachment } from "../../attachments/open-attachment";
import { parseInProcess } from "../../attachments/parser";
import { importAttachment, reuseAttachment } from "../../attachments/store";
import { openMedia, showMediaInFolder } from "../../media/open-media";
import type { IpcHandlerContext } from "../core/context";
import { AppError } from "../core/errors";
import { registerInvokeHandler } from "../core/register-invoke-handler";

function parseName(input: unknown): string {
  if (typeof input !== "string" || input.length === 0 || input.length > 1024) {
    throw AppError.badRequest("File name must be a string of 1-1024 characters.");
  }
  return input;
}

function parseStoredFile([id, name]: unknown[]): [string, string] {
  if (!isAttachmentId(id)) throw AppError.badRequest("Invalid attachment.");
  return [id, parseName(name)];
}

function parseFilePath([filePath]: unknown[]): [string] {
  if (typeof filePath !== "string" || !path.isAbsolute(filePath)) {
    throw AppError.badRequest("Give the file's full path.");
  }
  return [filePath];
}

export function registerAttachmentsIpcModule(
  context: IpcHandlerContext,
  registeredChannels: Set<string>,
): void {
  registerInvokeHandler<[string, Uint8Array], ChatAttachment>(context, registeredChannels, {
    channel: IPC_CHANNELS.attachments.import,
    parseArgs: ([name, data]) => {
      if (!(data instanceof ArrayBuffer) && !(data instanceof Uint8Array)) {
        throw AppError.badRequest("File data must be binary.");
      }
      return [parseName(name), new Uint8Array(data)];
    },
    handler: (_context, _event, name, data) => importAttachment(name, data, parseInProcess),
  });

  registerInvokeHandler<[string, string], ChatAttachment>(context, registeredChannels, {
    channel: IPC_CHANNELS.attachments.reuse,
    parseArgs: parseStoredFile,
    handler: (_context, _event, id, name) => reuseAttachment(id, name),
  });

  registerInvokeHandler<[string, string], void>(context, registeredChannels, {
    channel: IPC_CHANNELS.attachments.open,
    parseArgs: parseStoredFile,
    handler: (_context, _event, id, name) => openAttachment(id, name),
  });

  registerInvokeHandler<[string], void>(context, registeredChannels, {
    channel: IPC_CHANNELS.attachments.openMedia,
    parseArgs: parseFilePath,
    handler: (_context, _event, filePath) => openMedia(filePath),
  });

  registerInvokeHandler<[string], void>(context, registeredChannels, {
    channel: IPC_CHANNELS.attachments.showMediaInFolder,
    parseArgs: parseFilePath,
    handler: (_context, _event, filePath) => showMediaInFolder(filePath),
  });
}
