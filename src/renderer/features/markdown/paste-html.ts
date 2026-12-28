/**
 * Makes HTML from other apps say what it looks like. Google Docs, Word, Notion, Apple Notes and
 * web pages each write lists, headings and tables their own way; the editor only reads plain tags.
 */
export function cleanPastedHtml(html: string): string {
  // Ours already says what it means.
  if (html.includes("data-pm-slice")) return html;
  const { body } = new DOMParser().parseFromString(html, "text/html");
  removeComments(body);
  for (const element of body.querySelectorAll(
    "style, script, meta, link, title, noscript, template, svg, button, xml, o\\:p, [hidden], [aria-hidden='true']:not(input)",
  )) {
    if (element.localName === "o:p" && element.textContent?.trim()) {
      element.replaceWith(...element.childNodes);
    } else {
      element.remove();
    }
  }
  unwrapGoogleDocs(body);
  readWordLists(body);
  readStyledText(body);
  readTasks(body);
  nestLooseLists(body);
  readTables(body);
  cleanPictures(body);
  cleanLinks(body);
  removeEmptyLines(body);
  return body.innerHTML;
}

/** The text when someone copied from a code editor rather than a page. */
export function readPastedCode(html: string, text: string): { text: string } | null {
  if (!html || !text.trim()) return null;
  const { body } = new DOMParser().parseFromString(html, "text/html");
  const root = body.children.length === 1 ? (body.firstElementChild as HTMLElement) : null;
  if (!root || !["div", "pre"].includes(root.localName)) return null;
  const isMonospace = /mono|menlo|consolas|courier|jetbrains|fira ?code/i.test(
    root.style.fontFamily,
  );
  const isEditor = isMonospace && root.style.whiteSpace.startsWith("pre");
  const isJetBrains = root.localName === "pre" && isMonospace;
  return isEditor || isJetBrains ? { text: text.replace(/\r\n?/g, "\n") } : null;
}

function removeComments(body: HTMLElement): void {
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_COMMENT);
  const comments: Node[] = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  for (const comment of comments) (comment as Comment).remove();
}

/** Google Docs puts the whole selection in a `<b>` that isn't bold. */
function unwrapGoogleDocs(body: HTMLElement): void {
  for (const element of body.querySelectorAll<HTMLElement>("b, strong")) {
    const isPlain = /^(?:normal|[1-4]00)$/.test(element.style.fontWeight);
    if (isPlain || element.id.startsWith("docs-internal-guid")) {
      element.replaceWith(...element.childNodes);
    }
  }
}

/** Word writes list items as paragraphs with the bullet typed in front. */
function readWordLists(body: HTMLElement): void {
  const isItem = (element: Element | null): element is HTMLElement =>
    element instanceof HTMLElement &&
    (/mso-list:\s*l\d+/i.test(element.getAttribute("style") ?? "") ||
      (/MsoListParagraph/.test(element.className) && getWordMarker(element) !== null));

  for (const first of body.querySelectorAll("p, h1, h2, h3, h4, h5, h6")) {
    if (!first.isConnected || !isItem(first) || isItem(first.previousElementSibling)) continue;
    const items: HTMLElement[] = [];
    for (let next: Element | null = first; isItem(next); next = next.nextElementSibling) {
      items.push(next);
    }
    const place = document.createComment("");
    first.before(place);
    const stack: { level: number; list: HTMLElement }[] = [];
    const roots: HTMLElement[] = [];
    for (const item of items) {
      const level = Number(/level(\d+)/i.exec(item.getAttribute("style") ?? "")?.[1] ?? 1);
      const marker = getWordMarker(item);
      const tag = /^\(?(?:\d+|[a-z]{1,4})[.)]/i.test(marker?.text ?? "") ? "ol" : "ul";
      marker?.element.remove();
      while (stack.length > 0 && stack.at(-1)!.level > level) stack.pop();
      let current = stack.at(-1);
      if (!current || current.level < level) {
        const list = document.createElement(tag);
        const parentItem = current?.list.lastElementChild;
        if (parentItem) parentItem.append(list);
        else roots.push(list);
        current = { level, list };
        stack.push(current);
      }
      const li = document.createElement("li");
      li.append(...item.childNodes);
      current.list.append(li);
      item.remove();
    }
    place.replaceWith(...roots);
  }
}

