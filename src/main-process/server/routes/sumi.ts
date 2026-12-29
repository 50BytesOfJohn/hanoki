import { Hono } from "hono";
import { generateText, smoothStream, streamText } from "ai";
import { isReasoningEffort, type ReasoningEffort } from "@shared/models/reasoning";
import { parseChatId } from "@shared/chat/chat-id";
import {
  GRAMMAR_FIX_MAX_CHARS,
  type GrammarFixRequest,
  type GrammarFixSegments,
} from "@shared/sumi/grammar-fix";
import {
  BUILT_IN_REFINE_PRESETS,
  REFINE_NOTE_MAX_CHARS,
  type RefineRequest,
  type RefineResponse,
} from "@shared/sumi/refine";
import {
  TRANSLATION_MAX_CHARS,
  buildTranslationInstructions,
  getTranslationLanguage,
} from "@shared/sumi/translation";
import { getModelById } from "../../models/repository";
import { readSumiSettings } from "../../services/settings-service";
import {
  SUMI_FEATURES,
  SUMI_GRAMMAR_FIX_INSTRUCTIONS,
  isSumiFeatureId,
} from "../assistant/features";
import { GrammarFixRejectedError, fixGrammarSegments } from "../assistant/grammar-fix";
import {
  buildRefineInstructions,
  readRefinedNote,
  shortenFileUrls,
} from "../assistant/refine-note";
import {
  createSumiLanguageModel,
  getSumiReasoningSettings,
  resolveConfiguredSumiModel,
  sumiModelAcceptsTemperature,
  type ResolvedSumiModel,
} from "../assistant/sumi-model";
import { generateSumiItemTitle } from "../assistant/title-generation";
import { getChatStreamErrorMessage } from "../chat-stream-error";

