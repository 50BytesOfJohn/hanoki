import { APICallError, isStepCount, jsonSchema, smoothStream, streamText, tool } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HanokiUiMessage } from "@shared/chat/message-metadata";

import { getChatStreamErrorMessage } from "./chat-stream-error";
import {
  createReplyRecoveryTransform,
  getFirstChunkTimeoutMs,
  isRetryableReplyError,
} from "./reply-recovery";

type StreamResult = Awaited<ReturnType<MockLanguageModelV3["doStream"]>>;
type StreamPart = StreamResult["stream"] extends ReadableStream<infer Part> ? Part : never;

const OVERLOADED = { message: "Overloaded", statusCode: 529 };

function finish(reason: "stop" | "tool-calls"): StreamPart {
  return {
    type: "finish",
    finishReason: { unified: reason, raw: reason },
    usage: {
      inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 1, text: 1, reasoning: 0 },
    },
  };
}

function text(delta: string): StreamPart[] {
  return [
    { type: "text-start", id: "t" },
    { type: "text-delta", id: "t", delta },
    { type: "text-end", id: "t" },
  ];
}

const toolCall: StreamPart = {
  type: "tool-call",
  toolCallId: "call-1",
  toolName: "lookup",
  input: "{}",
};

/** Mirrors the chat route; each entry of `attempts` answers one model call. */
function reply(attempts: StreamPart[][], options: { hang?: boolean; signal?: AbortSignal } = {}) {
  const signal = options.signal ?? new AbortController().signal;
  const execute = vi.fn(async () => "found");
  let calls = 0;
  const model = new MockLanguageModelV3({
    doStream: async () => {
      const parts = attempts[calls++] ?? [];
      return {
        stream: new ReadableStream<StreamPart>({
          start(controller) {
            controller.enqueue({ type: "stream-start", warnings: [] });
            for (const part of parts) controller.enqueue(part);
            if (!options.hang) controller.close();
          },
        }),
      };
    },
  });
  const tools = { lookup: tool({ inputSchema: jsonSchema<object>({ type: "object" }), execute }) };
  // A set: the SDK reports each error twice, once converting and once reading the stream.
  const errors = new Set<string>();

  const result = streamText({
    model,
    prompt: "Hello",
    tools,
    abortSignal: signal,
    timeout: { firstChunkMs: 1_000 },
    streamRetries: 0,
    stopWhen: isStepCount(5),
    experimental_transform: [
      createReplyRecoveryTransform<typeof tools>(signal),
      smoothStream<typeof tools>({ chunking: "line" }),
    ],
    onError: ({ error }) => (isRetryableReplyError(error) ? { retry: true } : undefined),
  });

  const ended = new Promise<{ message: HanokiUiMessage; isAborted: boolean }>((resolve) => {
    const stream = result.toUIMessageStream<HanokiUiMessage>({
      onError: (error) => {
        const message = getChatStreamErrorMessage(error);
        errors.add(message);
        return message;
      },
      onEnd: ({ responseMessage, isAborted }) => resolve({ message: responseMessage, isAborted }),
    });
    void (async () => {
      for await (const _ of stream);
    })();
  });

  return { ended, errors, execute, getCalls: () => calls };
}

function getTexts(message: HanokiUiMessage) {
  return message.parts.flatMap((part) => (part.type === "text" ? [part.text] : []));
}