function getWordMarker(item: HTMLElement): { element: Element; text: string } | null {
  for (const span of item.querySelectorAll("span")) {
    if (/mso-list:\s*ignore/i.test(span.getAttribute("style") ?? "")) {
      return { element: span, text: span.textContent?.trim() ?? "" };
    }
  }
  return null;
}

/** Bold, italic and struck text that is only a style, and headings Google Docs makes bold. */
function readStyledText(body: HTMLElement): void {
  for (const span of body.querySelectorAll<HTMLElement>("span[style], font[style]")) {
    const { fontWeight, fontStyle, textDecoration, textDecorationLine } = span.style;
    const isInHeading = span.closest("h1, h2, h3, h4, h5, h6") !== null;
    const tags: string[] = [];
    if (/^(?:bold|bolder|[6-9]00)$/.test(fontWeight) && !isInHeading) tags.push("strong");
    if (fontStyle === "italic") tags.push("em");
    if (/line-through/.test(`${textDecoration} ${textDecorationLine}`)) tags.push("s");
    span.removeAttribute("style");
    if (!span.textContent?.trim()) continue;
    for (const tag of tags) {
      const wrapper = document.createElement(tag);
      wrapper.append(...span.childNodes);
      span.append(wrapper);
    }
  }
  // A heading is bold already; saying it again would show as signs in the Markdown.
  for (const bold of body.querySelectorAll("h1, h2, h3, h4, h5, h6")) {
    for (const inner of bold.querySelectorAll("b, strong")) inner.replaceWith(...inner.childNodes);
  }
}

/** Checklists: a box in the list item, or an item that says it is one. */
function readTasks(body: HTMLElement): void {
  for (const item of body.querySelectorAll<HTMLElement>("li")) {
    const list = item.parentElement;
    const box = [...item.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].find(
      (input) => input.closest("li") === item,
    );
    const isChecklist =
      box !== undefined ||
      item.getAttribute("role") === "checkbox" ||
      list?.dataset["type"] === "taskList" ||
      /\b(?:task-list-item|checklist|to-do|todo)\b/.test(item.className);
    if (!isChecklist || !list) continue;
    const isChecked =
      box?.hasAttribute("checked") ||
      item.getAttribute("aria-checked") === "true" ||
      item.dataset["checked"] === "true";
    item.dataset["type"] = "taskItem";
    item.dataset["checked"] = String(Boolean(isChecked));
    box?.remove();
    for (const image of item.querySelectorAll(
      ":scope > img[role=checkbox], :scope > img[aria-roledescription]",
    )) {
      image.remove();
    }
    if (list.dataset["type"] === "taskList") continue;
    const tasks = document.createElement("ul");
    tasks.dataset["type"] = "taskList";
    list.replaceWith(tasks);
    tasks.append(...list.childNodes);
  }
}

/** A list straight inside a list belongs to the item before it. */
function nestLooseLists(body: HTMLElement): void {
  for (const list of body.querySelectorAll("ul > ul, ul > ol, ol > ul, ol > ol")) {
    const previous = list.previousElementSibling;
    if (previous?.localName === "li") {
      previous.append(list);
    } else {
      const item = document.createElement("li");
      list.before(item);
      item.append(...(list.children[0]?.childNodes ?? []));
      list.children[0]?.remove();
      if (list.children.length > 0) item.append(list);
      else list.remove();
    }
  }
}

/** Markdown tables have a header row and one cell per column. */
function readTables(body: HTMLElement): void {
  for (const table of body.querySelectorAll("table")) {
    const rows = [...table.rows];
    // A table that only sets a page's layout, or holds another one, isn't data.
    if (table.querySelector("table") || (rows.length <= 1 && (rows[0]?.cells.length ?? 0) <= 1)) {
      const content = rows.flatMap((row) => [...row.cells].flatMap((cell) => [...cell.childNodes]));
      table.replaceWith(...content);
      continue;
    }
    expandSpans(rows);
    const width = Math.max(...rows.map((row) => row.cells.length));
    for (const [index, row] of rows.entries()) {
      while (row.cells.length < width) row.append(document.createElement("td"));
      for (const cell of row.cells) {
        const tag = index === 0 ? "th" : "td";
        flattenCell(cell);
        if (cell.localName === tag) continue;
        const next = document.createElement(tag);
        if (cell.style.textAlign) next.style.textAlign = cell.style.textAlign;
        next.append(...cell.childNodes);
        cell.replaceWith(next);
      }
    }
    const clean = document.createElement("table");
    const tbody = document.createElement("tbody");
    tbody.append(...rows);
    clean.append(tbody);
    table.replaceWith(clean);
  }
}

