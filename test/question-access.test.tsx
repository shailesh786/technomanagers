import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { FREE_ANSWERS_KEY, QuestionAccessProvider, useQuestionAccess } from '@/contexts/QuestionAccessContext';

// vi.mock factories are hoisted above imports, so anything they close over
// has to be created with vi.hoisted.
const { authState, track } = vi.hoisted(() => ({
  authState: { user: null as null | { id: string }, isLoading: false },
  track: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => authState }));
vi.mock('@/lib/analytics', () => ({ track }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QuestionAccessProvider>{children}</QuestionAccessProvider>
);

const mount = () => renderHook(() => useQuestionAccess(), { wrapper });

const read = (result: { current: ReturnType<typeof useQuestionAccess> }, id: string) => {
  act(() => {
    result.current.recordAnswerOpened(id);
  });
};

beforeEach(() => {
  authState.user = null;
  authState.isLoading = false;
  localStorage.clear();
  track.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('free-answer gate — a true 2 free answers', () => {
  it('lets an anonymous visitor read two answers in full and keeps both readable', () => {
    const { result } = mount();
    expect(result.current.isAnswerLocked('q1')).toBe(false);

    read(result, 'q1');
    expect(result.current.openedCount).toBe(1);
    expect(result.current.isAnswerLocked('q2')).toBe(false);

    // The second read uses up the allowance, but q2 itself is one of the free
    // answers — so it stays open. Visitors really get the 2 the modal promises.
    read(result, 'q2');
    expect(result.current.openedCount).toBe(2);
    expect(result.current.isAnswerLocked('q1')).toBe(false);
    expect(result.current.isAnswerLocked('q2')).toBe(false);
    expect(result.current.gateOpen).toBe(false);
  });

  it('locks the third distinct answer, and never counts the same one twice', () => {
    const { result } = mount();
    read(result, 'q1');
    read(result, 'q1');
    expect(result.current.openedCount).toBe(1);

    read(result, 'q2');
    expect(result.current.isAnswerLocked('q3')).toBe(true);
    expect(result.current.maxFreeAnswers).toBe(2);
  });

  it('keeps the count across a reload', () => {
    const first = mount();
    read(first.result, 'q1');
    read(first.result, 'q2');
    expect(JSON.parse(localStorage.getItem(FREE_ANSWERS_KEY)!)).toEqual(['q1', 'q2']);
    first.unmount();

    const { result } = mount();
    expect(result.current.openedCount).toBe(2);
    expect(result.current.isAnswerLocked('q3')).toBe(true);
    expect(result.current.isAnswerLocked('q1')).toBe(false);
  });

  it('never locks a signed-in user, and does not count their reads', () => {
    localStorage.setItem(FREE_ANSWERS_KEY, JSON.stringify(['q1', 'q2']));
    authState.user = { id: 'u1' };
    const { result } = mount();

    expect(result.current.isAnswerLocked('q3')).toBe(false);
    read(result, 'q3');
    expect(JSON.parse(localStorage.getItem(FREE_ANSWERS_KEY)!)).toEqual(['q1', 'q2']);
  });

  it('locks nobody while the session is still resolving', () => {
    localStorage.setItem(FREE_ANSWERS_KEY, JSON.stringify(['q1', 'q2']));
    authState.isLoading = true;
    const { result } = mount();
    expect(result.current.openedCount).toBe(2);
    expect(result.current.isAnswerLocked('q3')).toBe(false);
  });

  it('starts from zero when the stored value is not one it wrote', () => {
    localStorage.setItem(FREE_ANSWERS_KEY, 'not json');
    expect(mount().result.current.openedCount).toBe(0);

    localStorage.setItem(FREE_ANSWERS_KEY, JSON.stringify({ q1: true }));
    expect(mount().result.current.openedCount).toBe(0);

    localStorage.setItem(FREE_ANSWERS_KEY, JSON.stringify(['q1', 7, null]));
    expect(mount().result.current.openedCount).toBe(1);
  });

  it('still counts for the page load when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = mount();
    read(result, 'q1');
    read(result, 'q2');
    expect(result.current.isAnswerLocked('q3')).toBe(true);
  });

  it('opens the gate and reports why, with the number of answers read', () => {
    const { result } = mount();
    read(result, 'q1');
    read(result, 'q2');
    act(() => {
      result.current.openGate('answer_locked');
    });
    expect(result.current.gateOpen).toBe(true);
    expect(track).toHaveBeenCalledWith('signin_gate_shown', {
      reason: 'answer_locked',
      surface: 'modal',
      viewed_count: 2,
    });
  });
});
