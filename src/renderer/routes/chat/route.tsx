import { createFileRoute } from "@tanstack/react-router";
import { ChatLayout } from "@/features/chat/chat-layout";

export interface ChatSearchParams {
  tabChatId?: string;
}

export const Route = createFileRoute("/chat")({
  component: ChatLayout,
  validateSearch: (search: Record<string, unknown>): ChatSearchParams => ({
    tabChatId: typeof search.tabChatId === "string" ? search.tabChatId : undefined,
  }),
});
