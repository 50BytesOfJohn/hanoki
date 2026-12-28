// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { cleanPastedHtml, readPastedCode } from "./paste-html";
import { looksLikeMarkdown } from "./paste-markdown";

const compact = (html: string) => cleanPastedHtml(html).replace(/>\s+</g, "><").trim();

describe("cleanPastedHtml", () => {
  it("reads Google Docs: no false bold, real bold and italic, nested lists, spacing", () => {
    const html = `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><h1 dir="ltr"><span style="font-weight:700">Plan</span></h1><br><p dir="ltr"><span style="font-weight:400">Some </span><span style="font-weight:700">bold</span><span style="font-style:italic"> and slanted</span></p><br /><ul><li dir="ltr"><p>One</p></li><ul><li><p>Inner</p></li></ul><li><p>Two</p></li></ul></b>`;
    const result = compact(html);
    expect(result).not.toContain("<b");
    expect(result).not.toContain("<br");
    expect(result).toContain("<strong>bold</strong>");
    expect(result).toContain("<em> and slanted</em>");
    expect(result).toContain(`<h1 dir="ltr"><span>Plan</span></h1>`);
    expect(result).toMatch(/<li dir="ltr"><p>One<\/p><ul><li><p>Inner<\/p><\/li><\/ul><\/li><li>/);
  });

  it("turns Word's typed bullets into lists", () => {
    const item = (level: number, marker: string, text: string) =>
      `<p class="MsoListParagraph" style="mso-list:l0 level${level} lfo1"><!--[if !supportLists]--><span style="mso-list:Ignore">${marker}<span>&nbsp;&nbsp;</span></span><!--[endif]-->${text}<o:p></o:p></p>`;
    expect(compact(item(1, "1.", "One") + item(2, "·", "Inner") + item(1, "2.", "Two"))).toBe(
      "<ol><li>One<ul><li>Inner</li></ul></li><li>Two</li></ol>",
    );
  });

  it("makes checklists to-dos and keeps what is done", () => {
    const result = compact(
      `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked> Done</li><li class="task-list-item"><input type="checkbox"> Open</li></ul>`,
    );
    expect(result).toMatch(/<ul data-type="taskList"><li[^>]*data-checked="true"/);
    expect(result).toMatch(/data-checked="false"[^>]*> Open/);
  });

  it("gives tables a header and one cell per column", () => {
    const result = compact(
      `<table><colgroup><col></colgroup><tr><td colspan="2">Both</td></tr><tr><td>a</td><td style="text-align:right">b</td></tr></table>`,
    );
    expect(result).toBe(
      `<table><tbody><tr><th>Both</th><th></th></tr><tr><td>a</td><td style="text-align:right">b</td></tr></tbody></table>`,
    );
  });

  it("drops trackers and pictures from another app's disk, and unwraps redirects", () => {
    const result = compact(
      `<p>x<img src="https://t.co/p.gif" width="1" height="1"><img src="file:///C:/a.png"><img src="https://a.com/b.png" width="900"></p><p><a href="https://www.google.com/url?q=https://hanoki.app/a&amp;sa=D">link</a> <a href="javascript:alert(1)">bad</a></p>`,
    );
    expect(result).toBe(
      `<p>x<img src="https://a.com/b.png"></p><p><a href="https://hanoki.app/a">link</a> bad</p>`,
    );
  });

  it("leaves its own HTML alone", () => {
    const own = `<p data-pm-slice="1 1 []">a<br></p>`;
    expect(cleanPastedHtml(own)).toBe(own);
  });
});

describe("readPastedCode", () => {
  it("knows a code editor from a page", () => {
    const code = `<div style="font-family: Menlo, monospace; white-space: pre;"><div>a</div></div>`;
    expect(readPastedCode(code, "a\n  b")?.text).toBe("a\n  b");
    expect(readPastedCode("<p>a</p>", "a")).toBeNull();
  });
});

describe("looksLikeMarkdown", () => {
  it.each([
    "# Title",
    "- a\n- b",
    "1. a\n2. b",
    "- [ ] a",
    "a **b** c",
    "[a](https://b.c)",
    "| a | b |\n|---|---|",
    "```js\nx\n```",
    "> quoted",
  ])("takes %j as Markdown", (text) => expect(looksLikeMarkdown(text)).toBe(true));
  it.each([
    "Just words.",
    "2 * 3 * 4",
    "snake_case_name",
    "a - b",
    "#hashtag",
    "https://a.com/b_c_d",
    "5 > 3",
    "x == y == z",
    "Total: 1.50",
  ])("takes %j as plain words", (text) => expect(looksLikeMarkdown(text)).toBe(false));
});
