import type { LanguageModelV4Prompt } from "@ai-sdk/provider";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText, isStepCount, jsonSchema, tool } from "ai";
import { createOllama } from "ai-sdk-ollama";
import { describe, expect, it } from "vitest";

import { moveToolResultFiles, showToolResultFiles } from "./tool-result-files";

const NONE = { images: false, pdf: false };
const PICTURE = "iVBORw0KGgo=";

function result(toolCallId: string, mediaType: string): LanguageModelV4Prompt[number] {
  return {
    role: "tool",
    content: [
      {
        type: "tool-result",
        toolCallId,
        toolName: "terminalReadFile",
        output: {
          type: "content",
          value: [
            { type: "text", text: `/${toolCallId}` },
            { type: "file", mediaType, data: { type: "data", data: PICTURE } },
          ],
        },
      },
    ],
  };
}

describe("moveToolResultFiles", () => {
  it("puts files after the last result of the step", () => {
    const answer: LanguageModelV4Prompt[number] = {
      role: "assistant",
      content: [{ type: "text", text: "A cat." }],
    };
    const moved = moveToolResultFiles(
      [result("a", "image/png"), result("b", "image/png"), answer],
      NONE,
    );
    expect(moved.map(({ role }) => role)).toEqual(["tool", "tool", "user", "assistant"]);
    expect(moved[1]).toMatchObject({
      content: [{ output: { type: "text", value: "/b\nShown as file 2 in the next message." } }],
    });
    expect(moved[2]).toMatchObject({
      content: [
        { type: "text" },
        { type: "text", text: "File 1:" },
        { type: "file", mediaType: "image/png" },
        { type: "text", text: "File 2:" },
        { type: "file", mediaType: "image/png" },
      ],
    });
  });

  it("leaves files the result can hold", () => {
    const support = { images: true, pdf: false };
    const picture = result("a", "image/png");
    expect(moveToolResultFiles([picture], support)).toEqual([picture]);
    expect(moveToolResultFiles([result("b", "application/pdf")], support)).toHaveLength(2);
  });
});

describe("showToolResultFiles", () => {
  /** Answers with a call to the tool first, then with text, and keeps what was sent. */
  function fakeServer(call: unknown, answer: unknown) {
    const bodies: { messages: Record<string, unknown>[] }[] = [];
    const fetch: typeof globalThis.fetch = async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json(bodies.length === 1 ? call : answer);
    };
    return { bodies, fetch };
  }

  async function readPicture(model: Parameters<typeof showToolResultFiles>[0]) {
    await generateText({
      model: showToolResultFiles(model, NONE),
      prompt: "What's in the picture?",
      stopWhen: isStepCount(2),
      tools: {
        look: tool({
          inputSchema: jsonSchema<object>({ type: "object", properties: {} }),
          execute: () => "/cat.png",
          toModelOutput: ({ output }) => ({
            type: "content",
            value: [
              { type: "text", text: output },
              { type: "file", mediaType: "image/png", data: { type: "data", data: PICTURE } },
            ],
          }),
        }),
      },
    });
  }

  it("reaches an OpenAI-compatible provider as a picture", async () => {
    const choice = (message: object, finish_reason: string) => ({
      choices: [{ index: 0, message: { role: "assistant", ...message }, finish_reason }],
    });
    const { bodies, fetch } = fakeServer(
      choice(
        {
          content: null,
          tool_calls: [{ id: "1", type: "function", function: { name: "look", arguments: "{}" } }],
        },
        "tool_calls",
      ),
      choice({ content: "A cat." }, "stop"),
    );
    await readPicture(createOpenAICompatible({ name: "x", baseURL: "http://x", fetch })("m"));

    const [toolMessage, userMessage] = bodies[1]!.messages.slice(-2);
    expect(toolMessage).toMatchObject({ role: "tool" });
    expect(JSON.stringify(toolMessage)).not.toContain(PICTURE);
    expect(userMessage).toMatchObject({ role: "user" });
    expect(userMessage!.content).toContainEqual({
      type: "image_url",
      image_url: { url: `data:image/png;base64,${PICTURE}` },
    });
  });

  it("reaches Ollama as a picture", async () => {
    const reply = (message: object) => ({
      model: "m",
      message: { role: "assistant", content: "", ...message },
      done: true,
      done_reason: "stop",
    });
    const { bodies, fetch } = fakeServer(
      reply({ tool_calls: [{ function: { name: "look", arguments: {} } }] }),
      reply({ content: "A cat." }),
    );
    await readPicture(createOllama({ baseURL: "http://x", fetch })("m"));

    const [toolMessage, userMessage] = bodies[1]!.messages.slice(-2);
    expect(JSON.stringify(toolMessage)).not.toContain(PICTURE);
    expect(userMessage).toMatchObject({ role: "user", images: [PICTURE] });
  });
});
