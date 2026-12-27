import { describe, expect, it } from 'vitest';
import { COURSE_PAGE_IDS, checkoutUrlWithCoupon, courseHref, coursePageSlug } from '@/lib/course-links';
import { AB_COMPANY_COUNT, AB_COURSE, COURSE_PAGES, DEFAULT_OFFER_LABEL, courseOfferFromRow, coursePromoFor, getCoursePage, questionCoursePromo, offerEndDay, offerShareLine, proofLine } from '@/lib/course-pages';
import { timeLeft } from '@/hooks/useCountdown';
import { spanningCards } from '@/components/courses/CurriculumGrid';
import { ALL_COURSES, courseCategoryPills, coursesInCategory } from '@/lib/course-list';
import { courseCardFacts, offerBadgeText } from '@/lib/course-pages';

describe('course pages content', () => {
  it('has unique slugs and course ids, and related slugs that exist', () => {
    expect(new Set(COURSE_PAGES.map((p) => p.slug)).size).toBe(COURSE_PAGES.length);
    expect(new Set(COURSE_PAGES.map((p) => p.courseId)).size).toBe(COURSE_PAGES.length);
    for (const p of COURSE_PAGES) {
      for (const slug of p.relatedSlugs) expect(getCoursePage(slug), `${p.slug} → ${slug}`).toBeDefined();
      expect(p.relatedSlugs).not.toContain(p.slug);
    }
  });

  it('never repeats a reviewer or a quote on a page', () => {
    for (const p of COURSE_PAGES) {
      const names = p.reviews.map((r) => r.name.split(' ')[0].toLowerCase());
      const quotes = p.reviews.map((r) => r.quote.toLowerCase().replace(/[^a-z]/g, '').slice(0, 60));
      expect(new Set(names).size, p.slug).toBe(names.length);
      expect(new Set(quotes).size, p.slug).toBe(quotes.length);
    }
  });

  it('keeps every page to one keyword-led H1 and a search-length meta description', () => {
    for (const p of COURSE_PAGES) {
      expect(p.titleLead.length).toBeGreaterThan(0);
      expect(p.metaDescription.length).toBeLessThanOrEqual(160);
    }
  });

  it('keeps live search titles short enough for Google to show whole, with no expiring offer in the snippet', () => {
    for (const p of COURSE_PAGES) {
      expect(p.seoTitle.length, p.slug).toBeLessThanOrEqual(65);
      expect(p.metaDescription.length, p.slug).toBeLessThanOrEqual(155);
      expect(p.metaDescription, p.slug).not.toMatch(/\b(off|coupon|code)\b/i);
    }
  });
});

describe('curriculum', () => {
  it('describes every module without listing its lessons', () => {
    for (const p of COURSE_PAGES) {
      for (const m of p.modules) {
        expect(m.summary.length, `${p.slug} / ${m.title}`).toBeGreaterThan(20);
        // Only the card fields — no field that could carry the lesson list.
        expect(Object.keys(m).every((k) => ['title', 'summary', 'tags', 'caseStudies', 'lessons', 'lessonNoun', 'highlight', 'certificate'].includes(k))).toBe(true);
      }
    }
    // The interview questions themselves never appear in the page content.
    expect(JSON.stringify(getCoursePage('ai-product-management-course'))).not.toMatch(/GPT 5\.0|Rufus|Gemini/);
  });
});

describe('published pages', () => {
  it('only publishes the pages listed in the link map', () => {
    expect(COURSE_PAGES.map((p) => p.slug).sort()).toEqual(Object.keys(COURSE_PAGE_IDS).sort());
    expect(getCoursePage('ai-pm-cohort-recording')).toBeUndefined();
  });
});

describe('courseHref', () => {
  const pgm = getCoursePage('ai-program-management-course')!;

  it('links a course with a page to /courses/{slug}', () => {
    expect(courseHref({ id: pgm.courseId, external_url: 'https://topmate.io/x' })).toEqual({
      href: '/courses/ai-program-management-course',
      external: false,
    });
    expect(coursePageSlug({ id: pgm.courseId })).toBe(pgm.slug);
  });

  it('has a page for every slug in the link map', () => {
    for (const [slug, id] of Object.entries(COURSE_PAGE_IDS)) {
      expect(getCoursePage(slug)?.courseId).toBe(id);
    }
  });

  it('keeps every other course on its Topmate link', () => {
    expect(courseHref({ id: 'other', external_url: 'https://topmate.io/x' })).toEqual({
      href: 'https://topmate.io/x',
      external: true,
    });
  });
});

