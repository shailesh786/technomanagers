import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TooltipProvider } from '@/components/ui/tooltip';
import QuestionDetailClient from '@/components/questions/QuestionDetailClient';
import type { RelatedCluster } from '@/lib/related-questions';
import type { Question } from '@/types';

// vi.mock factories are hoisted above imports, so anything they close over
// has to be created with vi.hoisted.
const { access, router, state, track } = vi.hoisted(() => ({
  access: {
    isAnswerLocked: vi.fn((_id: string) => false),
    recordAnswerOpened: vi.fn(),
    maxFreeAnswers: 2,
    setGateOpen: vi.fn(),
    openGate: vi.fn(),
  },
  router: { replace: vi.fn(), push: vi.fn() },
  state: { user: null as null | { id: string } },
  track: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/lib/analytics', async (original) => ({ ...(await original<typeof import('@/lib/analytics')>()), track }));
vi.mock('sonner', () => ({ toast: { info: vi.fn(), success: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/contexts/QuestionAccessContext', () => ({ useQuestionAccess: () => access }));
vi.mock('@/hooks/useLikes', () => ({
  useUserLikedQuestion: () => ({ data: false }),
  useToggleQuestionLike: () => ({ mutate: vi.fn() }),
  useUserLikedQuestionIds: () => ({ data: new Set<string>() }),
  useToggleLike: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/hooks/useComments', () => ({ useCommentCount: () => ({ data: 0 }) }));
// Stand-in for the community answers so the DOM order around them can be asserted.
vi.mock('@/components/questions/CommentsSection', () => ({ default: () => <div data-testid="comments" /> }));

const SHORT_ANSWER = 'Start by re-baselining the plan: find the critical path, then cut scope before adding people.';
// Over 130 words, so the page previews it instead of showing it whole.
const LONG_ANSWER = [
  'This is a delivery question. Not a blame question.',
  '',
  'Step 1. Re-baseline',
  ...Array.from({ length: 14 }, (_, i) => `- Point ${i + 1} adds enough words to make this a long answer worth previewing.`),
].join('\n');

const question = {
  id: 'q1',
  question_text: "Walk me through how you'd handle a project that's behind schedule.",
  company: ['Amazon', 'Meta'],
  category: ['Program Management'],
  tags: null,
  difficulty: 'Medium',
  role: null,
  sample_answer: SHORT_ANSWER,
  status: 'published',
  upvotes: 4,
  created_at: null,
  updated_at: null,
};

vi.mock('@/hooks/useQuestions', () => ({
  useQuestion: () => ({ data: question, isLoading: false }),
  useSavedQuestions: () => ({ data: [] }),
  useSaveQuestion: () => ({ mutate: vi.fn() }),
  useUnsaveQuestion: () => ({ mutate: vi.fn() }),
}));

const relatedRow = (id: string, question_text: string): Question => ({
  id,
  question_text,
  company: ['Meta'],
  category: ['Program Management'],
  tags: null,
  difficulty: 'Medium',
  role: null,
  sample_answer: null,
  status: 'published',
  upvotes: 2,
  created_at: null,
  updated_at: null,
  comment_count: 0,
});

const clusters: RelatedCluster[] = [
  {
    kind: 'category',
    heading: 'More Program Management Questions',
    viewAllHref: '/questions/category/program-management',
    total: 2,
    items: [relatedRow('r1', 'Tell me about a time you influenced without authority.')],
  },
  {
    kind: 'company',
    heading: 'More Questions Asked at Amazon',
    viewAllHref: '/questions/company/amazon',
    total: 5,
    items: [relatedRow('r2', 'How do you handle disagreements with engineering?')],
  },
];

const neighbours = { prev: { id: 'p1', question_text: 'Previous' }, next: null };

const renderPage = (related: RelatedCluster[] = clusters) =>
  render(
    <TooltipProvider>
      <QuestionDetailClient id="q1" clusters={related} neighbours={neighbours} />
    </TooltipProvider>,
  );

const answerBox = () => document.getElementById('sample-answer')!;
const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

beforeEach(() => {
  access.isAnswerLocked.mockReset().mockReturnValue(false);
  access.recordAnswerOpened.mockClear();
  access.setGateOpen.mockClear();
  access.openGate.mockClear();
  router.replace.mockClear();
  router.push.mockClear();
  track.mockClear();
  state.user = null;
  question.sample_answer = SHORT_ANSWER;
});

describe('QuestionDetailClient — content in the HTML', () => {
  it('puts the sample answer straight under the question, ahead of the like and save bar', () => {
    renderPage();
    const answer = answerBox();
    expect(answer).toHaveClass('question-answer');
    expect(answer).toHaveTextContent(SHORT_ANSWER);

    const heading = screen.getByRole('heading', { level: 1, name: question.question_text });
    // Related cards have their own Save buttons further down; the first one is the page's.
    const save = screen.getAllByRole('button', { name: 'Save' })[0];
    expect(before(heading, answer)).toBe(true);
    expect(before(answer, save)).toBe(true);
  });

  it('shows the opening of a long answer and opens the rest in place', () => {
    question.sample_answer = LONG_ANSWER;
    renderPage();
    expect(answerBox()).toHaveTextContent('Point 14 adds enough words');
    expect(answerBox().className).toContain('max-h-56');

    fireEvent.click(screen.getByRole('button', { name: 'Read the full answer' }));
    expect(answerBox().className).not.toContain('max-h-56');
    expect(access.recordAnswerOpened).toHaveBeenCalledWith('q1');
    expect(track).toHaveBeenCalledWith('answer_revealed', { question_id: 'q1', signed_in: false });
  });

  it('asks for sign-in on the page once the free answers are used: no redirect, the question stays', () => {
    access.isAnswerLocked.mockReturnValue(true);
    question.sample_answer = LONG_ANSWER;
    renderPage();

    // The page itself is never gated, and it is counted like any other view.
    expect(screen.getByRole('heading', { level: 1, name: question.question_text })).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
    expect(access.openGate).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('question_viewed', expect.objectContaining({ question_id: 'q1', has_answer: true }));

    fireEvent.click(screen.getByRole('button', { name: 'Sign in to read the full answer' }));
    expect(access.openGate).toHaveBeenCalledWith('answer_locked');
    expect(answerBox().className).toContain('max-h-56');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('links company badges and category chips to the filtered list', () => {
    renderPage();
    expect(screen.getByRole('link', { name: 'Amazon' })).toHaveAttribute('href', '/questions/company/amazon');
    expect(screen.getByRole('link', { name: 'Meta' })).toHaveAttribute('href', '/questions/company/meta');
    // The category appears twice — breadcrumb and chip — and both must point at the filter.
    const categoryLinks = screen.getAllByRole('link', { name: 'Program Management' });
    expect(categoryLinks).toHaveLength(2);
    for (const link of categoryLinks) {
      expect(link).toHaveAttribute('href', '/questions/category/program-management');
    }
  });

  it('shows a breadcrumb trail Home › Questions › category › this question', () => {
    renderPage();
    const nav = screen.getByRole('navigation', { name: /breadcrumb/i });
    const links = within(nav).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')]);
    expect(links).toEqual([
      ['Home', '/'],
      ['Questions', '/questions'],
      ['Program Management', '/questions/category/program-management'],
    ]);
    expect(within(nav).getByText(question.question_text)).toHaveAttribute('aria-current', 'page');
  });

  it('renders the related clusters and pager below the community answers, after the sample answer', () => {
    renderPage();
    const answer = answerBox();
    const comments = screen.getByTestId('comments');
    const category = screen.getByRole('region', { name: 'More Program Management Questions' });
    const company = screen.getByRole('region', { name: 'More Questions Asked at Amazon' });
    const pager = screen.getByRole('navigation', { name: /previous and next question/i });

    expect(before(answer, comments)).toBe(true);
    expect(before(comments, category)).toBe(true);
    expect(before(category, company)).toBe(true);
    expect(before(company, pager)).toBe(true);

    expect(within(category).getByRole('link', { name: /influenced without authority/ })).toHaveAttribute('href', '/questions/r1');
    expect(within(company).getByRole('link', { name: /disagreements with engineering/ })).toHaveAttribute('href', '/questions/r2');
    expect(within(pager).getByRole('link', { name: /previous question/i })).toHaveAttribute('href', '/questions/p1');
  });

  it('omits the clusters when there are none but keeps the pager', () => {
    renderPage([]);
    // The sample answer is a labelled region too; only the clusters go.
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-labelledby'))).toEqual(['sample-answer-heading']);
    expect(screen.getByRole('navigation', { name: /previous and next question/i })).toBeInTheDocument();
  });
});
