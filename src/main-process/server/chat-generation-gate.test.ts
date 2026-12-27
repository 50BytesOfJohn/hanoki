import { afterEach, describe, expect, it, vi } from "vitest";

import {
  beginChatGeneration,
  clearChatKickReservation,
  endChatGeneration,
  isChatGenerationBusy,
  reserveChatKick,
} from "./chat-generation-gate";

describe("chat-generation-gate", () => {
  afterEach(() => {
    vi.useRealTimers();
    endChatGeneration("chat-1");
  });

  it("marks a chat busy while reserved or generating and clears on end", () => {
    expect(isChatGenerationBusy("chat-1")).toBe(false);

    reserveChatKick("chat-1");
    expect(isChatGenerationBusy("chat-1")).toBe(true);

    beginChatGeneration("chat-1");
    expect(isChatGenerationBusy("chat-1")).toBe(true);

    endChatGeneration("chat-1");
    expect(isChatGenerationBusy("chat-1")).toBe(false);
  });

  it("clears a pending kick reservation immediately when requested", () => {
    reserveChatKick("chat-1");
    expect(isChatGenerationBusy("chat-1")).toBe(true);

    clearChatKickReservation("chat-1");
    expect(isChatGenerationBusy("chat-1")).toBe(false);
  });

  it("expires stale kick reservations that never reach generation", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    reserveChatKick("chat-1");
    expect(isChatGenerationBusy("chat-1")).toBe(true);

    vi.advanceTimersByTime(30_000);
    expect(isChatGenerationBusy("chat-1")).toBe(false);
  });
});