describe('proofLine', () => {
  const base = { rating: null, ratingCount: null, ratingLabel: 'ratings', enrolled: null, enrolledLabel: 'learners enrolled' };

  it('joins the rating and enrolment when present', () => {
    expect(proofLine({ ...base, rating: '4.9', ratingLabel: 'average rating', enrolled: '53' })).toBe(
      'Rated 4.9 · 53 learners enrolled',
    );
  });

  it('falls back to the enroll prompt when there is no proof yet', () => {
    expect(proofLine(base)).toBe('Enroll on Topmate');
  });
});

describe('offer countdown', () => {
  it('splits the time left into days, hours, minutes and seconds', () => {
    const end = Date.parse('2026-11-16T23:59:59+05:30');
    const now = end - ((9 * 24 + 8) * 3600 + 59 * 60 + 17) * 1000;
    expect(timeLeft(end, now)).toEqual([9, 8, 59, 17]);
  });

  it('never goes negative after the offer ends', () => {
    expect(timeLeft(1_000, 5_000)).toEqual([0, 0, 0, 0]);
  });

});

describe('courseOfferFromRow', () => {
  const now = Date.parse('2026-11-07T12:00:00+05:30');
  const row = { offer_label: '20% off for a limited time', offer_code: 'AIPM20', offer_ends_at: '2026-11-16T23:59:59+05:30' };

  it('returns the live offer from the course row', () => {
    expect(courseOfferFromRow(row, now)).toEqual({ label: '20% off for a limited time', code: 'AIPM20', endsAt: row.offer_ends_at });
  });

  it('falls back to a default headline', () => {
    expect(courseOfferFromRow({ ...row, offer_label: '  ' }, now)?.label).toBe(DEFAULT_OFFER_LABEL);
  });

  it('has no offer without a code or end time, or once it has ended', () => {
    expect(courseOfferFromRow({ ...row, offer_code: null }, now)).toBeNull();
    expect(courseOfferFromRow({ ...row, offer_ends_at: null }, now)).toBeNull();
    expect(courseOfferFromRow(row, Date.parse('2026-11-17T00:00:00+05:30'))).toBeNull();
    expect(courseOfferFromRow(undefined, now)).toBeNull();
  });
});

describe('proof pop-up', () => {
  it('only cycles through facts already stated on the page', () => {
    const page = getCoursePage('ai-product-management-course')!;
    const lines = page.proofPoints!.map((p) => `${p.strong} ${p.rest}`).join(' ');
    // Numbers in the pop-up must match the hero proof strip — no invented counters.
    expect(lines).toContain(page.proof.rating!);
    if (page.proof.enrolled) expect(lines).toContain(page.proof.enrolled);
    expect(lines).not.toMatch(/today|in the last|bought/i);
  });
});

describe('offer share text', () => {
  it('names the code and the last day in IST', () => {
    const offer = { label: '20% off for a limited time', code: 'AIPM20', endsAt: '2026-11-16T23:59:59+05:30' };
    expect(offerEndDay(offer)).toBe('16 Nov');
    expect(offerShareLine(offer)).toBe('20% off for a limited time with code AIPM20, till 16 Nov.');
  });
});

describe('coursePromoFor', () => {
  it('sends AI questions to the AI Product Management course', () => {
    expect(coursePromoFor(['Artificial Intelligence', 'Metrics'])).toMatchObject({
      href: '/courses/ai-product-management-course',
      title: 'AI Product Management Course',
    });
    expect(coursePromoFor(['AI PM Interview'])?.href).toBe('/courses/ai-product-management-course');
  });

  it('sends Program Management questions to the AI Program Management course, even when also tagged AI', () => {
    expect(coursePromoFor(['Program Management'])?.href).toBe('/courses/ai-program-management-course');
    expect(coursePromoFor(['Artificial Intelligence', 'Program Management'])?.href).toBe('/courses/ai-program-management-course');
  });

  it('shows no course for unrelated or untagged questions', () => {
    expect(coursePromoFor(['Guesstimates'])).toBeNull();
    expect(coursePromoFor(null)).toBeNull();
    expect(coursePromoFor([])).toBeNull();
  });
});

