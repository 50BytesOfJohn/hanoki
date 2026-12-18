// @vitest-environment jsdom

import "../lib/jsdom.test-setup";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
  CodeBlockWrapToggle,
  InlineCode,
} from "./code-block";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Scope({ children }: { children: ReactNode }) {
  return (
    <div data-hk-scope="" data-hk-theme="light">
      {children}
    </div>
  );
}

function Example({ defaultWrap, numbered }: { defaultWrap?: boolean; numbered?: boolean }) {
  return (
    <Scope>
      <CodeBlock defaultWrap={defaultWrap} className="my-4">
        <CodeBlockHeader>
          <CodeBlockTitle>TypeScript</CodeBlockTitle>
          <CodeBlockActions>
            <CodeBlockWrapToggle />
            <CodeBlockCopyButton value={"const a = 1;\n\nconst b = 2;"} />
          </CodeBlockActions>
        </CodeBlockHeader>
        <CodeBlockContent lineNumbers={numbered} startLine={40} style={{ lineHeight: "20px" }}>
          <CodeBlockLine>const a = 1;</CodeBlockLine>
          <CodeBlockLine />
          <CodeBlockLine variant="added">const b = 2;</CodeBlockLine>
        </CodeBlockContent>
      </CodeBlock>
    </Scope>
  );
}

describe("CodeBlock", () => {
  it("shows the language, keeps blank lines and a caller's class", () => {
    const { container } = render(<Example />);
    expect(screen.getByText("TypeScript")).toBeTruthy();
    const root = container.querySelector("[data-slot=code-block]")!;
    expect(root.className).toContain("my-4");
    const lines = container.querySelectorAll("[data-slot=code-block-line]");
    expect(lines).toHaveLength(3);
    expect(lines[1].textContent).toBe("\n");
    expect(lines[2].getAttribute("data-variant")).toBe("added");
  });

  it("numbers lines from the start line only when asked", () => {
    const { container, rerender } = render(<Example />);
    const pre = () => container.querySelector("pre")!;
    expect(pre().hasAttribute("data-numbered")).toBe(false);
    rerender(<Example numbered />);
    expect(pre().hasAttribute("data-numbered")).toBe(true);
    expect(pre().style.counterReset).toBe("line 39");
  });

  it("copies the code and says so", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<Example />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    });
    expect(writeText).toHaveBeenCalledWith("const a = 1;\n\nconst b = 2;");
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
  });

  it("offers wrapping only when it changes something", () => {
    render(<Example />);
    // jsdom has no layout, so nothing overflows and the toggle stays away.
    expect(screen.queryByRole("button", { name: /wrap lines/i })).toBeNull();
  });

  it("toggles wrapping when a line is too long", () => {
    const scrollWidth = vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(900);
    const offsetHeight = vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(60);
    const { container } = render(<Example />);
    const root = container.querySelector("[data-slot=code-block]")!;
    const toggle = screen.getByRole("button", { name: "Wrap lines" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(toggle);
    expect(root.hasAttribute("data-wrap")).toBe(true);
    expect(
      screen.getByRole("button", { name: "Don't wrap lines" }).getAttribute("aria-pressed"),
    ).toBe("true");
    scrollWidth.mockRestore();
    offsetHeight.mockRestore();
  });
});

describe("InlineCode", () => {
  it("renders code in running text", () => {
    render(
      <Scope>
        <p>
          Run <InlineCode>pnpm start</InlineCode> first.
        </p>
      </Scope>,
    );
    expect(screen.getByText("pnpm start").tagName).toBe("CODE");
  });
});
