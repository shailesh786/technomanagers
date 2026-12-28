# Measurement plan — what we track and why

The site records product events so the roadmap can be decided from behaviour
instead of guesses. This file is the map: the hypotheses we want answered, the
events that answer them, and what to do with each answer.

Code: `lib/analytics.ts` (event names, `track()`), `components/analytics/AnalyticsEvents.tsx`
(loads PostHog, click + scroll listeners). Add a row here when you add an event.

---

## 1. Tooling

| Tool | Job | Why |
|------|-----|-----|
| **PostHog** (new) | Events, funnels, paths, retention, session replay, heatmaps | One free tool covers "what are people doing" end to end. Free tier is 1M events and 5K recordings a month, far above current traffic. Works per visitor, so small numbers are still readable (GA4 hides low-volume rows behind thresholds and lags a day). Autocapture records every click even where no explicit event exists yet |
| **Vercel Analytics + Speed Insights** (already live) | Page views, Core Web Vitals | Left as is. Its custom events are a paid-plan feature and it has no funnels or replays, so events do not go there |
| **Google Search Console** (already live) | Which queries bring people in | PostHog sees the visit, not the search query |
| GA4 | Not added | Only worth adding if Google Ads starts, for conversion import |

### Setup

- PostHog project: **us.posthog.com/project/785277** (organization "Technomanagers", US hosting), signed in with the owner's Google account. Session replay and web heatmaps are on.
- The project key is in `components/analytics/AnalyticsEvents.tsx`. It is public by design (every visitor's browser sends it; it can only write events), so no Vercel setting is needed.
- Recording happens on `technomanagers.in` only. Localhost and Vercel preview deployments log events to the console instead. To test against PostHog from elsewhere, set `NEXT_PUBLIC_POSTHOG_KEY` (and `NEXT_PUBLIC_POSTHOG_REGION=eu` for an EU project).
- Open the site once on each of your own phones/laptops with `?analytics=off` (e.g. `technomanagers.in/?analytics=off`). That browser is then excluded for good. Admin accounts are excluded automatically on any browser they sign in on.
- The privacy policy names PostHog and session recording (§3–4 of `/privacy`).

### Tag your own links

PostHog reads `utm_*` parameters automatically, and the cohort apply form already
stores them with each lead. Without them, YouTube app, WhatsApp and LinkedIn app
traffic mostly shows up as "Direct". Use one scheme everywhere:

```
?utm_source=youtube&utm_medium=video&utm_campaign=<video-slug>
?utm_source=linkedin&utm_medium=post&utm_campaign=<topic>
?utm_source=substack&utm_medium=newsletter&utm_campaign=<issue>
?utm_source=topmate&utm_medium=profile
?utm_source=whatsapp&utm_medium=community
```

---

## 2. Hypotheses

Each one states a belief, how to read it, and the roadmap decision it drives.
Thresholds are starting points, not laws. Wait for roughly 4–6 weeks of data (or
~300 visitors on the page in question) before deciding; until then use session
replays for the "why".

### A. Where good visitors come from

| # | Hypothesis | How to read it | If true | If false |
|---|-----------|----------------|---------|----------|
| H1 | YouTube and brand search bring nearly all cohort applicants; non-brand Google brings almost none | `cohort_application_submitted` broken down by initial referring domain / `utm_source` | Put a tagged cohort link in every video; treat SEO as a questions-traffic play, not a cohort channel | SEO for cohort/course terms deserves more of the roadmap |
| H2 | Visitors who land on a question page from Google read one page and leave | Sessions whose entry path is `/questions/*`: share with a second page view; Paths report from that entry | Fix the next step on question pages (related, course card, cohort bar) before writing more questions | Content volume is the lever — write more questions and answers |
| H3 | Question readers and cohort buyers are different people | Share of `/cohort` visitors who viewed a question earlier (same person); share of applicants who did | Stop expecting the question bank to feed the cohort; market it separately | Invest in the question → cohort bridge |

### B. Question bank

| # | Hypothesis | How to read it | If true | If false |
|---|-----------|----------------|---------|----------|
| H4 | The 2-free-answers gate converts enough readers to justify the friction | Funnel `signin_gate_shown` (reason `answer_locked`; `free_limit` until 28 Dec 2026) → `sign_in_started` → `sign_in_completed`; plus exit rate right after the gate | Keep it (≥ ~10% complete sign-in) | Under ~5% and most leave: raise the limit or gate something else (saves, community answers) |
| H5 | Sample answers are the product: questions with one are far more engaging | `answer_revealed` ÷ `question_viewed` where `has_answer = true`; time on page and next-page rate split by `has_answer` | Writing the missing answers is the top content job | Answers matter less than the question itself; prioritise more questions |
| H6 | Signed-in users don't come back | Retention of `sign_in_completed` users on `question_viewed` (week 1, week 4) | Don't build profile / saved-list / progress features yet; treat sign-in as lead capture and add an email follow-up | There is a habit to build on: saved lists, streaks, weekly digest |
| H7 | Likes, saves and community answers are barely used | Counts of `question_liked`, `question_saved`, `comment_posted` per 100 `question_viewed` | Simplify the page; stop spending on moderation and comment features | Community is real — surface it more |
| H8 | Filters and search are rarely used; people arrive deep and move via links | `question_filter_applied` and `question_search` per `/questions` visit; which filter; top search terms | Freeze filter work; invest in hub pages and internal links | Search terms tell you which questions to write next |
| H9 | A few companies/categories drive most engaged reading | `question_viewed` by `company` and `category`, with reveal rate | Write more for the winners; make those hubs prominent | Keep coverage broad |

#### Readout, 3–27 Dec 2026 (25 days) — question pages

Bots removed. Small numbers: directional only.

| Measure | All | Laptop | Phone |
|---------|-----|--------|-------|
| Question views (78 people, 89 visits, about 5 a day) | 130 | 97 | 33 |
| Answer opened ("Show Answer") | 26 (20%) | 14 (14%) | 12 (36%) |

- Readers who opened the answer did it 4 seconds after the page loaded (median)
  and stayed 73 seconds more. Those who did not left the page after 8 seconds.
- By position in the visit: first question 15% opened, second 25%, third 43%.
  Signed in 8 of 29, anonymous 18 of 101.
- 64 of the 89 visits began elsewhere on the site (cohort, course, home). Only 6
  landed from Google. Views that were the landing page opened 1 of 25.
- The page showed none of the answer: a plain "Show Answer" row, and behind it
  grey unformatted text (116 answers, median 449 words).
- The gate redirected the third question to the list and showed the sign-in
  modal: 17 times in 9 visits. 4 of those visits signed in; all 6 redirected
  page loads were the last page of the visit.

What changed on 28 Dec 2026 (branch `feat/answer-preview`): the opening of every
answer is visible under the question, with one "Read the full answer" button
that opens the rest in place; answers are typeset (step headings, lists, bold
labels); like and save moved under the answer. The gate now counts full answers
read, not pages viewed: every question page opens, and the third full answer
asks for sign-in on the page with no redirect. The count is kept in the browser,
so it survives a reload (before, a reload reset it). Read these roughly three
weeks after it ships, against the table above:

| # | Hypothesis | How to read it | If true | If false |
|---|-----------|----------------|---------|----------|
| H40 | Showing the opening of the answer lifts full-answer opens | `answer_revealed` ÷ `question_viewed` (`has_answer`), by device. Was 20% (laptop 14%, phone 36%) | About 35% or more: keep the preview | Flat: the opening is not what decides it; try opening answers fully for everyone |
| H41 | Asking for sign-in on the page, with the opening still visible, loses fewer readers than the redirect did | `signin_gate_shown` (`answer_locked`) → `sign_in_completed`, and the share of gated views that end the visit. Was 4 of 9 gated visits signed in; all 6 redirected loads left | Keep the 2-answer limit | Most still leave: raise the limit, or gate saves and comments only |
| H42 | Readers who do not open the full answer now read the opening | Median time on question views with no `answer_revealed`. Was 8 seconds | 15 seconds or more: sharpen the first paragraph of the weakest answers | Still about 8 seconds: the visitor did not want this question; work on what sends them (links from cohort and course pages) |

An A/B test is not possible at about 5 views a day; these are before/after
reads. `question_viewed` now fires on every question page (the redirected third
question used not to count), and an answer of 130 words or fewer is shown whole
and never fires `answer_revealed`.

### C. Cross-sell from free content

| # | Hypothesis | How to read it | If true | If false |
|---|-----------|----------------|---------|----------|
| H10 | The course card on question pages gets clicked | `course_promo_click` ÷ `question_viewed` | Over ~1%: keep, test position above the answer | Under ~0.3%: change the pitch or placement |
| H11 | The site-wide cohort bar is the main way question readers reach `/cohort` | `cohort_bar_click` vs `cohort_bar_dismissed`; share of `/cohort` views that follow a bar click | Keep it running between cohorts (waitlist) | Remove it; it costs attention for nothing |
| H12 | Homepage visitors pick paid offers over free questions | `hero_card_click` by `slot` / `title`; first click from `/` | Lead the homepage with the cohort and courses | Lead with questions; sell later |

### D. Cohort page → application

| # | Hypothesis | How to read it | If true | If false |
|---|-----------|----------------|---------|----------|
| H13 | Most visitors never get past the top of the cohort page | `cohort_section_viewed` by `section` as a share of `/cohort` page views | The hero has to carry the pitch: move proof (reviews, instructor) up | The page is read; the problem is the offer or the ask |
| H14 | People prefer WhatsApp to the application form as first contact | `cohort_whatsapp_click` vs `cohort_apply_click`, by `placement` | Make WhatsApp the primary button and capture the lead there | Keep the form primary |
| H15 | The application form itself loses people | Funnel: `cohort_apply_click` → `/cohort/apply` view → `cohort_apply_form_started` → `cohort_application_submitted`; `cohort_apply_submit_failed` by `fields` | Shorten or reorder the form; fix the field that fails most | The drop is before the form — work on the page |
| H16 | Reviews are what convince applicants | Share of applicants vs non-applicants with `cohort_testimonial_opened` or the `reviews` section viewed | Move reviews higher; collect more video reviews | Lead with curriculum and instructor instead |
| H17 | Fee is the question everyone has | `cohort_faq_opened` by `question` | Answer it earlier in the page or on WhatsApp first reply (price can stay private) | Other objections matter more — the top FAQ tells you which |
| H18 | The curriculum is studied in detail before applying | `cohort_week_expanded` by `week`; applicants vs others | Keep it early and detailed | Collapse it; lead with outcomes of the build |
| H19 | Mobile visitors convert far worse than desktop | Any funnel above split by device type | Fix the mobile page and form first | Device is not the constraint |
| H20 | Applicants are mostly working PMs, not career switchers | `cohort_application_submitted` by `current_role`, `experience`, `primary_goal` | Position copy and content for that group | Reposition for whoever is actually applying |

### E. Courses, coaching, events

| # | Hypothesis | How to read it | If true | If false |
|---|-----------|----------------|---------|----------|
| H21 | Course pages send people to checkout but the sale is lost on Topmate | `course_checkout_click` ÷ course page views, then compare to Topmate sales for the same week | The leak is off-site: test price, Topmate page copy, or own checkout | The leak is on our page: work on the pitch |
| H22 | The coupon and countdown lift checkout clicks | `course_coupon_copied` → `course_checkout_click`; checkout click rate during offer vs after | Keep running timed offers | Drop the urgency widgets |
| H23 | Courses with their own page beat cards that go straight to Topmate | `course_card_click` by `external` and what follows | Build pages for the remaining courses | Don't bother |
| H34 | People use the category pills on /courses to find their course | `course_filter_click` ÷ /courses views, and the `course_card_click` that follows | Keep; tidy the categories in the admin | Remove the pills, the list is short enough |
| H24 | Coaching and events pages get almost no action | `coaching_service_click` and `event_click` ÷ page views | Take them out of the main nav; fold into one page | Keep and promote the service that gets clicks |

### F. Homepage

The homepage's job is routing: send each visitor to the one offer that fits
(cohort, courses, questions, coaching) within a few seconds. Baseline from the
first 2.5 days (Dec 2–5 2026, 26 homepage visitors): desktop visitors scrolled a
median ~25% of the page and stayed ~8 s; the top clicks were "Join Next Cohort"
(4 people) and the hero cards (5 people); the sections below the board got
almost nothing.

| # | Hypothesis | How to read it | If true | If false |
|---|-----------|----------------|---------|----------|
| H25 | Most homepage visitors already know us (direct, YouTube, brand search) and use it as a menu, not a pitch | Homepage entrants by `$initial_referring_domain` and returning vs new; time to first click | Make it a fast router: offers first, no explainer sections | First-timers need the pitch: keep "How it works", add proof |
| H26 | The hero CTAs do most of the routing, and "Join Next Cohort" wins | First click on `/` split across `home_cta_click` (by `cta`), `hero_card_click`, `question_card_click` (surface `home`), nav links | Keep cohort as the primary button; hero cards are secondary | If cards or questions win, promote them above the CTAs |
| H27 | Almost nobody gets below the "Start here" board | `home_section_viewed` by `section` ÷ homepage visitors; `$pageleave` scroll depth | Move anything that matters above the fold; cut or shorten what sits below | Lower sections earn their place; measure each one's click rate |
| H28 | Hero board slot decides clicks more than content | `hero_card_click` by `slot` vs `title`, before and after swapping card order in admin | Put the offer you most want to sell in slot 1 | Content matters: keep the strongest card wherever it is |
| H29 | Mobile visitors rarely swipe past the first hero card | `home_carousel_moved` (`to_card` 2, 3) ÷ mobile homepage visitors | Cards 2–3 are invisible on mobile: stack them or pick one | The carousel works; keep it |
| | **Answered 27 Dec 2026 — true.** 19 of 55 mobile visits that saw the board reached card 2 (35%), 16 reached card 3 (29%). The carousel was replaced by a stacked list; `home_carousel_moved` no longer fires | | | |
| H30 | Featured questions turn visitors into readers | `question_card_click` (surface `home`), `home_pill_selected`, `home_view_all_click` ÷ `featured_questions` views | Keep it, maybe move it up | Replace with something that sells (cohort proof, course card) |
| H31 | "How It Works" and the bottom coaching banner are dead weight | `how_it_works` / `coaching_cta` section views and `home_coaching_click` | Remove them: shorter page, same results | Keep; coaching banner pays for itself |
| H32 | Visitors who reach the cohort from the homepage apply as often as those who land on `/cohort` directly | Application rate for people with `home_cta_click` (`cohort`) or a cohort hero card vs. `/cohort` entrants | The homepage pitch works; send ads/links to `/` freely | Send all cohort traffic straight to `/cohort` |
| H33 | Signed-in visitors ("<Name>, start here.") use the homepage differently from anonymous ones | Any of the above split by `$identify`d persons | Personalise more (resume where you left off) | Personalisation is cosmetic; don't extend it |

#### Readout, 6–27 Dec 2026 (22 days) — the "Start here" board

Bots removed (97 of 273 homepage sessions fired no interaction event at all,
mostly single hits from FR / VN / JP / HK). Small numbers: directional only.

| Measure | All | Desktop | Mobile |
|---------|-----|---------|--------|
| Real homepage visits (139 people, about 8 a day) | 176 | 104 | 72 |
| Saw the board | 152 | 97 | 55 |
| Clicked a hero card | 34 (22%) | 26 (27%) | 8 (15%) |
| Clicked one of the three hero buttons | 37 | 19 | 18 |
| Clicked either | 66 (38%) | | |
| Clicked nothing | 44 (25%) | | |

- By card (visits): cohort 19, AI PM course 16, question bank 9. Weekly card
  click rate stayed between 18% and 27%.
- After the click: cohort card → 19 on `/cohort` → 3 applications. "Join Next
  Cohort" button → 20 → 4 applications. "Start Course" button → 11 → 9 reached
  a course page → 5 went to checkout with the coupon.
- The course card linked straight to the Topmate product page, so nothing after
  the click was measurable, and its offer line named a coupon that did not
  exist. Both were corrected in Admin on 27 Dec 2026: it now opens
  `/courses/ai-product-management-course`.
- No card had an image, so the top 241px of each was an empty gradient and the
  titles started 877px down. 80 of 104 desktop visits had a window shorter than
  850px: their first screen showed three blue blocks and no offer text.
- Who lands here: 61 direct and 57 Google entries out of 128; Search Console
  shows the Google clicks are almost all the brand name. 64% were on their first
  visit on that device.
- The homepage reaches 22% of site visitors (139 of 629). `/cohort` had 377
  people and the AI PM course page 239, so keep homepage work small.

What changed on 27 Dec 2026 (branch `feat/home-board-compact`): cards without
an image are compact, so titles sit about 200px higher; the mobile carousel
became a stacked list. Read these roughly three weeks after it ships, against
the table above:

| # | Hypothesis | How to read it | If true | If false |
|---|-----------|----------------|---------|----------|
| H35 | Putting the card title and offer on the first screen lifts desktop card clicks | `hero_card_click` visits ÷ `hero_board` views on desktop, `layout = compact`. Was 27% | Above ~33%: keep compact; add images only if they don't push text back down | Flat: the block was not the limit — test proof under the hero (H36) |
| H36 | Showing all three cards without a swipe lifts mobile card clicks | Same ratio on mobile. Was 15%, and the question bank card got 1 click | Above ~22% with cards 2–3 getting clicks: keep the list | Flat: phones route through the three buttons; consider dropping the board below them |
| H37 | First-time visitors leave because nothing on the first screen says why to trust us | Share of homepage visits with no click. Was 25% | A proof line under the hero is the next test | Leave the hero alone |
| H38 | Sending the course card to our own course page beats sending it to Topmate | `course_checkout_click` after a slot-2 `hero_card_click`. Was unmeasurable; the "Start Course" button route managed 5 of 11 | Around 40% or more reach checkout: keep it on-site | Much lower: the extra page costs more than the coupon gains — link the `/pay?coupon_code=` URL directly |
| H39 | The three hero buttons and the three cards duplicate each other | Share of visits clicking either. Was 38% | If cards rise and buttons fall by the same amount, cut to one button | Both grow: they serve different visitors, keep both |

An A/B test is not possible at about 8 visits a day; these are before/after
reads.

**Not measurable on-site:** payments on Topmate, WhatsApp conversations, and
which applicants enrol. Keep comparing weekly against Topmate's dashboard and the
Leads tab in admin.

---

## 3. First dashboards to build in PostHog

1. **Cohort funnel** — `/cohort` page view → `cohort_apply_click` → `cohort_apply_form_started` → `cohort_application_submitted`, broken down by referring domain and by device.
2. **Sign-in funnel** — `signin_gate_shown` → `sign_in_started` → `sign_in_completed`, by `reason`.
3. **Question engagement** — `question_viewed`, reveal rate, course-card click rate, by category.
4. **Traffic quality** — sessions by source with pages per session and the share reaching `/cohort` or a course page.
5. **Course funnel** — course page view → `course_checkout_click`, by `placement`.
6. **Homepage router** — share of `/` pageviews followed by each first click (`home_cta_click` by `cta`, `hero_card_click` by `slot`, `question_card_click` surface `home`, nav), plus `home_section_viewed` by `section`, split by device.

Then watch 20 session replays of `/cohort` visitors and 20 of Google-landed
question readers before changing anything.

---

## 4. Event dictionary

Every event also carries what PostHog adds automatically: page URL, referrer,
UTM parameters, device, country.

### Sign-in

| Event | When | Properties |
|-------|------|------------|
| `signin_gate_shown` | An anonymous visitor hit something that needs an account | `reason`: `answer_locked` (the 3rd full answer), `like`, `save`, `comment`, `comment_like`, `comment_reply`; `free_limit` (3rd question page, redirected) was retired 28 Dec 2026 · `surface`: `modal` / `toast` · `viewed_count`: free full answers read so far (before 28 Dec 2026: question pages viewed) |
| `signin_gate_dismissed` | Gate closed without signing in | — |
| `sign_in_started` | Google sign-in button pressed | `source`: `gate`, `navbar`, `navbar_mobile`, `auth_page` |
| `sign_in_completed` | Back on the site, signed in | `source`, `is_new_user` |

### Questions

| Event | When | Properties |
|-------|------|------------|
| `question_viewed` | A question page was shown (every one since 28 Dec 2026; before, not the redirected third question) | `question_id`, `has_answer`, `category`, `company`, `difficulty`, `signed_in` |
| `answer_revealed` | The full answer opened: "Read the full answer" pressed, or opened automatically on return from a sign-in the reader started there (before 28 Dec 2026: "Show Answer") | `question_id`, `signed_in` |
| `question_liked` / `question_saved` | Like or save succeeded for a signed-in user | `question_id`, `surface`: `detail`, `list`, `card` |
| `comment_posted` | A community answer or reply was posted | `question_id`, `is_reply` |
| `question_filter_applied` | A filter or sort was set on `/questions` | `filter`: `role`, `company`, `category`, `difficulty`, `sort` · `value` |
| `question_search` | Visitor paused typing in the search box | `query` |
| `questions_load_more` | "Load more" pressed | `page` |
| `course_promo_click` | Course card on a question or hub page | `course`, `external` |

### Cohort

| Event | When | Properties |
|-------|------|------------|
| `cohort_bar_click` / `cohort_bar_dismissed` | Site-wide announcement bar | — |
| `cohort_section_viewed` | A section of `/cohort` scrolled into view (once per visit to the page) | `section`: `curriculum`, `reviews`, `who`, `comparison`, `capstone`, `outcomes`, `faqs`, `final_cta` |
| `cohort_apply_click` | Any Apply Now button | `placement`: `hero`, `sidebar`, `final_cta`, `mobile_bar` |
| `cohort_whatsapp_click` | Any WhatsApp button | `placement` |
| `cohort_week_expanded` | A curriculum week opened | `week` |
| `cohort_faq_opened` | An FAQ opened | `question` |
| `cohort_testimonial_opened` | A video or screenshot review opened | `kind`: `video`, `image` |
| `cohort_testimonials_load_more` | "Load more" on the review wall | — |
| `cohort_instructor_link_click` | YouTube / LinkedIn on the instructor card | `network` |
| `cohort_apply_form_started` | First field focused on `/cohort/apply` | — |
| `cohort_apply_submit_failed` | Submit blocked | `reason`: `validation`, `server`, `network` · `fields` (names of invalid fields) · `status` |
| `cohort_application_submitted` | Application accepted by the server | `current_role`, `experience`, `primary_goal`, `country` |

### Courses, coaching, events, homepage

| Event | When | Properties |
|-------|------|------------|
| `course_card_click` | A course card on `/courses` or "Related courses" | `course`, `external` |
| `course_checkout_click` | An Enroll button that goes to Topmate | `placement`: `offer_bar`, `header_mobile`, `curriculum`, `sidebar`, `sticky_mobile`, `final_cta` |
| `course_coupon_copied` | Coupon "Copy" pressed | `code` |
| `course_filter_click` | A category pill on `/courses` | `category` (`all` for the reset pill) |
| `coaching_service_click` | A coaching card (goes to Topmate) | `service` |
| `event_click` | Register / Join on an event | `event`, `status` |
| `hero_card_click` | A homepage hero card | `title`, `href`, `slot` · `layout`: `compact` (no card has an image) or `media` (from 27 Dec 2026; earlier clicks have no `layout` and were all on the old image-block cards) |

### Homepage

| Event | When | Properties |
|-------|------|------------|
| `home_cta_click` | One of the three hero buttons | `cta`: `cohort`, `courses`, `questions` |
| `home_section_viewed` | A homepage section scrolled into view (once per visit) | `section`: `hero_board`, `featured_questions`, `how_it_works`, `browse_hubs`, `coaching_cta` |
| `home_carousel_moved` | **Retired 27 Dec 2026** with the mobile carousel. Until then: mobile hero board swiped to a card for the first time | `to_card` (2, 3) |
| `home_pill_selected` | A role pill in Featured Questions | `pill` |
| `home_view_all_click` | "View all" in Featured Questions | — |
| `home_hub_click` | A company/category chip in "Browse Interview Questions" | `kind`, `name` |
| `home_coaching_click` | "View Coaching" in the bottom banner | — |
| `question_card_click` | Any question card opened (all pages) | `question_id`, `surface`: `home`, `list`, `related`, `hub`, `course` · `position` · `pill` (home only) |

### Adding an event

```tsx
// Client code
import { track } from '@/lib/analytics';
track('answer_revealed', { question_id: id });

// Any link or button, including in Server Components
import { trackAttrs, viewAttrs } from '@/lib/analytics';
<a href={url} {...trackAttrs('course_checkout_click', { placement: 'sidebar' })}>Enroll</a>
<section {...viewAttrs('cohort_section_viewed', { section: 'faqs' })}>…</section>
```

Add the name to the `AnalyticsEvent` type first; TypeScript rejects unknown names.

---

## 5. Privacy rules

- No name, email, phone number or free-text answer ever goes into an event. The
  application event carries only the multiple-choice answers and the country.
- Signed-in visitors are identified by their Supabase user id, nothing else.
- Session replay masks every form input. The signed-in name, email and photo
  (navbar menu, profile header, application confirmation) carry `ph-no-capture` /
  `ph-mask` so they are blanked in recordings. Add the same class to any new
  element that shows a visitor's personal details.
- Admins and any browser opened once with `?analytics=off` are never recorded.
- The privacy policy names PostHog and session recording; keep it that way if the
  policy is rewritten.
