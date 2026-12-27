// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { requestMessageReveal, useAnswerMessageReveal } from "./message-reveal";

const mocks = vi.hoisted(() => ({
  messages: [] as { id: string }[],
  isLocked: false,
  isHistoryLoading: false,
  switchBranch: vi.fn(),
  toast: vi.fn(),
}));
vi.mock("./chat-context", () => {
  const getMessages = () => mocks.messages;
  return {
    useChatId: () => "chat",
    useChatGetMessages: () => getMessages,
    useChatIsHistoryLoading: () => mocks.isHistoryLoading,
    useChatIsInteractionLocked: () => mocks.isLocked,
    useChatSwitchBranch: () => mocks.switchBranch,
  };
});
vi.mock("@/components/ui/toast", () => ({ toastManager: { add: mocks.toast } }));

const scrolled = vi.fn();
let pageHeight = 0;

function Chat({ ids }: { ids: string[] }) {
  useAnswerMessageReveal(true);
  return (
    <div data-testid="scroller" style={{ overflowY: "auto" }}>
      {ids.map((id) => (
        <div key={id} data-chat-message-id={id}>
          <p data-message-glow="" />
        </div>
      ))}
    </div>
  );
}

const frames = (count: number) => act(() => vi.advanceTimersByTimeAsync(count * 16));
const reveal = (messageId: string, onShown?: (goBack: () => void) => void) =>
  act(async () => requestMessageReveal({ chatId: "chat", messageId, onShown }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.messages = [{ id: "here" }];
  mocks.isLocked = false;
  mocks.isHistoryLoading = false;
  mocks.switchBranch.mockResolvedValue(undefined);
  pageHeight = 1000;
  Element.prototype.scrollIntoView = function (this: Element, options) {
    scrolled(this.getAttribute("data-chat-message-id"), options);
  };
  Element.prototype.animate = vi.fn();
  Element.prototype.scrollTo = vi.fn();
  vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(() => pageHeight);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Going to a message", () => {
  it("scrolls to one on your branch without switching, and gives a way back", async () => {
    const onShown = vi.fn();
    render(<Chat ids={["here"]} />);
    await reveal("here", onShown);
    await frames(3);
    expect(mocks.switchBranch).not.toHaveBeenCalled();
    expect(scrolled).toHaveBeenCalledExactlyOnceWith("here", {
      block: "center",
      behavior: "smooth",
    });
    onShown.mock.calls[0]?.[0]();
    expect(Element.prototype.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("lights the message's own parts, not its box", async () => {
    render(<Chat ids={["here"]} />);
    await reveal("here");
    await frames(3);
    const { contexts } = vi.mocked(Element.prototype.animate).mock;
    expect(contexts).toEqual([document.querySelector("[data-message-glow]")]);
  });

  it("shows a message taller than the page from its first line", async () => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(900);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
    render(<Chat ids={["here"]} />);
    await reveal("here");
    await frames(3);
    expect(scrolled).toHaveBeenCalledExactlyOnceWith("here", {
      block: "start",
      behavior: "smooth",
    });
  });

  it("switches branch first, and waits until the page stops growing", async () => {
    const { rerender } = render(<Chat ids={["here"]} />);
    await reveal("there");
    expect(mocks.switchBranch).toHaveBeenCalledExactlyOnceWith("there");
    rerender(<Chat ids={["there"]} />);
    for (let frame = 0; frame < 5; frame += 1) {
      pageHeight += 100;
      await frames(1);
    }
    expect(scrolled).not.toHaveBeenCalled();
    await frames(3);
    expect(scrolled).toHaveBeenCalledExactlyOnceWith("there", {
      block: "center",
      behavior: "instant",
    });
  });

  it("waits for a chat that is still opening", async () => {
    mocks.isHistoryLoading = true;
    const { rerender } = render(<Chat ids={[]} />);
    await reveal("here");
    await frames(3);
    expect(scrolled).not.toHaveBeenCalled();
    mocks.isHistoryLoading = false;
    rerender(<Chat ids={["here"]} />);
    await frames(3);
    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  it("says why it stays while a reply is being written", async () => {
    mocks.isLocked = true;
    render(<Chat ids={["here"]} />);
    await reveal("there");
    expect(mocks.switchBranch).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledTimes(1);
  });

  it("says so when the branch can't be opened", async () => {
    mocks.switchBranch.mockRejectedValue(new Error("Gone"));
    render(<Chat ids={["here"]} />);
    await reveal("there");
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ description: "Gone" }));
  });

  it("drops an earlier reveal when a newer one is requested", async () => {
    let resolveFirst!: () => void;
    mocks.switchBranch.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveFirst = resolve;
        }),
    );
    render(<Chat ids={["here", "there"]} />);
    await reveal("there");
    await reveal("here");
    await act(async () => resolveFirst());
    await frames(3);
    expect(scrolled).toHaveBeenCalledExactlyOnceWith("here", {
      block: "center",
      behavior: "smooth",
    });
  });
});
