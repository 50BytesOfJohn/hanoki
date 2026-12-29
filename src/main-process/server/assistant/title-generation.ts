import { generateText } from "ai";
import {
  buildChatTitleSource,
  firstUserTitleLine,
  type ChatTitleMessage,
} from "@shared/chat/chat-title-source";
import { sanitizeGeneratedTitle, titleFromModelText } from "@shared/chat/chat-title";
import { getAttachmentNames } from "@shared/chat/attachments";
import type { HanokiUiMessage } from "@shared/chat/message-metadata";
import { getTiptapMessageDisplayText } from "@shared/tiptap/extensions";
import type { ItemTitleUpdatedEvent } from "@shared/events";
import {
  buildMarkdownTitleSource,
  isReplaceableItemTitle,
  shouldCommitGeneratedTitle,
} from "@shared/markdown/title-source";
import { getItemById, updateItemTitle } from "../../chat-tree/repository";
import { listMessagesByChatId, type MessageRow } from "../../messages/repository";
import { readSumiSettings } from "../../services/settings-service";
import { SUMI_CHAT_TITLE_INSTRUCTIONS, SUMI_MARKDOWN_TITLE_INSTRUCTIONS } from "./features";
import {
  createSumiLanguageModel,
  getSumiReasoningSettings,
  resolveConfiguredSumiModel,
  withLightestThinking,
} from "./sumi-model";

interface GenerateSumiItemTitleInput {
  itemId: string;
  sourcePrompt?: string | null;
  mode?: "auto" | "explicit";
}

/** Room for models that think by default: a tight limit is spent before the title. */
const TITLE_MAX_OUTPUT_TOKENS = 2_000;

const pendingTitleGenerations = new Map<string, Promise<ItemTitleUpdatedEvent | null>>();

function pendingTitleKey(itemId: string, mode: "auto" | "explicit"): string {
  return `${itemId}:${mode}`;
}

export function generateSumiItemTitle({
  itemId,
  sourcePrompt,
  mode = "explicit",
}: GenerateSumiItemTitleInput): Promise<ItemTitleUpdatedEvent | null> {
  const key = pendingTitleKey(itemId, mode);
  const pending = pendingTitleGenerations.get(key);
  if (pending) {
    return pending;
  }

  const generation = generateItemTitle(itemId, sourcePrompt?.trim() || null, mode);
  pendingTitleGenerations.set(key, generation);
  const cleanup = () => {
    if (pendingTitleGenerations.get(key) === generation) {
      pendingTitleGenerations.delete(key);
    }
  };
  void generation.then(cleanup, cleanup);

  return generation;
}

async function generateItemTitle(
  itemId: string,
  sourcePrompt: string | null,
  mode: "auto" | "explicit",
): Promise<ItemTitleUpdatedEvent | null> {
  const settings = readSumiSettings();
  if (!settings.titleGeneration.enabled) {
    throw new Error("Sumi title generation is disabled.");
  }

  const modelTarget = resolveConfiguredSumiModel(settings.titleGeneration.model);
  if (!modelTarget) {
    throw new Error("The configured Sumi title model is unavailable.");
  }

  const item = getItemById(itemId);
  if (!item || item.type === "terminal" || item.type === "workflow") {
    throw new Error("Item not found or unsupported.");
  }

  const titleAtStart = item.title;
  if (mode === "auto" && !isReplaceableItemTitle(titleAtStart)) {
    return null;
  }

  const chatMessages: ChatTitleMessage[] | null =
    item.type === "chat"
      ? sourcePrompt
        ? [{ role: "user", text: sourcePrompt }]
        : listMessagesByChatId(item.id).map((message) => ({
            role: message.role,
            text: extractMessageText(message),
          }))
      : null;
  const source =
    item.type === "chat"
      ? buildChatTitleSource(chatMessages ?? [])
      : buildMarkdownTitleSource(item.data.markdown);
  if (!source) {
    throw new Error("Add content before generating a title.");
  }

  const languageModel = await createSumiLanguageModel(modelTarget);
  if (!languageModel) {
    throw new Error("The configured Sumi title model could not be started.");
  }

  const kind = item.type === "chat" ? "chat" : "note";
  let title: string | null = null;
  try {
    const { text } = await generateText({
      model: languageModel,
      instructions:
        item.type === "chat" ? SUMI_CHAT_TITLE_INSTRUCTIONS : SUMI_MARKDOWN_TITLE_INSTRUCTIONS,
      prompt: source,
      temperature: 0.4,
      ...getSumiReasoningSettings(withLightestThinking(modelTarget), TITLE_MAX_OUTPUT_TOKENS),
    });
    title = titleFromModelText(text, kind);
  } catch {
    title = null;
  }
  if (!title && chatMessages) {
    const line = firstUserTitleLine(chatMessages);
    title = line ? sanitizeGeneratedTitle(line, "chat") : null;
  }
  if (!title) {
    throw new Error("Sumi returned an invalid item title.");
  }
  const current = getItemById(item.id);
  if (!current || !shouldCommitGeneratedTitle(mode, titleAtStart, current.title)) {
    return null;
  }

  const updatedItem = updateItemTitle(item.id, title, titleAtStart);
  if (!updatedItem) return null;

  return {
    type: "item:title-updated",
    itemId: updatedItem.id,
    itemType: updatedItem.type,
    workspaceId: updatedItem.workspaceId,
    title: updatedItem.title,
    previousTitle: titleAtStart,
  };
}

function extractMessageText(message: MessageRow): string {
  const parts = message.parts as HanokiUiMessage["parts"];
  return (
    getTiptapMessageDisplayText({ parts, role: message.role }).trim() ||
    getAttachmentNames({ parts })
  );
}
