/**
 * lib/answer-format.ts — turns a sample answer's plain text into blocks the
 * question page can typeset: step headings, paragraphs, bullet and numbered
 * lists. Pure and dependency-free, so the server render and the client
 * hydrate to the same markup.
 *
 * Answers are written in Admin as plain text in a steady house style:
 *
 *   An opening paragraph.
 *
 *   Step 3. Stakeholders and Value
 *   - Daters: meet someone compatible.
 *     - a sub-point, indented two spaces
 *   1. A numbered point
 *   Interview tip: say the sequence first.
 *
 * Nothing here is Markdown and nothing is ever treated as HTML: every block
 * carries plain strings that React escapes.
 */

export interface AnswerListItem {
  text: string;
  /** Sub-points written with an indent under this item. */
  children: string[];
}

interface BlockBase {
  /** A blank line came before this block in the source: give it more room. */
  spaced: boolean;
}

export type AnswerBlock =
  | (BlockBase & { type: 'heading'; text: string; /** N of a "Step N." line */ step?: number })
  | (BlockBase & { type: 'paragraph'; text: string; /** Short line introducing the list right under it */ lead: boolean })
  | (BlockBase & { type: 'list'; ordered: boolean; /** First number of a numbered list */ start: number; items: AnswerListItem[] });

/** Answers at or under this length are shown whole: there is nothing to preview. */
export const ANSWER_PREVIEW_MIN_WORDS = 130;

const STEP = /^step\s+(\d+)\s*[.:)\u2013\u2014-]\s*(\S.*)$/i;
const MARKDOWN_HEADING = /^#{1,6}\s+(\S.*)$/;
const BULLET = /^[-*\u2022]\s+(\S.*)$/;
const NUMBERED = /^(\d{1,2})[.)]\s+(\S.*)$/;
const INDENTED = /^(?: {2,}|\t)/;
const LEAD_MAX_CHARS = 80;
const TITLE_MAX_CHARS = 70;

const isBlank = (line: string | undefined) => line === undefined || line.trim() === '';

/** "1. Scope & Goal" alone between blank lines is a section title, not a one-item list. */
const isNumberedTitle = (lines: string[], index: number, body: string) =>
  isBlank(lines[index - 1]) &&
  isBlank(lines[index + 1]) &&
  lines.slice(index + 1).some((line) => !isBlank(line)) &&
  body.length <= TITLE_MAX_CHARS &&
  !/[.?!:;,]$/.test(body) &&
  !splitLabel(body);

export function parseAnswer(raw: string): AnswerBlock[] {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const blocks: AnswerBlock[] = [];
  let blankBefore = false;

  lines.forEach((line, index) => {
    const text = line.trim();
    if (!text) {
      blankBefore = true;
      return;
    }
    const spaced = blankBefore && blocks.length > 0;
    blankBefore = false;
    const previous = blocks[blocks.length - 1];

    const step = STEP.exec(text);
    if (step) {
      blocks.push({ type: 'heading', step: Number(step[1]), text: step[2].trim(), spaced });
      return;
    }
    const markdownHeading = MARKDOWN_HEADING.exec(text);
    if (markdownHeading) {
      blocks.push({ type: 'heading', text: markdownHeading[1].trim(), spaced });
      return;
    }

    const bullet = BULLET.exec(text);
    const numbered = bullet ? null : NUMBERED.exec(text);
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      const body = (bullet ? bullet[1] : numbered![2]).trim();

      if (INDENTED.test(line) && previous?.type === 'list' && !spaced) {
        previous.items[previous.items.length - 1].children.push(body);
        return;
      }
      if (numbered && isNumberedTitle(lines, index, body)) {
        blocks.push({ type: 'heading', text, spaced });
        return;
      }
      if (previous?.type === 'list' && previous.ordered === ordered && !spaced) {
        previous.items.push({ text: body, children: [] });
        return;
      }
      blocks.push({
        type: 'list',
        ordered,
        start: numbered ? Number(numbered[1]) : 1,
        items: [{ text: body, children: [] }],
        spaced,
      });
      return;
    }

    blocks.push({ type: 'paragraph', text, lead: false, spaced });
  });

  blocks.forEach((block, index) => {
    const next = blocks[index + 1];
    if (block.type === 'paragraph' && next?.type === 'list' && !next.spaced && block.text.length <= LEAD_MAX_CHARS) {
      block.lead = true;
    }
  });

  return blocks;
}

const LABEL = /^([A-Z0-9][^:.?!"\u201C\u201D]{0,39}):\s+(\S.*)$/;
const LABEL_MAX_WORDS = 4;

/**
 * "Interview tip: say the sequence first." → the label and the rest, so the
 * page can set the label in bold. Null when the line does not open with a
 * short label: a longer clause before the colon is a sentence, and a time
 * such as 9:30 or a URL has no space after the colon.
 */
export function splitLabel(text: string): { label: string; rest: string } | null {
  const match = LABEL.exec(text);
  if (!match) return null;
  const label = match[1].trim();
  if (label.split(/\s+/).length > LABEL_MAX_WORDS) return null;
  // "Wrongful removal rate (proxy: appeals upheld)" — the colon sits inside the bracket.
  const opened = (label.match(/\(/g) ?? []).length;
  const closed = (label.match(/\)/g) ?? []).length;
  if (opened > closed) return null;
  return { label, rest: match[2] };
}

const READING_WORDS_PER_MINUTE = 200;

/** Word count (list markers and stray symbols are not words) and a reading time. */
export function answerStats(raw: string): { words: number; minutes: number } {
  const words = raw.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
  return { words, minutes: Math.max(1, Math.round(words / READING_WORDS_PER_MINUTE)) };
}