describe('questionCoursePromo', () => {
  const row = (id: string, title: string) => ({
    id,
    title,
    short_description: `${title} pitch`,
    external_url: `https://topmate.io/technomanagers/${title.length}`,
  });
  const MASTERY = row('0332d1ac-4dea-4e8d-950b-a2938f443882', 'PM Interview Mastery Course');
  const GOOGLE = row('68048f71-4b37-4ad1-8655-ed3729b738bf', 'Google PM Interview Prep');
  const CASES = row('f407883a-2867-4ccb-82ea-8c9de800fc67', 'Business Case Interviews (AI Edition)');
  const ACTIVE = [MASTERY, GOOGLE, CASES];
  const q = (over: Partial<{ category: string[] | null; company: string[] | null; role: string | null }> = {}) => ({
    category: null,
    company: null,
    role: 'Product Management',
    ...over,
  });

  it('keeps the on-site course for AI and Program Management questions', () => {
    expect(questionCoursePromo(q({ category: ['Artificial Intelligence'], company: ['Google'] }), ACTIVE)).toMatchObject({
      href: '/courses/ai-product-management-course',
    });
    expect(questionCoursePromo(q({ category: ['Program Management'] }), ACTIVE)?.external).toBeFalsy();
  });

  it('sends consulting questions to the business case course', () => {
    expect(questionCoursePromo(q({ role: 'Management Consulting', category: ['Profitability'] }), ACTIVE)).toEqual({
      href: CASES.external_url,
      title: CASES.title,
      pitch: CASES.short_description,
      external: true,
    });
  });

  it('sends Google questions to Google PM Interview Prep', () => {
    expect(questionCoursePromo(q({ company: ['Google', 'Meta'], category: ['Product Sense'] }), ACTIVE)?.title).toBe(GOOGLE.title);
  });

  it('gives every other question the PM Interview Mastery Course', () => {
    expect(questionCoursePromo(q({ category: ['Guesstimates'] }), ACTIVE)?.title).toBe(MASTERY.title);
    expect(questionCoursePromo(q({ role: null }), ACTIVE)?.title).toBe(MASTERY.title);
  });

  it('skips courses that are not active', () => {
    expect(questionCoursePromo(q({ company: ['Google'] }), [MASTERY])?.title).toBe(MASTERY.title);
    expect(questionCoursePromo(q({ category: ['Guesstimates'] }), [])).toBeNull();
  });
});

describe('A/B Testing Interview Course page', () => {
  const page = getCoursePage('ab-testing-interview-course')!;
  const text = JSON.stringify(page);

  it('adds its module lesson counts up to the course total everywhere it is stated', () => {
    const total = AB_COURSE.modules.reduce((n, m) => n + m.lessons, 0);
    expect(total).toBe(26);
    expect(page.modules.map((m) => m.lessons)).toEqual(AB_COURSE.modules.map((m) => m.lessons));
    for (const line of [page.metaDescription, page.headline, page.modulesSummary, page.ctaSub, page.facts[0].value, page.includes[0].text]) {
      expect(line).toContain(`${total} `);
    }
  });

  it('leads with case studies at top companies, and the "20+ companies" claim is true', () => {
    expect(AB_COMPANY_COUNT).toBeGreaterThanOrEqual(20);
    expect(page.modules.map((m) => m.caseStudies)).toEqual(AB_COURSE.modules.map((m) => [...m.companies]));
    expect(page.facts.map((f) => f.label)).toContain('Case studies');
    for (const line of [page.metaDescription, page.headline, page.includes[1].text]) expect(line).toMatch(/case studies/i);
    // Every company named in running copy is one a case study is really set at.
    const companies = new Set(AB_COURSE.modules.flatMap((m) => [...m.companies]));
    for (const name of ['Google', 'Amazon', 'Netflix', 'Uber', 'Airbnb', 'YouTube', 'WhatsApp', 'LinkedIn', 'Spotify', 'Swiggy', 'Duolingo', 'DoorDash']) {
      expect(companies.has(name), name).toBe(true);
    }
  });

  it('never states a running time, a count of mock interviews, or that a company asked a question', () => {
    expect(text).not.toMatch(/\bhours?\b|\bminutes\b/i);
    expect(text).not.toMatch(/\b(\d+|three|four) (full |mock |complete )+interviews/i);
    expect(text).not.toMatch(/asked (at|by|in)|questions from (Google|Amazon|Netflix|YouTube)/i);
    // One interview = one question: "20+", never a bigger count.
    expect(text).not.toMatch(/\b(2[5-9]|[3-9]\d)\+? (real )?(interview )?questions/i);
  });

  it('speaks to analytics and data science candidates as well as product managers', () => {
    for (const line of [page.metaDescription, page.headline, page.about[0], page.forWho.join(' ')]) {
      expect(line).toMatch(/analyst/i);
    }
    expect(page.faqs.some((f) => /analytics and data science/i.test(f.q))).toBe(true);
  });

  it('makes no claim the course cannot back: no rating, reviews or certificate yet', () => {
    expect(page.proof.rating).toBeNull();
    expect(page.proof.enrolled).toBeNull();
    expect(page.reviews).toEqual([]);
    expect(text).not.toMatch(/certificate/i);
  });

  it('checks out on the Topmate service the coupon was created for', () => {
    expect(checkoutUrlWithCoupon(page.checkoutUrl!, 'ABTEST25')).toBe(
      'https://topmate.io/technomanagers/2459579/pay?coupon_code=ABTEST25',
    );
  });

  it('is the course shown on Analytical questions, unless the question is also an AI one', () => {
    expect(coursePromoFor(['Analytical'])).toMatchObject({
      href: '/courses/ab-testing-interview-course',
      title: 'A/B Testing Interview Course',
    });
    expect(coursePromoFor(['Analytical', 'Artificial Intelligence'])?.href).toBe('/courses/ai-product-management-course');
  });
});

