/**
 * lib/analytics.ts — the one place product events are named and sent.
 *
 * Call `track('event_name', { ...props })` from client code, or spread
 * `trackAttrs(...)` / `viewAttrs(...)` onto an element (works in Server
 * Components: they are plain data attributes that
 * components/analytics/AnalyticsEvents.tsx picks up with one delegated click
 * listener and one IntersectionObserver).
 *
 * Nothing here imports the analytics SDK. Events queue in memory until
 * AnalyticsEvents has lazy-loaded PostHog and calls setAnalyticsClient(), so
 * tracking adds no JavaScript to the first paint and is a silent no-op when
 * no key is configured.
 *
 * Every event name lives in AnalyticsEvent below. The hypothesis each one
 * serves is in docs/analytics/measurement-plan.md — add a row there when you
 * add an event.
 *
 * Never put personal data (name, email, phone, free-text answers) in props.
 */

export type AnalyticsEvent =
  // ── Sign-in ────────────────────────────────────────────────────────────
  | 'signin_gate_shown' // { reason, surface: 'modal' | 'toast', viewed_count? } — viewed_count = free full answers read
  | 'signin_gate_dismissed'
  | 'sign_in_started' // { source }
  | 'sign_in_completed' // { source, is_new_user }
  // ── Questions ──────────────────────────────────────────────────────────
  | 'question_viewed' // { question_id, has_answer, category, company, difficulty, signed_in }
  | 'answer_revealed' // { question_id, signed_in } — the full answer opened
  | 'question_liked' // { question_id, surface }
  | 'question_saved' // { question_id, surface }
  | 'comment_posted' // { question_id, is_reply }
  | 'question_filter_applied' // { filter, value }
  | 'question_search' // { query }
  | 'questions_load_more'
  | 'course_promo_click' // { course, external }
  // ── Cohort ─────────────────────────────────────────────────────────────
  | 'cohort_bar_click'
  | 'cohort_bar_dismissed'
  | 'cohort_section_viewed' // { section }
  | 'cohort_apply_click' // { placement }
  | 'cohort_whatsapp_click' // { placement }
  | 'cohort_week_expanded' // { week }
  | 'cohort_faq_opened' // { question }
  | 'cohort_testimonial_opened' // { kind }
  | 'cohort_testimonials_load_more'
  | 'cohort_instructor_link_click' // { network }
  | 'cohort_apply_form_started'
  | 'cohort_apply_submit_failed' // { reason: 'validation' | 'server' | 'network', fields? }
  | 'cohort_application_submitted' // { current_role, experience, primary_goal, country }
  // ── Courses, coaching, events, homepage ────────────────────────────────
  | 'course_card_click' // { course, external }
  | 'course_checkout_click' // { placement }
  | 'course_coupon_copied' // { code }
  | 'course_filter_click' // { category }
  | 'coaching_service_click' // { service }
  | 'event_click' // { event, status }
  | 'hero_card_click' // { title, href, slot }
  // ── Homepage ───────────────────────────────────────────────────────────
  | 'home_cta_click' // { cta: 'cohort' | 'courses' | 'questions' }
  | 'home_section_viewed' // { section }
  | 'home_carousel_moved' // { to_card } — mobile hero board, first time each card is reached
  | 'home_pill_selected' // { pill }
  | 'home_view_all_click'
  | 'home_hub_click' // { kind: 'company' | 'category', name }
  | 'home_coaching_click'
  | 'question_card_click'; // { question_id, surface, position }

export type AnalyticsProps = Record<string, string | number | boolean | null | undefined>;

/** The slice of the PostHog client this module needs. */
export interface AnalyticsClient {
  capture: (event: string, props?: Record<string, unknown>) => void;
}

/** Set on a browser to keep it out of the data (admins, the owner's own devices). */
export const ANALYTICS_OPT_OUT_KEY = 'tm-analytics-off';
const SIGN_IN_INTENT_KEY = 'tm-signin-intent';
const SIGN_IN_INTENT_MAX_AGE_MS = 15 * 60 * 1000;
const MAX_QUEUE = 100;
const MAX_PROP_LENGTH = 200;

