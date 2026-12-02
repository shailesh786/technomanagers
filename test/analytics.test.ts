import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  ANALYTICS_OPT_OUT_KEY,
  consumeSignInIntent,
  disableAnalytics,
  isAnalyticsOptedOut,
  markSignInStarted,
  parseTrackProps,
  resetAnalyticsForTests,
  setAnalyticsClient,
  setAnalyticsOptOut,
  track,
  trackAttrs,
  viewAttrs,
} from '@/lib/analytics';

describe('lib/analytics', () => {
  beforeEach(() => {
    resetAnalyticsForTests();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('queues events until the SDK is ready, then delivers them in order', () => {
    track('cohort_bar_click');
    track('cohort_apply_click', { placement: 'hero' });
    const capture = vi.fn();
    setAnalyticsClient({ capture });
    expect(capture.mock.calls).toEqual([
      ['cohort_bar_click', undefined],
      ['cohort_apply_click', { placement: 'hero' }],
    ]);
    track('answer_revealed', { question_id: 'q1', signed_in: false });
    expect(capture).toHaveBeenLastCalledWith('answer_revealed', { question_id: 'q1', signed_in: false });
  });

  it('drops empty props and truncates long strings', () => {
    const capture = vi.fn();
    setAnalyticsClient({ capture });
    track('question_viewed', { question_id: 'q1', company: undefined, category: null, difficulty: '', has_answer: false });
    expect(capture).toHaveBeenLastCalledWith('question_viewed', { question_id: 'q1', has_answer: false });
    track('question_search', { query: 'x'.repeat(500) });
    expect((capture.mock.lastCall?.[1] as { query: string }).query).toHaveLength(200);
  });

  it('caps the queue so a page that never loads the SDK cannot grow without bound', () => {
    for (let i = 0; i < 250; i++) track('questions_load_more', { page: i });
    const capture = vi.fn();
    setAnalyticsClient({ capture });
    expect(capture).toHaveBeenCalledTimes(100);
  });

  it('records nothing once disabled, including what was already queued', () => {
    track('cohort_bar_click');
    disableAnalytics();
    track('cohort_bar_dismissed');
    const capture = vi.fn();
    setAnalyticsClient({ capture });
    expect(capture).not.toHaveBeenCalled();
  });

  it('remembers an opt-out per browser', () => {
    expect(isAnalyticsOptedOut()).toBe(false);
    setAnalyticsOptOut(true);
    expect(localStorage.getItem(ANALYTICS_OPT_OUT_KEY)).toBe('1');
    expect(isAnalyticsOptedOut()).toBe(true);
    setAnalyticsOptOut(false);
    expect(isAnalyticsOptedOut()).toBe(false);
  });

  it('builds data attributes that round-trip through parseTrackProps', () => {
    const attrs = trackAttrs('course_card_click', { course: 'AI PM "Pro"', external: true, extra: undefined });
    expect(attrs['data-track']).toBe('course_card_click');
    expect(parseTrackProps(attrs['data-track-props'] ?? null)).toEqual({ course: 'AI PM "Pro"', external: true });
    expect(trackAttrs('cohort_bar_click')).toEqual({ 'data-track': 'cohort_bar_click' });
    expect(viewAttrs('cohort_section_viewed', { section: 'faqs' })).toEqual({
      'data-track-view': 'cohort_section_viewed',
      'data-track-props': '{"section":"faqs"}',
    });
  });

  it('ignores malformed data-track-props', () => {
    expect(parseTrackProps(null)).toBeUndefined();
    expect(parseTrackProps('not json')).toBeUndefined();
    expect(parseTrackProps('[1,2]')).toBeUndefined();
  });

  it('carries the sign-in source across the OAuth round trip, once', () => {
    const capture = vi.fn();
    setAnalyticsClient({ capture });
    markSignInStarted('gate');
    expect(capture).toHaveBeenCalledWith('sign_in_started', { source: 'gate' });
    expect(consumeSignInIntent()).toBe('gate');
    expect(consumeSignInIntent()).toBeNull();
  });

  it('forgets a sign-in that was started long ago', () => {
    markSignInStarted('navbar');
    expect(consumeSignInIntent(Date.now() + 16 * 60 * 1000)).toBeNull();
  });
});