export function createSumiRoute() {
  const app = new Hono();

  app.post("/api/sumi", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return c.text("Request body must be an object.", 400);
    }

    const input = body as Record<string, unknown>;
    if (!isSumiFeatureId(input.feature)) {
      return c.text("Unsupported Sumi feature.", 400);
    }
    if (typeof input.prompt !== "string" || input.prompt.trim().length === 0) {
      return c.text("Prompt is required.", 400);
    }
    if (
      input.modelId !== undefined &&
      (typeof input.modelId !== "string" || input.modelId.trim().length === 0)
    ) {
      return c.text("modelId must be a non-empty string.", 400);
    }

    const settings = readSumiSettings();
    if (!settings.promptActions.enabled) {
      return c.text("This Sumi feature is disabled.", 403);
    }

    const modelTarget = resolveSumiModel(input.modelId, null, settings.promptActions.model);
    if (!modelTarget) {
      return c.text("The configured Sumi model is unavailable.", 400);
    }

    const languageModel = await createSumiLanguageModel(modelTarget);
    if (!languageModel) {
      return c.text("The configured Sumi model could not be started.", 400);
    }

    const result = streamText({
      abortSignal: c.req.raw.signal,
      model: languageModel,
      experimental_transform: smoothStream({ chunking: "word" }),
      instructions: SUMI_FEATURES[input.feature].system,
      prompt: input.prompt,
      ...getSumiReasoningSettings(modelTarget),
    });

    return result.toTextStreamResponse();
  });

  app.post("/api/sumi/grammar", async (c) => {
    const body = await c.req.json().catch(() => null);
    const request = body as Partial<GrammarFixRequest> | null;
    const segments = request?.segments;
    if (
      !Array.isArray(segments) ||
      segments.length === 0 ||
      !segments.every((segment) => typeof segment === "string")
    ) {
      return c.text("segments must be a non-empty array of strings.", 400);
    }
    if (segments.reduce((total, segment) => total + segment.length, 0) > GRAMMAR_FIX_MAX_CHARS) {
      return c.text("This text is too long to fix at once. Select a smaller part of it.", 413);
    }

    const settings = readSumiSettings();
    if (!settings.promptActions.enabled) {
      return c.text("This Sumi feature is disabled.", 403);
    }

    const modelTarget = resolveConfiguredSumiModel(settings.promptActions.model);
    const languageModel = modelTarget ? await createSumiLanguageModel(modelTarget) : null;
    if (!modelTarget || !languageModel) {
      return c.text("The configured Sumi model is unavailable.", 400);
    }

    const temperature = sumiModelAcceptsTemperature(modelTarget) ? 0 : undefined;
    const maxOutputTokens = Math.max(1024, segments.join("").length * 2);

    try {
      const corrected = await fixGrammarSegments(
        segments,
        (prompt) =>
          generateText({
            abortSignal: c.req.raw.signal,
            model: languageModel,
            instructions: SUMI_GRAMMAR_FIX_INSTRUCTIONS,
            prompt,
            temperature,
            ...getSumiReasoningSettings(modelTarget, maxOutputTokens),
          }),
        request?.startsMidSentence === true,
      );
      return c.json({ segments: corrected } satisfies GrammarFixSegments);
    } catch (error) {
      if (error instanceof GrammarFixRejectedError) {
        return c.text(error.message, 422);
      }
      const message = error instanceof Error ? error.message : "Sumi could not fix this text.";
      return c.text(message, 502);
    }
  });

  app.post("/api/sumi/translate", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return c.text("Request body must be an object.", 400);
    }

    const input = body as Record<string, unknown>;
    if (typeof input.text !== "string" || input.text.trim().length === 0) {
      return c.text("text is required.", 400);
    }
    if (input.text.length > TRANSLATION_MAX_CHARS) {
      return c.text("This message is too long to translate at once.", 413);
    }
    const language =
      typeof input.language === "string" ? getTranslationLanguage(input.language) : null;
    if (!language) {
      return c.text("language must be a supported language code.", 400);
    }
    if (
      input.modelId !== undefined &&
      (typeof input.modelId !== "string" || input.modelId.trim().length === 0)
    ) {
      return c.text("modelId must be a non-empty string.", 400);
    }

    if (
      input.reasoningEffort !== undefined &&
      input.reasoningEffort !== null &&
      !isReasoningEffort(input.reasoningEffort)
    ) {
      return c.text("reasoningEffort must be null or a known effort level.", 400);
    }

    const settings = readSumiSettings();
    // A model picked for this one translation works even with no default set.
    if (!settings.translation.enabled && input.modelId === undefined) {
      return c.text("Sumi translation is turned off. Turn it on in Settings › Sumi.", 403);
    }

    const modelTarget = resolveSumiModel(
      input.modelId,
      input.reasoningEffort ?? null,
      settings.translation.model,
    );
    if (!modelTarget) {
      return c.text("The translation model is unavailable.", 400);
    }

    const languageModel = await createSumiLanguageModel(modelTarget);
    if (!languageModel) {
      return c.text("The translation model could not be started.", 400);
    }

    const result = streamText({
      abortSignal: c.req.raw.signal,
      model: languageModel,
      experimental_transform: smoothStream({ chunking: "word" }),
      instructions: buildTranslationInstructions(language, settings.translation.prompt),
      prompt: input.text,
      temperature: sumiModelAcceptsTemperature(modelTarget) ? 0.3 : undefined,
      ...getSumiReasoningSettings(modelTarget, Math.max(2048, Math.ceil(input.text.length * 1.5))),
    });

    return result.toTextStreamResponse();
  });

  app.post("/api/sumi/refine", async (c) => {
    const body = await c.req.json().catch(() => null);
    const { markdown, presetId } = (body ?? {}) as Partial<RefineRequest>;
    if (typeof markdown !== "string" || markdown.trim().length === 0) {
      return c.text("There is nothing in this note yet.", 400);
    }
    const { prompt, restore } = shortenFileUrls(markdown);
    if (prompt.length > REFINE_NOTE_MAX_CHARS) {
      return c.text("This note is too long to change at once.", 413);
    }

    const { refine } = readSumiSettings();
    const preset = [...BUILT_IN_REFINE_PRESETS, ...refine.presets].find(
      (candidate) => candidate.id === presetId,
    );
    if (!preset) return c.text("This preset is gone.", 404);

    const modelTarget = resolveConfiguredSumiModel(refine.model);
    const languageModel = modelTarget ? await createSumiLanguageModel(modelTarget) : null;
    if (!modelTarget || !languageModel) {
      return c.text("This model is unavailable. Choose another one.", 400);
    }

    try {
      // Streamed only so a long note doesn't run into a provider's response timeout.
      const result = streamText({
        abortSignal: c.req.raw.signal,
        model: languageModel,
        instructions: buildRefineInstructions(preset.instructions),
        prompt,
        ...getSumiReasoningSettings(modelTarget),
      });
      let reply = "";
      let finishReason: string | null = null;
      for await (const part of result.fullStream) {
        if (part.type === "text-delta") reply += part.text;
        else if (part.type === "finish") finishReason = part.finishReason;
        else if (part.type === "error") throw part.error;
      }

      // The reply replaces the whole note, so one that was cut off must not get there.
      if (finishReason === "length") {
        return c.text("The model ran out of room before the end of the note.", 502);
      }
      const refined = restore(readRefinedNote(reply, markdown));
      if (!refined || !finishReason || ["error", "content-filter"].includes(finishReason)) {
        return c.text("The model didn't return the whole note.", 502);
      }
      return c.json({ markdown: refined } satisfies RefineResponse);
    } catch (error) {
      return c.text(getChatStreamErrorMessage(error), 502);
    }
  });

  app.post("/api/sumi/title", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return c.text("Request body must be an object.", 400);
    }

    const input = body as Record<string, unknown>;
    const parsedItemId = parseChatId(input.itemId);
    if (!parsedItemId.ok) {
      return c.text(parsedItemId.error.replace("Chat", "Item"), 400);
    }
    if (
      input.sourcePrompt !== undefined &&
      (typeof input.sourcePrompt !== "string" || input.sourcePrompt.trim().length === 0)
    ) {
      return c.text("sourcePrompt must be a non-empty string.", 400);
    }
    if (input.mode !== undefined && input.mode !== "auto" && input.mode !== "explicit") {
      return c.text("mode must be auto or explicit.", 400);
    }

    try {
      const event = await generateSumiItemTitle({
        itemId: parsedItemId.value,
        sourcePrompt: typeof input.sourcePrompt === "string" ? input.sourcePrompt : null,
        mode: input.mode === "auto" ? "auto" : "explicit",
      });
      if (!event) return c.body(null, 204);
      return c.json(event);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Sumi could not generate a title.";
      return c.text(message, 400);
    }
  });

  return app;
}

function resolveSumiModel(
  overrideModelId: unknown,
  /** Goes with the override; the configured model has its own. */
  overrideEffort: ReasoningEffort | null,
  configuredModel: Parameters<typeof resolveConfiguredSumiModel>[0],
): ResolvedSumiModel | null {
  if (typeof overrideModelId === "string" && overrideModelId.trim().length > 0) {
    const model = getModelById(overrideModelId);
    if (!model || model.lifecycleStatus !== "active") {
      return null;
    }

    return {
      providerId: model.providerId,
      providerModelId: model.providerModelId,
      reasoningEffort: overrideEffort,
    };
  }

  return resolveConfiguredSumiModel(configuredModel);
}