function expandSpans(rows: HTMLTableRowElement[]): void {
  for (const [index, row] of rows.entries()) {
    for (const cell of row.cells) {
      const { colSpan, rowSpan } = cell;
      cell.removeAttribute("colspan");
      cell.removeAttribute("rowspan");
      for (let extra = 1; extra < Math.min(colSpan, 50); extra += 1) {
        cell.after(document.createElement(cell.localName));
      }
      const column = cell.cellIndex;
      for (let below = 1; below < rowSpan && rows[index + below]; below += 1) {
        const target = rows[index + below]!;
        for (let extra = 0; extra < Math.min(colSpan, 50); extra += 1) {
          target.insertBefore(document.createElement("td"), target.cells[column] ?? null);
        }
      }
    }
  }
}

/** Lists and headings in a cell become lines: a Markdown cell has only text. */
function flattenCell(cell: HTMLTableCellElement): void {
  for (const block of cell.querySelectorAll("h1, h2, h3, h4, h5, h6, li, blockquote, pre")) {
    const line = document.createElement("p");
    line.append(...block.childNodes);
    block.replaceWith(line);
  }
  for (const list of cell.querySelectorAll("ul, ol")) list.replaceWith(...list.childNodes);
}

function cleanPictures(body: HTMLElement): void {
  for (const image of body.querySelectorAll("img")) {
    const src = image.getAttribute("src") ?? "";
    // Files on another app's disk, and the dots web pages use to count visitors.
    const isDot = [image.getAttribute("width"), image.getAttribute("height")].some((size) =>
      /^[01](?:px)?$/.test(size ?? ""),
    );
    if (isDot || !/^(?:https?:|data:image\/|hanoki-file:)/i.test(src)) {
      const lazy = image.dataset["src"] ?? "";
      if (isDot || !/^https?:/i.test(lazy)) {
        image.remove();
        continue;
      }
      image.setAttribute("src", lazy);
    }
    // Only a note's own picture says a size someone chose for a note.
    if (!src.startsWith("hanoki-file:")) image.removeAttribute("width");
    image.removeAttribute("title");
  }
}

/** The address a link leads to, without the search engine or tracker in between. */
function cleanLinks(body: HTMLElement): void {
  for (const link of body.querySelectorAll<HTMLAnchorElement>("a")) {
    const href = link.getAttribute("href") ?? "";
    if (!href || href.startsWith("#") || /^(?:javascript|file|about):/i.test(href)) {
      link.replaceWith(...link.childNodes);
      continue;
    }
    if (!/^https?:\/\/(?:www\.)?google\.[a-z.]+\/url\?/i.test(href)) continue;
    const target = new URL(href).searchParams;
    const url = target.get("q") ?? target.get("url");
    if (url && /^https?:/i.test(url)) link.setAttribute("href", url);
  }
}

/** Google Docs and Apple Notes space blocks with empty lines; a note has its own spacing. */
function removeEmptyLines(body: HTMLElement): void {
  const blocks = "p, div, h1, h2, h3, h4, h5, h6, ul, ol, table, blockquote, pre, hr";
  for (const br of body.querySelectorAll("br")) {
    const { parentElement: parent } = br;
    const isLoose =
      br.previousElementSibling?.matches(blocks) || br.nextElementSibling?.matches(blocks);
    if (parent && !parent.closest("p, li, td, th, pre, h1, h2, h3, h4, h5, h6") && isLoose)
      br.remove();
  }
  for (const block of body.querySelectorAll("p, div, h1, h2, h3, h4, h5, h6")) {
    if (block.closest("td, th, li, pre")) continue;
    if (
      !block.textContent?.replace(/\u00a0/g, " ").trim() &&
      !block.querySelector("img, hr, input, table")
    ) {
      block.remove();
    }
  }
}
