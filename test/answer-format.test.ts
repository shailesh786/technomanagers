import { describe, expect, it } from 'vitest';
import { answerStats, parseAnswer, splitLabel } from '@/lib/answer-format';

describe('parseAnswer — house-style plain text into blocks', () => {
  it('reads an opening paragraph, step headings, bullets and numbered points', () => {
    const blocks = parseAnswer(
      [
        'This is a metrics question with a twist.',
        '',
        'Step 1. Clarifying Questions',
        '- Dating as a whole? Assume the whole product.',
        '- Market? Assume the US.',
        '',
        'Step 2. Strategy',
        '1. Curate first.',
        '2. Then build.',
      ].join('\n'),
    );

    expect(blocks).toEqual([
      { type: 'paragraph', text: 'This is a metrics question with a twist.', lead: false, spaced: false },
      { type: 'heading', step: 1, text: 'Clarifying Questions', spaced: true },
      {
        type: 'list',
        ordered: false,
        start: 1,
        spaced: false,
        items: [
          { text: 'Dating as a whole? Assume the whole product.', children: [] },
          { text: 'Market? Assume the US.', children: [] },
        ],
      },
      { type: 'heading', step: 2, text: 'Strategy', spaced: true },
      {
        type: 'list',
        ordered: true,
        start: 1,
        spaced: false,
        items: [
          { text: 'Curate first.', children: [] },
          { text: 'Then build.', children: [] },
        ],
      },
    ]);
  });

  it('accepts the other ways a step line gets typed', () => {
    for (const line of ['Step 3: Metrics', 'STEP 3 - Metrics', 'step 3) Metrics', 'Step 3 — Metrics']) {
      expect(parseAnswer(line)).toEqual([{ type: 'heading', step: 3, text: 'Metrics', spaced: false }]);
    }
    expect(parseAnswer('## Metrics')).toEqual([{ type: 'heading', text: 'Metrics', spaced: false }]);
  });

  it('nests an indented bullet under the item above it', () => {
    const blocks = parseAnswer(['- Cost', '  - Cost of goods', '  - Expiry and write-offs', '- Revenue'].join('\n'));
    expect(blocks).toEqual([
      {
        type: 'list',
        ordered: false,
        start: 1,
        spaced: false,
        items: [
          { text: 'Cost', children: ['Cost of goods', 'Expiry and write-offs'] },
          { text: 'Revenue', children: [] },
        ],
      },
    ]);
  });

  it('marks a short line directly above a list as its lead, and keeps a long one a paragraph', () => {
    const long = 'A much longer sentence that explains at length why the following three levers matter to the business case.';
    const blocks = parseAnswer(['Three levers:', '- Price', '', long, '- Volume'].join('\n'));
    expect(blocks.map((b) => (b.type === 'paragraph' ? [b.text, b.lead] : b.type))).toEqual([
      ['Three levers:', true],
      'list',
      [long, false],
      'list',
    ]);
  });

  it('keeps numbering when numbered points are separated by blank lines or sub-bullets', () => {
    const blocks = parseAnswer(['1. Curate first.', '- from partners', '2. Then build.', '', '3. Then scale.'].join('\n'));
    const lists = blocks.filter((b) => b.type === 'list');
    expect(lists.map((l) => (l.type === 'list' ? [l.ordered, l.start] : null))).toEqual([
      [true, 1],
      [false, 1],
      [true, 2],
      [true, 3],
    ]);
  });

  it('treats a numbered line standing alone as a section title', () => {
    const blocks = parseAnswer(['1. Scope & Goal', '', 'A) Goal: lower acquisition cost.', '', '2. The Strategy', '', 'Text.'].join('\n'));
    expect(blocks.map((b) => [b.type, b.type === 'list' ? '' : b.text])).toEqual([
      ['heading', '1. Scope & Goal'],
      ['paragraph', 'A) Goal: lower acquisition cost.'],
      ['heading', '2. The Strategy'],
      ['paragraph', 'Text.'],
    ]);
    // A full sentence alone between blank lines is still a list item.
    expect(parseAnswer(['Intro.', '', '1. Curate first, then build.', '', 'Outro.'].join('\n'))[1].type).toBe('list');
  });

  it('records where the source left a blank line, and copes with Windows line endings', () => {
    const blocks = parseAnswer('First.\r\nSecond.\r\n\r\nThird.');
    expect(blocks.map((b) => b.spaced)).toEqual([false, false, true]);
  });

  it('returns nothing for an empty answer', () => {
    expect(parseAnswer('  \n\n ')).toEqual([]);
  });
});

describe('splitLabel — short labels get set in bold', () => {
  it('splits a short label from its text', () => {
    expect(splitLabel('Interview tip: say the sequence first.')).toEqual({
      label: 'Interview tip',
      rest: 'say the sequence first.',
    });
    expect(splitLabel('North Star: cost per resolved query, not cost per query.')?.label).toBe('North Star');
    expect(splitLabel('A) Goal: lower acquisition cost.')?.label).toBe('A) Goal');
  });

  it('leaves sentences, times, links and bracketed colons alone', () => {
    expect(splitLabel('Start by re-baselining the plan: find the critical path.')).toBeNull();
    expect(splitLabel('Assume CTR is down. Three candidates: price, rank, images.')).toBeNull();
    expect(splitLabel('At 9:30 the rush starts.')).toBeNull();
    expect(splitLabel('See https://example.com for the data.')).toBeNull();
    expect(splitLabel('Wrongful removal rate (proxy: appeals upheld) should fall.')).toBeNull();
    expect(splitLabel('Three levers:')).toBeNull();
    expect(splitLabel('lowercase: is not a label')).toBeNull();
  });
});

describe('answerStats', () => {
  it('counts words, not list markers or symbols, and rounds the reading time', () => {
    expect(answerStats('- One two\n- Three → four')).toEqual({ words: 4, minutes: 1 });
    expect(answerStats(Array(449).fill('word').join(' '))).toEqual({ words: 449, minutes: 2 });
    expect(answerStats(Array(629).fill('word').join(' '))).toEqual({ words: 629, minutes: 3 });
  });
});
