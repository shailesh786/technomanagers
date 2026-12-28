import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import SampleAnswer, { ANSWER_AFTER_SIGN_IN_KEY } from '@/components/questions/SampleAnswer';

// vi.mock factories are hoisted above imports, so anything they close over
// has to be created with vi.hoisted.
const { access, state, track } = vi.hoisted(() => ({
  access: {
    isAnswerLocked: vi.fn((_id: string) => false),
    recordAnswerOpened: vi.fn(),
    openGate: vi.fn(),
    maxFreeAnswers: 2,
  },
  state: { user: null as null | { id: string } },
  track: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/contexts/QuestionAccessContext', () => ({ useQuestionAccess: () => access }));
vi.mock('@/lib/analytics', () => ({ track }));

const LAST_LINE = 'Point 12 adds enough words to make this a long answer worth previewing.';

// House style, and long enough (over 130 words) to be previewed.
const LONG_ANSWER = [
  'This is a metrics question with a twist. Not an engagement question.',
  '',
  'Step 1. Clarifying Questions',
  '- Dating as a whole, or one feature? Assume the whole product.',
  '- Market? Assume the US.',
  '',
  'Step 2. North Star',
  'Weekly meaningful conversations per active dater.',
  '1. Why not matches? A match costs one tap.',
  '2. Why not time spent? More time often means nobody was found.',
  '',
  'Interview tip: say what you would not measure, and why.',
  '',
  ...Array.from({ length: 12 }, (_, i) => `Point ${i + 1} adds enough words to make this a long answer worth previewing.`),
].join('\n');

const SHORT_ANSWER = 'Start by re-baselining the plan: find the critical path, then cut scope before adding people.';

const renderAnswer = (answer = LONG_ANSWER) => render(<SampleAnswer questionId="q1" answer={answer} />);
const answerBox = () => document.getElementById('sample-answer')!;
const isClipped = () => answerBox().className.includes('max-h-56');

beforeEach(() => {
  access.isAnswerLocked.mockReset().mockReturnValue(false);
  access.recordAnswerOpened.mockClear();
  access.openGate.mockClear();
  track.mockClear();
  state.user = null;
  sessionStorage.clear();
});

describe('SampleAnswer — the opening is shown, the rest is one press away', () => {
  it('renders the whole answer into the DOM, clipped, with its length and one button', () => {
    renderAnswer();
    expect(screen.getByRole('heading', { level: 2, name: 'Sample answer' })).toBeInTheDocument();
    expect(screen.getByText(/^\d+ words · 1 min read$/)).toBeInTheDocument();

    // The paywall JSON-LD and crawlers both rely on this element holding all of it.
    expect(answerBox()).toHaveClass('question-answer');
    expect(answerBox()).toHaveTextContent('This is a metrics question with a twist.');
    expect(answerBox()).toHaveTextContent(LAST_LINE);
    expect(isClipped()).toBe(true);

    const button = screen.getByRole('button', { name: 'Read the full answer' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAttribute('aria-controls', 'sample-answer');
  });

  it('typesets steps as headings, points as lists and labels in bold', () => {
    renderAnswer();
    expect(screen.getByRole('heading', { level: 3, name: 'Step 1. Clarifying Questions' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Step 2. North Star' })).toBeInTheDocument();

    const [bullets, numbered] = screen.getAllByRole('list');
    expect(bullets.tagName).toBe('UL');
    expect(within(bullets).getAllByRole('listitem')).toHaveLength(2);
    expect(numbered.tagName).toBe('OL');
    expect(within(numbered).getAllByRole('listitem')).toHaveLength(2);

    expect(screen.getByText('Interview tip:').tagName).toBe('STRONG');
    // Plain text only: nothing is ever interpreted as markup.
    expect(answerBox().querySelector('script, a, img')).toBeNull();
  });

  it('opens the rest in place, counts the read and reports it', () => {
    renderAnswer();
    fireEvent.click(screen.getByRole('button', { name: 'Read the full answer' }));

    expect(isClipped()).toBe(false);
    expect(access.recordAnswerOpened).toHaveBeenCalledWith('q1');
    expect(track).toHaveBeenCalledWith('answer_revealed', { question_id: 'q1', signed_in: false });

    const less = screen.getByRole('button', { name: 'Show less' });
    expect(less).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(less);
    expect(isClipped()).toBe(true);
    expect(screen.getByRole('button', { name: 'Read the full answer' })).toBeInTheDocument();
  });

  it('asks for sign-in on the page, and keeps the opening, when the free answers are used', () => {
    access.isAnswerLocked.mockReturnValue(true);
    renderAnswer();

    const button = screen.getByRole('button', { name: 'Sign in to read the full answer' });
    expect(screen.getByText(/You have read your 2 free answers/)).toBeInTheDocument();
    fireEvent.click(button);

    expect(access.openGate).toHaveBeenCalledWith('answer_locked');
    expect(access.recordAnswerOpened).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    expect(isClipped()).toBe(true);
    expect(answerBox()).toHaveTextContent('This is a metrics question with a twist.');
    // Remembered for the tab, so the page they return to after Google opens it.
    expect(sessionStorage.getItem(ANSWER_AFTER_SIGN_IN_KEY)).toBe('q1');
  });

  it('opens the answer they asked for once they come back signed in', () => {
    sessionStorage.setItem(ANSWER_AFTER_SIGN_IN_KEY, 'q1');
    state.user = { id: 'u1' };
    renderAnswer();

    expect(isClipped()).toBe(false);
    expect(track).toHaveBeenCalledWith('answer_revealed', { question_id: 'q1', signed_in: true });
    expect(sessionStorage.getItem(ANSWER_AFTER_SIGN_IN_KEY)).toBeNull();
  });

  it('does not open a different question after sign-in, or anything for a visitor still signed out', () => {
    sessionStorage.setItem(ANSWER_AFTER_SIGN_IN_KEY, 'another-question');
    state.user = { id: 'u1' };
    const { unmount } = renderAnswer();
    expect(isClipped()).toBe(true);
    expect(sessionStorage.getItem(ANSWER_AFTER_SIGN_IN_KEY)).toBe('another-question');
    unmount();

    sessionStorage.setItem(ANSWER_AFTER_SIGN_IN_KEY, 'q1');
    state.user = null;
    renderAnswer();
    expect(isClipped()).toBe(true);
    expect(track).not.toHaveBeenCalled();
  });

  it('shows a short answer whole, with nothing to press', () => {
    renderAnswer(SHORT_ANSWER);
    expect(answerBox()).toHaveTextContent(SHORT_ANSWER);
    expect(isClipped()).toBe(false);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
