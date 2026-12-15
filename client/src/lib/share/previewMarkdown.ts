// Prepares generated share markdown for PostMarkdownPreview, for the share
// preview only. The Raw tab and the copied text always use the original.
//
// PostMarkdownPreview turns every blank line into a "&nbsp;" line before
// parsing, and its list renderer can only draw text inside a list item. Two
// kinds of post markdown make it fail with "Error parsing markdown":
//
// 1. A block nested inside a list item (an indented code block, quote, table,
//    heading or rule under a "*" or "1." item). flattenNestedListBlocks moves
//    such a block out of the item, so it shows right below the item instead.
// 2. A list or a blockquote followed by a blank line and another block. The
//    "&nbsp;" line is read as a continuation of the list item or quote, which
//    pulls the next block inside it. endListsAndQuotes puts an invisible HTML
//    comment line after the last line of the list or quote so it ends there.
//
// Markdown that has neither shape comes back unchanged.

const LIST_LINE = /^\s*([*+-]|\d+[.)])\s/;
const FENCE_LINE = /^\s*```/;
const QUOTE_LINE = /^\s*>/;
const TABLE_LINE = /^\s*\|/;
const HEADING_LINE = /^\s*#{1,6}\s/;
const SETEXT_UNDERLINE = /^\s*(=+|-+)\s*$/;
const RULE_LINE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const ORDERED_ITEM = /^(\s*\d+)([.)])(\s)/;
const INDENTED_LINE = /^\s/;
const BLOCK_END_MARKER = "<!-- -->";

const isBlank = (line: string | undefined): boolean => line?.trim() === "";

const indentOf = (line: string): number =>
  line.length - line.trimStart().length;

const dedent = (line: string, amount: number): string =>
  line.replace(new RegExp(`^\\s{0,${amount}}`), "");

// ── 1. Blocks nested inside list items ────────────────────────────────────

export const flattenNestedListBlocks = (markdown: string): string => {
  const lines = markdown.split("\n");
  const result: string[] = [];

  let inCodeBlock = false;
  let inList = false;
  // The renderer numbers every list from 1, so after a block has been moved
  // out of an ordered list the remaining numbers are written as plain text.
  let keepNumbers = false;
  let i = 0;

  const pushMarker = () => {
    if (result[result.length - 1] !== BLOCK_END_MARKER) {
      result.push(BLOCK_END_MARKER);
    }
  };

  // Pushes the lines from `start` while `belongs` holds, moved out to the left
  // edge. Returns the index of the first line that is no longer part of it.
  const pushDedentedRun = (
    start: number,
    indent: number,
    belongs: (line: string) => boolean,
  ): number => {
    let index = start;
    while (index < lines.length && belongs(lines[index])) {
      result.push(dedent(lines[index], indent));
      index++;
    }
    pushMarker();
    return index;
  };

  while (i < lines.length) {
    const line = lines[i];

    if (inCodeBlock) {
      result.push(line);
      if (FENCE_LINE.test(line)) inCodeBlock = false;
      i++;
      continue;
    }

    if (isBlank(line)) {
      result.push(line);
      i++;
      continue;
    }

    if (FENCE_LINE.test(line)) {
      if (inList && INDENTED_LINE.test(line)) {
        const indent = indentOf(line);
        keepNumbers = true;
        pushMarker();
        result.push(dedent(line, indent));
        i++;
        while (i < lines.length) {
          result.push(dedent(lines[i], indent));
          const isClosing = FENCE_LINE.test(lines[i]);
          i++;
          if (isClosing) break;
        }
        continue;
      }
      inCodeBlock = true;
      result.push(line);
      i++;
      continue;
    }

    if (LIST_LINE.test(line)) {
      inList = true;
      result.push(keepNumbers ? line.replace(ORDERED_ITEM, "$1\\$2$3") : line);
      i++;
      continue;
    }

    if (inList && INDENTED_LINE.test(line)) {
      const indent = indentOf(line);
      const isNestedBlock =
        QUOTE_LINE.test(line) ||
        TABLE_LINE.test(line) ||
        HEADING_LINE.test(line) ||
        RULE_LINE.test(line);
      if (isNestedBlock) keepNumbers = true;

      if (QUOTE_LINE.test(line)) {
        pushMarker();
        i = pushDedentedRun(i, indent, (l) => QUOTE_LINE.test(l));
        continue;
      }
      if (TABLE_LINE.test(line)) {
        pushMarker();
        i = pushDedentedRun(i, indent, (l) => TABLE_LINE.test(l));
        continue;
      }
      if (HEADING_LINE.test(line) || RULE_LINE.test(line)) {
        pushMarker();
        i = pushDedentedRun(i, indent, (l) => l === line);
        continue;
      }
    } else if (!INDENTED_LINE.test(line) && isBlank(lines[i - 1])) {
      inList = false;
      keepNumbers = false;
    }

    // A text line right under a list that is itself underlined ("Title" over
    // "=====") would become a heading inside the last list item.
    if (
      inList &&
      !INDENTED_LINE.test(line) &&
      SETEXT_UNDERLINE.test(lines[i + 1] ?? "")
    ) {
      pushMarker();
      inList = false;
      keepNumbers = false;
    }

    result.push(line);
    i++;
  }

  return result.join("\n");
};

// ── 2. Lists and quotes followed by another block ─────────────────────────

export const endListsAndQuotes = (markdown: string): string => {
  const lines = markdown.split("\n");
  const result: string[] = [];

  let inCodeBlock = false;
  let inList = false;

  const pushMarker = () => {
    if (result[result.length - 1] !== BLOCK_END_MARKER) {
      result.push(BLOCK_END_MARKER);
    }
  };

  const nextContentIndex = (from: number): number => {
    let index = from;
    while (index < lines.length && isBlank(lines[index])) index++;
    return index;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    result.push(line);

    if (FENCE_LINE.test(line)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock || isBlank(line)) continue;

    if (LIST_LINE.test(line)) {
      inList = true;
    } else if (!INDENTED_LINE.test(line) && isBlank(lines[i - 1])) {
      inList = false;
    }

    const nextLine = lines[i + 1];

    if (
      inList &&
      nextLine !== undefined &&
      !isBlank(nextLine) &&
      !INDENTED_LINE.test(nextLine) &&
      (QUOTE_LINE.test(nextLine) || TABLE_LINE.test(nextLine))
    ) {
      pushMarker();
      inList = false;
      continue;
    }

    if (!isBlank(nextLine)) continue;

    const next = nextContentIndex(i + 1);
    if (next >= lines.length) continue;

    if (QUOTE_LINE.test(line) || TABLE_LINE.test(line)) {
      pushMarker();
      inList = false;
      continue;
    }

    if (!inList) continue;

    const nextContent = lines[next];
    const continuesList =
      LIST_LINE.test(nextContent) || INDENTED_LINE.test(nextContent);
    if (!continuesList) {
      pushMarker();
      inList = false;
    }
  }

  return result.join("\n");
};

// ── Entry point ───────────────────────────────────────────────────────────

export const prepareShareMarkdown = (markdown: string): string =>
  endListsAndQuotes(flattenNestedListBlocks(markdown));
