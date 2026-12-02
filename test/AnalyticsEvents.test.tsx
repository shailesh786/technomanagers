import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';

// The key is read when the component module loads, so set it before the imports run.
const ph = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_POSTHOG_KEY = 'phc_test';
  return { init: vi.fn(), capture: vi.fn(), identify: vi.fn(), reset: vi.fn(), opt_out_capturing: vi.fn() };
});
vi.mock('posthog-js', () => ({ default: ph }));
vi.mock('next/navigation', () => ({ usePathname: () => '/cohort' }));

let auth: { user: { id: string; created_at: string } | null; isAdmin: boolean; isLoading: boolean };
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));

import AnalyticsEvents, { isProductionHost } from '@/components/analytics/AnalyticsEvents';
import { ANALYTICS_OPT_OUT_KEY, markSignInStarted, resetAnalyticsForTests, trackAttrs, viewAttrs } from '@/lib/analytics';

// jsdom has no IntersectionObserver: capture the callback and fire it by hand.
let intersect: (els: Element[]) => void = () => {};
const observed: Element[] = [];
class FakeObserver {
  constructor(private cb: IntersectionObserverCallback) {
    intersect = (els) =>
      this.cb(els.map((target) => ({ target, isIntersecting: true }) as IntersectionObserverEntry), this as unknown as IntersectionObserver);
  }
  observe(el: Element) { observed.push(el); }
  unobserve() {}
  disconnect() {}
}

/** Let the idle timer fire and the lazy `import('posthog-js')` resolve. */
async function loadSdk() {
  await act(async () => {
    vi.advanceTimersByTime(5000);
    await vi.dynamicImportSettled();
  });
}

describe('AnalyticsEvents', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.values(ph).forEach((fn) => fn.mockClear());
    resetAnalyticsForTests();
    localStorage.clear();
    sessionStorage.clear();
    observed.length = 0;
    auth = { user: null, isAdmin: false, isLoading: false };
    vi.stubGlobal('IntersectionObserver', FakeObserver);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('treats only technomanagers.in as the live site', () => {
    expect(isProductionHost('www.technomanagers.in')).toBe(true);
    expect(isProductionHost('technomanagers.in')).toBe(true);
    expect(isProductionHost('localhost')).toBe(false);
    expect(isProductionHost('technomanagers-git-feat-x.vercel.app')).toBe(false);
    expect(isProductionHost('technomanagers.in.evil.com')).toBe(false);
  });

  it('loads PostHog lazily, through the first-party proxy, with inputs masked', async () => {
    render(<AnalyticsEvents />);
    expect(ph.init).not.toHaveBeenCalled(); // nothing during first paint
    await loadSdk();
    expect(ph.init).toHaveBeenCalledTimes(1);
    const [key, config] = ph.init.mock.calls[0];
    expect(key).toBe('phc_test');
    expect(config).toMatchObject({ api_host: '/ingest', session_recording: { maskAllInputs: true } });
  });

  it('records a click on a data-track element — even one made before the SDK loaded', async () => {
    const { getByText } = render(
      <>
        <a href="#x" {...trackAttrs('cohort_apply_click', { placement: 'hero' })}>
          <span>Apply Now</span>
        </a>
        <button>Untracked</button>
        <AnalyticsEvents />
      </>,
    );
    fireEvent.click(getByText('Apply Now'));
    fireEvent.click(getByText('Untracked'));
    expect(ph.capture).not.toHaveBeenCalled();
    await loadSdk();
    expect(ph.capture.mock.calls).toEqual([['cohort_apply_click', { placement: 'hero' }]]);
  });

  it('records a section the first time it scrolls into view', async () => {
    const { getByTestId } = render(
      <>
        <section data-testid="faqs" {...viewAttrs('cohort_section_viewed', { section: 'faqs' })} />
        <AnalyticsEvents />
      </>,
    );
    await loadSdk();
    const section = getByTestId('faqs');
    expect(observed).toContain(section);
    act(() => intersect([section]));
    expect(ph.capture).toHaveBeenCalledWith('cohort_section_viewed', { section: 'faqs' });
  });

  it('identifies a signed-in visitor by id only and reports the completed sign-in', async () => {
    markSignInStarted('gate');
    auth = { user: { id: 'u1', created_at: new Date().toISOString() }, isAdmin: false, isLoading: false };
    render(<AnalyticsEvents />);
    await loadSdk();
    expect(ph.identify).toHaveBeenCalledWith('u1');
    expect(ph.capture).toHaveBeenCalledWith('sign_in_started', { source: 'gate' });
    expect(ph.capture).toHaveBeenCalledWith('sign_in_completed', { source: 'gate', is_new_user: true });
  });

  it('resets the identity when the visitor signs out', async () => {
    auth = { user: { id: 'u1', created_at: '2026-01-01T00:00:00Z' }, isAdmin: false, isLoading: false };
    const { rerender } = render(<AnalyticsEvents />);
    await loadSdk();
    auth = { user: null, isAdmin: false, isLoading: false };
    rerender(<AnalyticsEvents />);
    expect(ph.reset).toHaveBeenCalledTimes(1);
  });

  it('opts admins out on this browser and records nothing for them', async () => {
    auth = { user: { id: 'admin', created_at: '2026-01-01T00:00:00Z' }, isAdmin: true, isLoading: false };
    const { getByText } = render(
      <>
        <a href="#x" {...trackAttrs('cohort_bar_click')}>Bar</a>
        <AnalyticsEvents />
      </>,
    );
    await loadSdk();
    fireEvent.click(getByText('Bar'));
    expect(localStorage.getItem(ANALYTICS_OPT_OUT_KEY)).toBe('1');
    expect(ph.init).not.toHaveBeenCalled();
    expect(ph.identify).not.toHaveBeenCalled();
    expect(ph.capture).not.toHaveBeenCalled();
  });

  it('never loads the SDK on a browser that opted out earlier', async () => {
    localStorage.setItem(ANALYTICS_OPT_OUT_KEY, '1');
    const { getByText } = render(
      <>
        <a href="#x" {...trackAttrs('cohort_bar_click')}>Bar</a>
        <AnalyticsEvents />
      </>,
    );
    fireEvent.click(getByText('Bar'));
    await loadSdk();
    expect(ph.init).not.toHaveBeenCalled();
    expect(ph.capture).not.toHaveBeenCalled();
  });
});
