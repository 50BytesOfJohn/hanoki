// @vitest-environment jsdom

import "@hanoki/ui/lib/jsdom.test-setup";

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Streamdown } from "streamdown";
import { afterEach, describe, expect, it } from "vitest";

import { CHAT_MARKDOWN_COMPONENTS } from "./chat-code";

const TABLE = "| Name | Size |\n|---|---|\n| Oak | 20 |";

afterEach(cleanup);

describe("MarkdownTable", () => {
  it("opens a finished table in a dialog, and closes it with its button", async () => {
    render(
      <Streamdown mode="static" components={CHAT_MARKDOWN_COMPONENTS}>
        {TABLE}
      </Streamdown>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open table" }));

    const dialog = await screen.findByRole("dialog", { name: "Table" });
    expect(within(dialog).getByRole("cell", { name: "Oak" })).toBeDefined();
    expect(within(dialog).getByRole("button", { name: "Copy table" })).toBeDefined();
    expect(within(dialog).getByRole("button", { name: "Download table" })).toBeDefined();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close table" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});