describe("reply recovery", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("replaces the partial text of a failed attempt", async () => {
    const run = reply([
      [...text("Once upon"), { type: "error", error: OVERLOADED }],
      [...text("Once upon a time."), finish("stop")],
    ]);
    await vi.advanceTimersByTimeAsync(10_000);
    const { message } = await run.ended;

    expect(getTexts(message)).toEqual(["Once upon a time."]);
    expect([...run.errors]).toEqual([]);
    expect(run.getCalls()).toBe(2);
  });

  it("keeps earlier steps and runs their tools once", async () => {
    const run = reply([
      [...text("Looking."), toolCall, finish("tool-calls")],
      [...text("It is"), { type: "error", error: OVERLOADED }],
      [...text("It is here."), finish("stop")],
    ]);
    await vi.advanceTimersByTimeAsync(10_000);
    const { message } = await run.ended;

    expect(getTexts(message)).toEqual(["Looking.", "It is here."]);
    expect(run.execute).toHaveBeenCalledTimes(1);
  });

  it("keeps the earlier step when a later one fails before any output", async () => {
    const run = reply([
      [...text("Looking."), toolCall, finish("tool-calls")],
      [{ type: "error", error: OVERLOADED }],
      [...text("It is here."), finish("stop")],
    ]);
    await vi.advanceTimersByTimeAsync(10_000);
    const { message } = await run.ended;

    expect(getTexts(message)).toEqual(["Looking.", "It is here."]);
    expect(run.execute).toHaveBeenCalledTimes(1);
  });

  it("doesn't run a tool from a failed attempt", async () => {
    const run = reply([
      [toolCall, { type: "error", error: OVERLOADED }],
      [...text("No need."), finish("stop")],
    ]);
    await vi.advanceTimersByTimeAsync(10_000);
    const { message } = await run.ended;

    expect(run.execute).not.toHaveBeenCalled();
    expect(getTexts(message)).toEqual(["No need."]);
  });

  it("retries once, then reports the error and keeps the last partial text", async () => {
    const failing: StreamPart[] = [...text("Once"), { type: "error", error: OVERLOADED }];
    const run = reply([failing, failing, failing]);
    await vi.advanceTimersByTimeAsync(30_000);
    const { message } = await run.ended;

    expect(run.getCalls()).toBe(2);
    expect(getTexts(message)).toEqual(["Once"]);
    expect([...run.errors]).toEqual(["Overloaded"]);
  });

  it("doesn't retry errors that would fail again", async () => {
    const run = reply([
      [
        ...text("Once"),
        { type: "error", error: { message: "Insufficient credits", statusCode: 402 } },
      ],
    ]);
    await vi.advanceTimersByTimeAsync(30_000);
    await run.ended;

    expect(run.getCalls()).toBe(1);
    expect([...run.errors]).toEqual(["Insufficient credits"]);
  });

  it("reports a stream that never starts as an error, not a stop", async () => {
    const run = reply([[]], { hang: true });
    await vi.advanceTimersByTimeAsync(1_500);
    const { isAborted } = await run.ended;

    expect(isAborted).toBe(false);
    expect([...run.errors]).toEqual([
      "The model didn't start replying in time. Try again, or pick another model.",
    ]);
  });

  it("still treats the user's stop as a stop", async () => {
    const controller = new AbortController();
    const run = reply([text("Once\n")], { hang: true, signal: controller.signal });
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    await vi.advanceTimersByTimeAsync(100);
    const { isAborted, message } = await run.ended;

    expect(isAborted).toBe(true);
    expect(getTexts(message)).toEqual(["Once\n"]);
    expect([...run.errors]).toEqual([]);
  });
});

describe("isRetryableReplyError", () => {
  it("follows the provider's own verdict", () => {
    const base = { message: "x", url: "https://example.com", requestBodyValues: {} };
    expect(isRetryableReplyError(new APICallError({ ...base, statusCode: 503 }))).toBe(true);
    expect(isRetryableReplyError(new APICallError({ ...base, statusCode: 401 }))).toBe(false);
    expect(isRetryableReplyError(new Error("x"))).toBe(false);
  });
});

describe("getFirstChunkTimeoutMs", () => {
  it("is short only for models known not to reason", () => {
    const plain = { supported_parameters: ["tools"] };
    const reasoning = { supported_parameters: ["tools", "reasoning"] };
    const short = getFirstChunkTimeoutMs("openrouter", plain);
    expect(short).toBeLessThan(getFirstChunkTimeoutMs("openrouter", reasoning));
    expect(short).toBeLessThan(getFirstChunkTimeoutMs("openai", null));
  });
});