describe('curriculum grid layout', () => {
  const m = (highlight = false) => ({ title: 't', summary: 's', tags: [], highlight });

  it('spans the highlight when it starts a row and the card left alone after it', () => {
    // 4 modules, highlight third: [1][2] / [3 spans] / [4 spans] — no lone half-width card.
    expect(spanningCards([m(), m(), m(true), m()])).toEqual([false, false, true, true]);
  });

  it('leaves full rows alone', () => {
    expect(spanningCards([m(), m(true), m(), m()])).toEqual([false, false, false, false]);
    expect(spanningCards([m(), m(), m()])).toEqual([false, false, true]);
  });
});

describe('/courses listing', () => {
  const rows = [
    { id: 'a', category: 'Product Management' },
    { id: 'b', category: 'Product Management' },
    { id: 'c', category: 'Program Management' },
    { id: 'd', category: ' Product & Analytics ' },
    { id: 'e', category: null },
  ];

  it('builds one pill per category in course order, with counts, after All', () => {
    expect(courseCategoryPills(rows)).toEqual([
      { name: ALL_COURSES, count: 5 },
      { name: 'Product Management', count: 2 },
      { name: 'Program Management', count: 1 },
      { name: 'Product & Analytics', count: 1 },
    ]);
  });

  it('shows no pills when there is nothing to choose between', () => {
    expect(courseCategoryPills([{ category: 'Product Management' }, { category: 'Product Management' }])).toEqual([]);
    expect(courseCategoryPills([])).toEqual([]);
  });

  it('filters by pill, and falls back to every course for All or an unknown pill', () => {
    expect(coursesInCategory(rows, 'Product Management').map((r) => r.id)).toEqual(['a', 'b']);
    expect(coursesInCategory(rows, 'Product & Analytics').map((r) => r.id)).toEqual(['d']);
    expect(coursesInCategory(rows, ALL_COURSES)).toHaveLength(5);
    expect(coursesInCategory(rows, 'Gone')).toHaveLength(5);
  });

  it('gives every on-site course a fact line for its card, and words the offer badge with its last day', () => {
    const facts = courseCardFacts();
    for (const p of COURSE_PAGES) {
      expect(facts[p.courseId], p.slug).toBeTruthy();
      expect(p.promo.proof.startsWith(facts[p.courseId]), p.slug).toBe(true);
      expect(facts[p.courseId], p.slug).not.toMatch(/lifetime/i);
    }
    expect(facts[getCoursePage('ab-testing-interview-course')!.courseId]).toBe('26 lessons');
    expect(offerBadgeText({ label: '25% off launch offer', code: 'ABTEST25', endsAt: '2027-01-10T18:29:00+00:00' })).toBe(
      '25% off launch offer · till 10 Jan',
    );
  });
});