let client: AnalyticsClient | null = null;
let disabled = false;
let queue: Array<[AnalyticsEvent, AnalyticsProps | undefined]> = [];

function clean(props?: AnalyticsProps): Record<string, string | number | boolean> | undefined {
  if (!props) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === '') continue;
    out[k] = typeof v === 'string' ? v.slice(0, MAX_PROP_LENGTH) : v;
  }
  return out;
}

/** Record a product event. Safe to call anywhere on the client, any time. */
export function track(event: AnalyticsEvent, props?: AnalyticsProps): void {
  if (typeof window === 'undefined' || disabled) return;
  if (client) {
    client.capture(event, clean(props));
    return;
  }
  if (queue.length < MAX_QUEUE) queue.push([event, props]);
}

/** Called once the SDK has loaded: delivers everything queued so far. */
export function setAnalyticsClient(next: AnalyticsClient): void {
  client = next;
  const pending = queue;
  queue = [];
  for (const [event, props] of pending) next.capture(event, clean(props));
}

/** Stop recording on this page (no key configured, or an opted-out browser). */
export function disableAnalytics(): void {
  disabled = true;
  client = null;
  queue = [];
}

export function isAnalyticsOptedOut(): boolean {
  try {
    return window.localStorage.getItem(ANALYTICS_OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setAnalyticsOptOut(optOut: boolean): void {
  try {
    if (optOut) window.localStorage.setItem(ANALYTICS_OPT_OUT_KEY, '1');
    else window.localStorage.removeItem(ANALYTICS_OPT_OUT_KEY);
  } catch {
    // Storage blocked: the choice lasts for this page view only.
  }
}

// ─── Declarative tracking (usable from Server Components) ───────────────────

/** Spread onto a link or button: a click on it records `event`. */
export function trackAttrs(event: AnalyticsEvent, props?: AnalyticsProps) {
  const cleaned = clean(props);
  return {
    'data-track': event,
    ...(cleaned && Object.keys(cleaned).length ? { 'data-track-props': JSON.stringify(cleaned) } : {}),
  };
}

/** Spread onto a section: records `event` the first time it scrolls into view. */
export function viewAttrs(event: AnalyticsEvent, props?: AnalyticsProps) {
  const cleaned = clean(props);
  return {
    'data-track-view': event,
    ...(cleaned && Object.keys(cleaned).length ? { 'data-track-props': JSON.stringify(cleaned) } : {}),
  };
}

/** Reads the props JSON written by trackAttrs / viewAttrs. */
export function parseTrackProps(raw: string | null): AnalyticsProps | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as AnalyticsProps) : undefined;
  } catch {
    return undefined;
  }
}

// ─── Sign-in funnel ─────────────────────────────────────────────────────────
// Google sign-in leaves the site and comes back through /auth/callback, so
// "started" and "completed" happen on different page loads. The source is
// parked in sessionStorage (same tab, survives the round trip) and read back
// once the session shows up.

export type SignInSource = 'gate' | 'navbar' | 'navbar_mobile' | 'auth_page';

export function markSignInStarted(source: SignInSource): void {
  track('sign_in_started', { source });
  try {
    window.sessionStorage.setItem(SIGN_IN_INTENT_KEY, JSON.stringify({ source, at: Date.now() }));
  } catch {
    // No sessionStorage: sign_in_completed is simply not recorded.
  }
}

/** Returns the source of a sign-in started in this tab, once. */
export function consumeSignInIntent(now: number = Date.now()): string | null {
  try {
    const raw = window.sessionStorage.getItem(SIGN_IN_INTENT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(SIGN_IN_INTENT_KEY);
    const parsed = JSON.parse(raw) as { source?: unknown; at?: unknown };
    if (typeof parsed.source !== 'string' || typeof parsed.at !== 'number') return null;
    return now - parsed.at <= SIGN_IN_INTENT_MAX_AGE_MS ? parsed.source : null;
  } catch {
    return null;
  }
}

/** Test helper: back to a clean module state. */
export function resetAnalyticsForTests(): void {
  client = null;
  disabled = false;
  queue = [];
}
