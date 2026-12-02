'use client';

/**
 * components/analytics/AnalyticsEvents.tsx — product analytics (PostHog).
 *
 * Renders nothing. Mounted once in app/layout.tsx, inside AuthProvider.
 *
 * - Loads posthog-js with a dynamic import once the browser is idle, so the
 *   SDK is never in the initial bundle and never competes with LCP. Events
 *   fired before it loads wait in lib/analytics.ts's queue.
 * - Records only on the live site (technomanagers.in), so local dev and
 *   Vercel preview deployments never pollute the data. Elsewhere events are
 *   logged to the console in development. Setting NEXT_PUBLIC_POSTHOG_KEY
 *   forces recording on any host (for testing against a scratch project).
 * - Requests go to /ingest/* on our own domain (rewritten to PostHog in
 *   next.config.mjs), which ad blockers leave alone.
 * - One delegated click listener serves every `data-track` element and one
 *   IntersectionObserver serves every `data-track-view` section — see
 *   trackAttrs / viewAttrs in lib/analytics.ts.
 * - Signed-in visitors are identified by their Supabase user id only. No
 *   name or email is sent, and session replay masks every input.
 * - Admins are opted out for good on any browser they sign in on, so the
 *   owner's own visits don't drown out a low-traffic site. Any browser can be
 *   opted out by opening the site once with ?analytics=off (and back in with
 *   ?analytics=on).
 *
 * usePathname() is safe here; useSearchParams() is not (it would bail the
 * whole layout out of static rendering — see the note in app/layout.tsx).
 */

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { PostHog } from 'posthog-js';
import { useAuth } from '@/contexts/AuthContext';
import {
  consumeSignInIntent,
  disableAnalytics,
  isAnalyticsOptedOut,
  parseTrackProps,
  setAnalyticsClient,
  setAnalyticsOptOut,
  track,
  type AnalyticsEvent,
} from '@/lib/analytics';

// The project key is public by design: PostHog's client sends it from every
// visitor's browser, and it can only write events, never read data. Keeping it
// in code means no deploy setting to forget.
const DEFAULT_POSTHOG_KEY = 'phc_puK9HPhxXae8VtY7ToXMPsQ9xSUsmDL8UsEFm4eYBacX';
const POSTHOG_KEY_OVERRIDE = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_REGION = process.env.NEXT_PUBLIC_POSTHOG_REGION === 'eu' ? 'eu' : 'us';

/** The live site only: technomanagers.in and its www host. */
export function isProductionHost(hostname: string): boolean {
  return hostname === 'technomanagers.in' || hostname.endsWith('.technomanagers.in');
}
const NEW_USER_WINDOW_MS = 10 * 60 * 1000;

function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1500);
  return () => window.clearTimeout(id);
}

export default function AnalyticsEvents() {
  const pathname = usePathname();
  const { user, isAdmin, isLoading } = useAuth();
  const [posthog, setPosthog] = useState<PostHog | null>(null);
  const identifiedId = useRef<string | null>(null);

  // ── Load the SDK (or decide not to) ──────────────────────────────────────
  useEffect(() => {
    const flag = new URLSearchParams(window.location.search).get('analytics');
    if (flag === 'off') setAnalyticsOptOut(true);
    if (flag === 'on') setAnalyticsOptOut(false);

    if (isAnalyticsOptedOut()) {
      disableAnalytics();
      return;
    }
    const key = POSTHOG_KEY_OVERRIDE || (isProductionHost(window.location.hostname) ? DEFAULT_POSTHOG_KEY : null);
    if (!key) {
      if (process.env.NODE_ENV === 'development') {
        setAnalyticsClient({ capture: (event, props) => console.debug('[analytics]', event, props ?? {}) });
      } else {
        disableAnalytics();
      }
      return;
    }

    let cancelled = false;
    const cancelIdle = whenIdle(() => {
      // An admin recognised while we were waiting has just opted this browser out.
      if (isAnalyticsOptedOut()) return;
      void import('posthog-js').then(({ default: ph }) => {
        if (cancelled) return;
        ph.init(key, {
          api_host: '/ingest',
          ui_host: `https://${POSTHOG_REGION}.posthog.com`,
          defaults: '2026-08-30', // page views follow client-side navigation
          person_profiles: 'always', // first-touch source for anonymous visitors too
          session_recording: { maskAllInputs: true },
        });
        setAnalyticsClient(ph);
        setPosthog(ph);
      });
    });
    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, []);

  // ── Clicks on data-track elements ────────────────────────────────────────
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest('[data-track]') : null;
      const event = el?.getAttribute('data-track');
      if (!el || !event) return;
      track(event as AnalyticsEvent, parseTrackProps(el.getAttribute('data-track-props')));
    };
    // Capture phase: still fires when a handler further down stops propagation.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // ── Sections scrolling into view (data-track-view), once per page view ───
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          const event = entry.target.getAttribute('data-track-view');
          if (event) track(event as AnalyticsEvent, parseTrackProps(entry.target.getAttribute('data-track-props')));
        }
      },
      // "Seen" = its top edge has come at least 30% of the way up the screen.
      // A visibility ratio would never trigger for sections taller than the viewport.
      { rootMargin: '0px 0px -30% 0px' },
    );
    const scan = () => document.querySelectorAll('[data-track-view]').forEach((el) => observer.observe(el));
    scan();
    const late = window.setTimeout(scan, 1500); // content that streams in after the route change
    return () => {
      window.clearTimeout(late);
      observer.disconnect();
    };
  }, [pathname]);

  // ── Who is this? ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (isLoading) return;

    if (isAdmin) {
      setAnalyticsOptOut(true);
      disableAnalytics();
      posthog?.opt_out_capturing();
      return;
    }

    if (user) {
      const source = consumeSignInIntent();
      if (source) {
        const createdAt = Date.parse(user.created_at);
        track('sign_in_completed', {
          source,
          is_new_user: Number.isFinite(createdAt) && Date.now() - createdAt < NEW_USER_WINDOW_MS,
        });
      }
      if (posthog && identifiedId.current !== user.id) {
        posthog.identify(user.id);
        identifiedId.current = user.id;
      }
    } else if (posthog && identifiedId.current) {
      // Signed out: stop attributing this browser's events to that person.
      posthog.reset();
      identifiedId.current = null;
    }
  }, [posthog, user, isAdmin, isLoading]);

  return null;
}
