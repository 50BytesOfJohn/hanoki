import { createFileRoute } from "@tanstack/react-router";
import { ChatLayout } from "@/features/chat/chat-layout";

export interface ChatSearchParams {
  tabChatId?: string;
  /** The open settings section, such as `general` or `providers/<id>` (DECISIONS.md, Settings). */
  settings?: string;
}

export const Route = createFileRoute("/chat")({
  component: ChatLayout,
  validateSearch: (search: Record<string, unknown>): ChatSearchParams => ({
    tabChatId: typeof search.tabChatId === "string" ? search.tabChatId : undefined,
    settings: typeof search.settings === "string" ? search.settings : undefined,
  }),
});
