import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { HanokiTerminalPort } from "./assistant/hanoki-tools";
import { createChatRoute } from "./routes/chat";
import { createSumiRoute } from "./routes/sumi";
import type {
  ChatCostUpdatedEvent,
  ChatGenerationRequestedEvent,
  ChatMessagesChangedEvent,
  ChatTreeChangedEvent,
} from "@shared/events";

interface CreateAiServerOptions {
  onChatTreeChanged?: (event: Omit<ChatTreeChangedEvent, "type">) => void;
  onChatMessagesChanged?: (event: Omit<ChatMessagesChangedEvent, "type">) => void;
  onChatCostUpdated?: (event: Omit<ChatCostUpdatedEvent, "type">) => void;
  onChatGenerationRequested?: (event: Omit<ChatGenerationRequestedEvent, "type">) => void;
  onMcpServersChanged?: () => void;
  flushMarkdownContent?: (id: string) => {
    id: string;
    workspaceId: string;
    title: string;
    type: "markdown";
    data: { markdown: string };
  };
  terminals?: HanokiTerminalPort;
}

export async function createAiServer(options?: CreateAiServerOptions): Promise<{
  port: number;
  close: () => void;
}> {
  const app = new Hono();

  app.use("*", cors({ origin: "*" }));
  app.onError((error, c) => {
    console.error(`[ai-server] ${c.req.method} ${c.req.path} failed.`, error);
    return c.json({ error: "Internal server error" }, 500);
  });
  app.route(
    "/",
    createChatRoute({
      onChatTreeChanged: options?.onChatTreeChanged,
      onChatMessagesChanged: options?.onChatMessagesChanged,
      onChatCostUpdated: options?.onChatCostUpdated,
      onChatGenerationRequested: options?.onChatGenerationRequested,
      onMcpServersChanged: options?.onMcpServersChanged,
      flushMarkdownContent: options?.flushMarkdownContent,
      terminals: options?.terminals,
    }),
  );
  app.route("/", createSumiRoute());

  return new Promise((resolve) => {
    const server = serve(
      {
        fetch: app.fetch,
        hostname: "127.0.0.1",
        port: 0,
      },
      (info) => {
        const port = info.port;
        resolve({
          port,
          close: () => {
            server.close();
          },
        });
      },
    );
  });
}
