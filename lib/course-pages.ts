/**
 * lib/course-pages.ts — content for the on-site course detail pages
 * (/courses/[slug]). Only the courses listed here get a page; every other
 * course card keeps linking to Topmate.
 *
 * Server-side only: import it from Server Components and route files, never
 * from 'use client' code (that would ship all the copy to the browser) —
 * client code uses lib/course-links.ts.
 *
 * Copy comes from the design handoff (design_handoff_course_pages/
 * course-data.js) and lives in code for now — admin editing is a later PR.
 * Each page is tied to its `courses` row by id: the row supplies the
 * checkout link (external_url, the Topmate product page — no prices on-site),
 * the thumbnail and the active/inactive switch, so the admin can still retire
 * a course without a deploy.
 */

import type { LucideIcon } from 'lucide-react';
import { BookOpen, Calendar, Clock, FileSpreadsheet, MessageCircle, Shield, Users, Video } from 'lucide-react';
import { COURSE_PAGE_IDS } from '@/lib/course-links';
import { INSTRUCTOR_NAME, INSTRUCTOR_PORTRAIT_URL, INSTRUCTOR_YOUTUBE_URL } from '@/components/cohort/InstructorCard';
import type { Course, Question } from '@/types';

export interface CoursePageContent {
  slug: string;
  /** `courses.id` of the row this page sells (from lib/course-links.ts). */
  courseId: string;
  /**
   * Where Enroll Now goes, when it should not be the row's external_url —
   * e.g. straight to Topmate's payment step instead of the product page.
   */
  checkoutUrl?: string;
  /**
   * Lines the bottom-left pop-up cycles through. Facts only — each must be
   * true and checkable (enrolments, rating, where learners work).
   */
  proofPoints?: CourseProofPoint[];
  /**
   * Full <title>, used as an absolute title (no layout suffix). Kept under
   * ~60 characters so Google shows it whole; Google already prints the site
   * name above the link, so no brand suffix. Titles carry the year — update
   * it each January.
   */
  seoTitle: string;
  /** Search snippet: lead with proof, ≤155 characters, no expiring offers. */
  metaDescription: string;
  breadcrumb: string;
  category: string;
  badge: string;
  /** H1 = titleBefore + <gradient>titleLead</gradient> + titleRest. */
  titleBefore: string;
  titleLead: string;
  titleRest: string;
  headline: string;
  /**
   * Null values are hidden on the page. aggregateRating JSON-LD needs both
   * rating and ratingCount, and the count must then be shown on the page
   * (ratingLabel) — leave ratingCount null to show the rating alone.
   */
  proof: { rating: string | null; ratingCount: number | null; ratingLabel: string; enrolled: string | null; enrolledLabel: string };
  facts: { label: string; value: string }[];
  includes: { icon: LucideIcon; text: string }[];
  about: string[];
  outcomes: { title: string; desc: string }[];
  modulesSummary: string;
  moduleUnit: 'Module' | 'Week';
  modules: CourseModule[];
  forWho: string[];
  notFor: string[];
  /** `role` is the reviewer's job or, failing that, the review date. */
  reviews: { quote: string; name: string; role: string }[];
  instructor: CourseInstructor;
  /**
   * The course's card on question pages and hubs (CoursePromoCard): shown on
   * questions and category hubs tagged with any of `promoCategories`.
   */
  promo: { pitch: string; proof: string; promoCategories: string[] };
  /** Question-bank category the "Practice" cards and "View all" link come from. */
  questionCategory: string;
  faqs: { q: string; a: string }[];
  relatedSlugs: string[];
  ctaTitle: string;
  ctaSub: string;
}

/**
 * A curriculum module as the page shows it: what it covers and a lesson
 * count, never the lesson list — that would hand visitors the study plan.
 * Lesson titles deliberately live only on Topmate, behind checkout.
 */
/**
 * A time-boxed coupon for a course page, configured per course in the admin
 * Courses form (courses.offer_*). `endsAt` is a fixed deadline — the
 * countdown runs to it and the offer disappears once it passes. The code
 * must exist on Topmate.
 */
export interface CourseOffer {
  label: string;
  code: string;
  endsAt: string;
}

export const DEFAULT_OFFER_LABEL = 'Limited-time offer';

/** "16 Nov" — the offer's last day in IST, for share previews. */
export function offerEndDay(offer: CourseOffer): string {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(
    new Date(offer.endsAt),
  );
}

/** "Ends Thu, 31 Dec · 11:59 PM IST" — the exact deadline, shown next to the countdown. */
export function offerDeadlineText(offer: CourseOffer): string {
  const end = new Date(offer.endsAt);
  const day = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).format(end);
  const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })
    .format(end)
    .toUpperCase();
  return `Ends ${day} · ${time} IST`;
}

/** Under 24 hours left — the offer UI switches to "Last day" wording. */
export const OFFER_LAST_DAY_MS = 24 * 60 * 60 * 1000;

/** The share-preview sentence for a live offer: "20% off for a limited time with code AIPM20, till 16 Nov." */
export function offerShareLine(offer: CourseOffer): string {
  return `${offer.label} with code ${offer.code}, till ${offerEndDay(offer)}.`;
}

/** The course row's offer, or null when it has none or it has already ended. */
export function courseOfferFromRow(
  row: Pick<Course, 'offer_label' | 'offer_code' | 'offer_ends_at'> | null | undefined,
  nowMs: number,
): CourseOffer | null {
  const code = row?.offer_code?.trim();
  const endsAt = row?.offer_ends_at;
  if (!code || !endsAt) return null;
  const end = Date.parse(endsAt);
  if (Number.isNaN(end) || end <= nowMs) return null;
  return { label: row?.offer_label?.trim() || DEFAULT_OFFER_LABEL, code, endsAt };
}

export interface CourseProofPoint {
  /** The highlighted lead-in, e.g. "Rated 4.9". */
  strong: string;
  rest: string;
}

export interface CourseModule {
  title: string;
  /** One line on what the module covers or what you can do after it. */
  summary: string;
  /** Keyword chips — the search terms the module covers. */
  tags: string[];
  /** Companies whose real business problems the module works through hands-on. */
  caseStudies?: string[];
  /** Number of locked lessons; omitted for cohort weeks. */
  lessons?: number;
  /** What `lessons` counts, when not lessons (e.g. 'questions'). */
  lessonNoun?: string;
  /** Featured selling point: the brand-gradient card. */
  highlight?: boolean;
  /** The closing certificate step, shown with a shield instead of a lock. */
  certificate?: boolean;
}

export interface CourseInstructor {
  name: string;
  role: string;
  bio: string;
  /** Portrait; without one the page shows the instructor's initials. */
  photoUrl?: string;
  stats: { value: string; label: string }[];
  links: { label: string; href: string }[];
}

export const SHAILESH_SHARMA: CourseInstructor = {
  name: INSTRUCTOR_NAME,
  role: 'Founder, TechnoManagers · IIM Bangalore & IIT Kanpur alumni',
  bio: 'Shailesh coaches candidates for Product Management, Program Management and Consulting interviews, and runs the TechnoManagers YouTube channel and AI PM Builder Cohort.',
  photoUrl: INSTRUCTOR_PORTRAIT_URL,
  stats: [
    { value: '9.6k+', label: 'bookings' },
    { value: '131', label: 'ratings across all services' },
  ],
  links: [{ label: 'YouTube', href: INSTRUCTOR_YOUTUBE_URL }],
};

// PLACEHOLDERS: Priyanka still to send these. Keep them to facts she gives; never invent any.
//   TODO(priyanka) photoUrl — portrait URL (Supabase storage or Cloudinary); the page shows "PD" initials until then
//   TODO(priyanka) role     — current title and employer
//   TODO(priyanka) bio      — 3–4 lines
//   TODO(priyanka) stats    — credentials as { value, label } pairs, shown under the bio
export const PRIYANKA_DALMIA: CourseInstructor = {
  name: 'Priyanka Dalmia',
  role: 'Instructor, TechnoManagers',
  bio: 'Priyanka Dalmia teaches the AI Program Management course at TechnoManagers.',
  stats: [],
  links: [{ label: 'LinkedIn', href: 'https://www.linkedin.com/in/priyanka-dalmia/' }],
};

const PAY_FAQ = {
  q: 'How do I enroll?',
  a: 'Enroll Now opens the course on Topmate, where you see the current price and check out securely. Course access is shared right after payment.',
};

/**
 * AI Program Management course totals, as on Topmate. Every count on its page
 * (hero facts, enroll card, curriculum header, FAQ, final CTA, meta
 * description, course promo card) is built from here — change a number once.
 */
export const PGM_COURSE = {
  lessons: 40,
  videos: 38,
  pdfs: 2,
  hours: 9,
  /**
   * One interview guide per company, in the TPM Interview Prep Guides module.
   * Add a company here and the module's lesson count and all the copy follow.
   */
  tpmGuides: [
    { company: 'Meta', kind: 'TPM' },
    { company: 'Google', kind: 'TPM' },
    { company: 'Amazon', kind: 'TPM' },
    { company: 'Netflix', kind: 'Program Manager' },
  ],
} as const;

const PGM_COMPANIES = PGM_COURSE.tpmGuides.map((g) => g.company);
/** "Meta, Google, Amazon & Netflix" */
const PGM_COMPANIES_TEXT = `${PGM_COMPANIES.slice(0, -1).join(', ')} & ${PGM_COMPANIES[PGM_COMPANIES.length - 1]}`;
const PGM_GUIDES_COUNT = PGM_COURSE.tpmGuides.length;
/** "Meta, Google and Amazon TPM guides, plus a Netflix Program Manager guide" */
const PGM_GUIDES_SENTENCE = (() => {
  const tpm = PGM_COURSE.tpmGuides.filter((g) => g.kind === 'TPM').map((g) => g.company);
  const other = PGM_COURSE.tpmGuides.filter((g) => g.kind !== 'TPM');
  const tpmText = tpm.length > 1 ? `${tpm.slice(0, -1).join(', ')} and ${tpm[tpm.length - 1]}` : tpm.join('');
  const extra = other.map((g) => `a ${g.company} ${g.kind} guide`).join(' and ');
  return extra ? `${tpmText} TPM guides, plus ${extra}` : `${tpmText} TPM guides`;
})();
const PGM_TOTALS = `${PGM_COURSE.lessons} lessons · ~${PGM_COURSE.hours} hours`;

/**
 * A/B Testing Interview Course facts, as on Topmate (service 2459579). Every
 * count on its page is built from here — change a number once.
 *
 * Wording rules for this course (owner, Dec 2026):
 * - One interview = one question, so say "20+ interview questions", never a
 *   bigger count, and never count the mock interviews separately ("4 full
 *   interviews" read as "only 4 questions").
 * - Each lesson is a case study *set at* a company — never say a company
 *   asked the question.
 * - No running time anywhere on the page.
 */
export const AB_COURSE = {
  questions: '20+',
  /** One entry per module, in order: its lesson count and the companies its case studies are set at. */
  modules: [
    { lessons: 7, companies: ['Swiggy', 'WhatsApp', 'YouTube', 'Uber', 'Google', 'Spotify'] },
    { lessons: 7, companies: ['Nike', 'Lyft', 'Strava', 'Zoom', 'Starbucks', 'LinkedIn', 'IKEA'] },
    { lessons: 10, companies: ['Amazon', 'Duolingo', 'Airbnb', 'Etsy', 'Slack', 'Canva', 'YouTube', 'Google', 'Netflix'] },
    { lessons: 2, companies: ['DoorDash'] },
  ],
  /** Lessons that are not in the free YouTube playlist (members-only there). */
  notOnYouTube: 17,
} as const;

const AB_LESSONS = AB_COURSE.modules.reduce((n, m) => n + m.lessons, 0);
const AB_MODULES = AB_COURSE.modules.length;
/** Distinct companies across all case studies (21). */
export const AB_COMPANY_COUNT = new Set(AB_COURSE.modules.flatMap((m) => m.companies)).size;
/** "20+" — the company count rounded down to a ten, so one more lesson never makes it wrong. */
const AB_COMPANIES_LABEL = `${Math.floor(AB_COMPANY_COUNT / 10) * 10}+`;
/** The names used in running copy; the rest are "and more". */
const AB_TOP_COMPANIES = 'Google, Amazon, Netflix and Uber';

const ALL_COURSE_PAGES: readonly CoursePageContent[] = [
  {
    slug: 'ai-product-management-course',
    courseId: COURSE_PAGE_IDS['ai-product-management-course'],
    checkoutUrl: 'https://topmate.io/technomanagers/1861184/pay',
    proofPoints: [
      { strong: 'Rated 4.9', rest: 'by learners who took the course.' },
      { strong: 'Learners now work at', rest: 'Google, Microsoft, Uber and Coinbase.' },
    ],
    seoTitle: 'AI Product Management Course 2026: RAG, Evals & Interview Prep',
    metaDescription:
      'Rated 4.9 by learners now at Google, Microsoft and Uber. Build RAG apps, AI evals and agents, then crack AI PM interviews. Lifetime access.',
    breadcrumb: 'AI Product Management',
    category: 'AI Product Management',
    badge: 'Interview Prep',
    titleBefore: '',
    titleLead: 'AI Product Management',
    titleRest: ' Course',
    headline:
      'Learn machine learning, GenAI, RAG, AI evals, agents and vibe coding as a product manager, then crack AI PM interviews. Our learners now work at Google, Microsoft, Uber and Coinbase.',
    proof: { rating: '4.9', ratingCount: null, ratingLabel: 'average rating', enrolled: null, enrolledLabel: 'learners enrolled' },
    facts: [
      { label: 'Videos', value: '48+ lectures' },
      { label: 'Case studies', value: '25+' },
      { label: 'Interview questions', value: '20+' },
      { label: 'Access', value: 'Lifetime' },
    ],
    includes: [
      { icon: Video, text: '48+ video lectures' },
      { icon: BookOpen, text: '25+ AI strategy case studies' },
      { icon: MessageCircle, text: '20+ AI PM interview questions' },
      { icon: Shield, text: 'Certificate of Competency in AI Product Management' },
    ],
    about: [
      'Everyone calls themselves an AI Product Manager now. This AI product manager course bridges traditional Product Management and the world of AI, so you treat AI as a product component instead of a black box.',
      'You learn to build RAG systems, write AI evals, design agents, reason about AI pricing and reliability, and prototype with vibe coding. The final modules prepare you for AI PM interviews and AI product sense questions.',
    ],
    outcomes: [
      { title: 'Machine Learning for Product Managers', desc: 'The ML product lifecycle, data pipelines and the AI flywheel: where models fit in a product and what they need to work.' },
      { title: 'AI Algorithms Through Business Case Studies', desc: 'Regression, decision trees and clustering, built hands-on in Google Colab on Hotstar, Swiggy and Amazon business problems.' },
      { title: 'Generative AI and Prompt Engineering', desc: 'How GenAI models work, and the prompting techniques that make AI outputs reliable and repeatable.' },
      { title: 'AI Prototyping With Vibe Coding', desc: 'Build AI prototypes yourself, from basic to advanced vibe coding, with a reliability framework for shipping them.' },
      { title: 'RAG, AI Evals and AI Agents', desc: 'Build RAG applications, write evals for RAG and agentic systems, and design AI agents.' },
      { title: 'Crack AI Product Manager Interviews', desc: '20+ real AI PM interview questions on metrics, product sense, AI pricing, strategy and system design.' },
    ],
    modulesSummary: '8 modules · 48+ videos',
    moduleUnit: 'Module',
    modules: [
      { title: 'AI Product Management & Machine Learning', summary: 'AI product management from the ground up: where models fit in a product, the ML product lifecycle and the data pipelines AI products depend on.', tags: ['AI product management', 'ML product lifecycle', 'AI flywheel', 'Data pipelines'], lessons: 4 },
      { title: 'AI Algorithms & Applications', summary: 'Solve real business problems with AI, hands-on in Google Colab: pick the right algorithm for each problem and build it.', tags: ['Regression', 'Decision trees', 'Clustering', 'Google Colab'], caseStudies: ['Hotstar', 'Swiggy', 'Amazon'], lessons: 4 },
      { title: 'Gen AI & Product Management', summary: 'How generative AI models work, and the prompting techniques that make their outputs reliable.', tags: ['Generative AI', 'LLMs', 'Prompt engineering'], lessons: 5 },
      { title: 'AI Prototyping & Vibe Coding', summary: 'Build AI prototypes yourself with advanced prompting and advanced vibe coding, plus a reliability framework for shipping them.', tags: ['Advanced vibe coding', 'Advanced prompting', 'AI prototyping', 'Model temperature'], lessons: 6 },
      { title: 'Evals, RAG & Agents', summary: 'Build RAG applications, write evals for RAG and agentic systems, and design AI agents.', tags: ['RAG', 'AI evals', 'AI agents', 'Claude Skills'], lessons: 5 },
      { title: 'AI PM Interview Questions', summary: '20 real AI PM interview questions with answers, the way top companies ask them.', tags: ['Metrics', 'Product sense', 'AI pricing', 'System design'], lessons: 20, lessonNoun: 'questions', highlight: true },
      { title: 'AI & Strategic Case Studies', summary: 'AI pricing cases, AI strategy and the tech fundamentals every product manager needs.', tags: ['AI pricing', 'AI strategy', 'Tech for PMs'], lessons: 3 },
      { title: 'Certificate of Competency', summary: 'Finish the course and earn your Certificate of Competency in AI Product Management.', tags: [], certificate: true },
    ],
    forWho: [
      'Product Managers moving into AI products',
      'Engineers and analysts preparing for AI PM interviews',
      'PMs who want to prototype AI ideas without waiting on engineering',
    ],
    notFor: [
      'Anyone wanting live, mentored teaching. See the AI PM Builder Cohort.',
      'ML engineers looking for model-training depth',
      'People who only want a prompting course',
    ],
    // Topmate reviews of this course first, then AI PM Builder Cohort students
    // (from the /cohort testimonial wall), labelled as such.
    reviews: [
      { quote: 'Amazing content on Advanced AI Evals. It helped me unblock a few things I’ve been struggling with while working on evals at scale. So if you are figuring out RAG evals, this framing might save you a lot of trial & error.', name: 'Aishwarya Jaiswal', role: 'Product Manager, Microsoft AI Copilot' },
      { quote: 'It is the only course you need to become the top 1% AI PM, period. Shailesh led the course and the effort he puts into each session is beyond what I have seen from any mentors I have interacted with. Super thankful to Shailesh for hosting this.', name: 'Sonal', role: 'Product Manager' },
      { quote: 'AI ML algorithms are explained in a very easy manner and in great detail. The vibe coding is also explained in extreme detail. The full course is all about hands-on examples.', name: 'Ashish Gupta', role: 'Associate Director, Product Management' },
      { quote: 'A well rounded course, which talks about all of the necessary AI concepts. The beauty is that this course blends AI usage along with the traditional way of PM interview questions. Learning the implementation of evals in a real interview setting blew my mind.', name: 'Agastya', role: 'Dec 2025' },
      { quote: 'The AI PM interview questions are good and well thought. Also I particularly liked the supporting reading material, the case studies. Too good.', name: 'Sarah Lee', role: 'Product Manager, Fintech Startup' },
      { quote: 'This is the only course which you will need to become an AI builder. This completely changed how I look at quality in Generative AI.', name: 'Shikhar Srivastava', role: 'Product Manager, ShipTurtle' },
      { quote: 'A true value for money! PM interview landscape is changing and this course is fresh & relevant. Most of such courses are very expensive; a detailed course at such a price point is a steal!', name: 'Samiksha', role: 'Dec 2025' },
      { quote: 'The course content is really well laid out. It has helped in boosting my confidence by enabling understanding of AI concepts and also helped me witness some of the real life applications of AI.', name: 'Mahak', role: 'Jan 2026' },
      { quote: 'I got an offer at eGov Foundation. I’ll be working under the CTO of Aadhaar. The RAG session in the cohort was a game-changer. In my interviews, I was questioned about a product I hadn’t directly owned, but the hands-on RAG work gave me the confidence to speak about it as I built it.', name: 'Varsha Arun', role: 'Senior AI PM, eGov Foundation · AI PM Cohort' },
      { quote: 'I’ve landed an AI Tech Product Manager role at Hero Vired, a Hero Group company, and I’m holding two other offers. One particularly valuable topic was LLM evals; it was directly relevant to the role and actually came up during my interview discussions.', name: 'Anubhav Arun', role: 'AI PM, Hero Vired · AI PM Cohort' },
      { quote: 'I’ve built a much stronger understanding of how to create AI-native products end to end. I can identify where AI creates value, frame the opportunity and choose the right architecture.', name: 'Akhilesh Ramaraju', role: 'Senior Product Manager, Oracle · AI PM Cohort' },
      { quote: 'Very structured content that has helped me crack my Product Management interview.', name: 'Shivansh Agarwal', role: 'Product Manager, Coinbase' },
    ],
    instructor: SHAILESH_SHARMA,
    promo: { pitch: 'Build RAG apps, AI evals and agents, then crack AI PM interviews.', proof: 'Rated 4.9', promoCategories: ['Artificial Intelligence', 'AI PM Interview'] },
    questionCategory: 'Artificial Intelligence',
    faqs: [
      { q: 'What does an AI Product Manager do?', a: 'An AI Product Manager owns products where a model is a core component: what to build, how it should behave and when it is reliable enough to ship.' },
      { q: 'Who is this AI product management course for?', a: 'Product managers moving into AI products, engineers and analysts preparing for AI PM interviews, and PMs who want to prototype AI ideas without waiting on engineering.' },
      { q: 'Do I need a coding background?', a: 'No. Algorithms and GenAI are explained step by step, and vibe coding is taught from basics to advanced.' },
      { q: 'Is this AI product manager course online and self-paced?', a: 'Yes. It is an online, self-paced course: 48+ video lectures and 25+ case studies you can work through anytime, with lifetime access.' },
      { q: 'Does it cover AI PM interviews?', a: 'Yes. A full module covers 20+ AI PM interview questions across product sense, pricing, strategy, metrics and evals.' },
      { q: 'Do I get a certificate?', a: 'Yes, a Certificate of Competency in AI Product Management.' },
      { q: 'How long do I have access?', a: 'Lifetime access.' },
      PAY_FAQ,
    ],
    relatedSlugs: ['ai-program-management-course', 'ab-testing-interview-course'],
    ctaTitle: 'Build and Ship AI Products',
    ctaSub: '48+ videos, 25+ case studies and AI PM interview prep.',
  },
  {
    slug: 'ai-pm-cohort-recording',
    // Draft: not in COURSE_PAGE_IDS yet, so not published (see COURSE_PAGES below).
    courseId: 'f75e3433-124c-4ece-8fd3-9ec820414371',
    seoTitle: 'AI Product Management Cohort Recording (12 Weeks) | Technomanagers',
    metaDescription:
      'Full recordings of the 12-week AI Product Builder Cohort: RAG, AI agents, evals, AI product design, metrics, GTM and two mock interview rounds.',
    breadcrumb: 'AI PM Cohort Recording',
    category: 'AI Product Management',
    badge: 'June – September',
    titleBefore: '',
    titleLead: 'AI Product Management',
    titleRest: ' Cohort Recording',
    headline: 'All 12 weeks of the live AI Product Builder Cohort, recorded. Learn at your own pace.',
    proof: { rating: null, ratingCount: null, ratingLabel: 'ratings', enrolled: '53', enrolledLabel: 'learners enrolled' },
    facts: [
      { label: 'Format', value: 'Recorded live cohort' },
      { label: 'Length', value: '12 weeks' },
      { label: 'Batch', value: 'June – September' },
      { label: 'Access', value: 'Lifetime' },
    ],
    includes: [
      { icon: Video, text: 'Every live session from the June cohort' },
      { icon: Calendar, text: '12 weeks of curriculum' },
      { icon: Users, text: 'Two full mock interview rounds' },
      { icon: Clock, text: 'Lifetime access' },
    ],
    about: [
      'Each week pairs a concept with a build: from AI fundamentals and RAG to agents, evals, spec-driven development and AI-native UX.',
      'The last month moves to risks, metrics, go-to-market and model selection, with two mock interview rounds and a capstone Demo Day.',
    ],
    outcomes: [
      { title: 'Ship a Working RAG Prototype', desc: 'Go from problem statement to a working RAG prototype by week 3.' },
      { title: 'Design and Build AI Agents', desc: 'Concept and hands-on build in the same session.' },
      { title: 'Write Production Evals', desc: 'Spec, test and define “good enough to ship” launch thresholds.' },
      { title: 'Design AI-Native UX', desc: 'Trust signals, human-in-the-loop and AI-native patterns.' },
      { title: 'Prepare for AI PM Interviews', desc: 'Two full mock interview loops plus enterprise case studies.' },
    ],
    modulesSummary: '12 weeks',
    moduleUnit: 'Week',
    modules: [
      { title: 'AI Fundamentals & Algorithms', summary: 'AI and ML fundamentals, and locking your capstone problem statement.', tags: ['ML basics', 'Capstone'] },
      { title: 'Generative AI & ML Systems', summary: 'LLMs, transformers and how production ML pipelines work.', tags: ['LLMs', 'Transformers'] },
      { title: 'GenAI Tools, AI PM Role & RAG', summary: 'The AI PM role, GenAI tooling and your first working RAG prototype.', tags: ['RAG', 'GenAI tools'] },
      { title: 'AI Agents: Concept + Hands-on Build', summary: 'Design an AI agent and prototype it in the same session.', tags: ['AI agents'] },
      { title: 'Advanced Evals: Spec → Test → Launch Threshold', summary: 'Write production evals and define when an AI feature is good enough to ship.', tags: ['AI evals', 'Launch thresholds'] },
      { title: 'Spec-Driven Dev & Live Build', summary: 'Go from spec to prototype to test to ship in one weekend.', tags: ['Spec-driven development'] },
      { title: 'AI Product Design & UX Polish', summary: 'Trust signals, human-in-the-loop and AI-native UX patterns.', tags: ['AI UX', 'Human-in-the-loop'] },
      { title: 'AI Risks, Biases & Product Metrics', summary: 'Responsible AI and the full AI product metrics stack.', tags: ['Responsible AI', 'AI metrics'] },
      { title: 'GTM, Model Selection & Mock Interview Round 1', summary: 'Moats, model decisions, go-to-market and your first full mock interview loop.', tags: ['GTM', 'Model selection', 'Mock interview'] },
      { title: 'Enterprise Case Studies & Mock Interview Round 2', summary: 'Enterprise AI case studies and a second full mock interview loop.', tags: ['Case studies', 'Mock interview'] },
      { title: 'Capstone Refinement & Mock Demo', summary: 'Turn your capstone into a tight 8-minute story.', tags: ['Capstone'] },
      { title: 'Demo Day', summary: 'A live presentation of your capstone, your portfolio published and your certificate awarded.', tags: ['Demo Day', 'Certificate'], highlight: true },
    ],
    forWho: [
      'PMs who missed the live cohort and want the full curriculum',
      'Product folks who prefer to learn at their own pace',
      'Candidates preparing for AI PM roles who want build experience',
    ],
    notFor: [
      'Anyone wanting live mentorship and Demo Day. Join the next live cohort.',
      'Complete beginners to Product Management',
      'People looking for a short overview course',
    ],
    reviews: [],
    instructor: SHAILESH_SHARMA,
    promo: { pitch: 'All 12 weeks of the live AI Product Builder Cohort, recorded.', proof: '53 learners enrolled', promoCategories: [] },
    questionCategory: 'Artificial Intelligence',
    faqs: [
      { q: 'What is the AI Product Builder Cohort?', a: 'A 12-week, mentor-led live cohort to become a job-ready AI Product Manager: RAG, AI agents, evals, interview prep and Demo Day.' },
      { q: 'How is the recording different from the live cohort?', a: 'You get every session from the June to September batch. Live mentorship, feedback and Demo Day are only in the live cohort.' },
      { q: 'How long do I have access?', a: 'Lifetime access.' },
      PAY_FAQ,
    ],
    relatedSlugs: ['ai-product-management-course', 'ai-program-management-course'],
    ctaTitle: 'Get the Full Cohort, Recorded',
    ctaSub: '12 weeks of live sessions, two mock interview rounds and Demo Day.',
  },
  {
    slug: 'ai-program-management-course',
    courseId: COURSE_PAGE_IDS['ai-program-management-course'],
    checkoutUrl: 'https://topmate.io/technomanagers/2033621/pay',
    seoTitle: 'AI Program Management Course 2027: TPM Interview Prep',
    metaDescription: `${PGM_COURSE.lessons} lessons (~${PGM_COURSE.hours} hours) of ML, GenAI, RAG and AI program delivery, plus ${PGM_COMPANIES_TEXT} TPM/PgM interview guides. Lifetime access.`,
    breadcrumb: 'AI Program Management',
    category: 'Program Management',
    badge: 'AI Edition',
    titleBefore: '',
    titleLead: 'AI Program Management',
    titleRest: ' Course',
    headline:
      `Learn machine learning, GenAI, LLMs and RAG as a program manager, drive AI change management, and crack AI program manager interviews at top tech companies. Includes ${PGM_COMPANIES_TEXT} TPM/PgM interview guides.`,
    proof: { rating: null, ratingCount: null, ratingLabel: 'ratings', enrolled: null, enrolledLabel: 'learners enrolled' },
    facts: [
      { label: 'Lessons', value: `${PGM_COURSE.lessons} (${PGM_COURSE.videos} videos, ${PGM_COURSE.pdfs} PDFs)` },
      { label: 'Length', value: `About ${PGM_COURSE.hours} hours` },
      { label: 'Company TPM guides', value: `${PGM_GUIDES_COUNT} companies` },
      { label: 'Access', value: 'Lifetime' },
    ],
    includes: [
      { icon: Video, text: `${PGM_COURSE.lessons} lessons: ${PGM_COURSE.videos} videos and ${PGM_COURSE.pdfs} PDFs` },
      { icon: BookOpen, text: `About ${PGM_COURSE.hours} hours, self-paced` },
      { icon: MessageCircle, text: `${PGM_GUIDES_COUNT} company TPM/PgM interview guides (${PGM_COMPANIES.join(', ')})` },
      { icon: Clock, text: 'Lifetime access' },
      { icon: Shield, text: 'Certificate of Competency in AI Program Management' },
    ],
    about: [
      'Everyone is adding “AI” to their Program Management title. Managing an AI program is not the same as setting up Jira boards for machine learning engineers.',
      'This AI program manager course bridges traditional Program Management and the ambiguous world of AI: the ML and LLM foundations, prototyping with vibe coding, change management for GenAI adoption, and the five interview types you will face at top tech companies.',
    ],
    outcomes: [
      { title: `Crack TPM Interviews at ${PGM_COMPANIES_TEXT}`, desc: `${PGM_GUIDES_SENTENCE}: how each loop is structured, what interviewers score and the real questions they ask.` },
      { title: 'Machine Learning and GenAI for Program Managers', desc: 'The ML lifecycle, LLMs and RAG, explained so you can lead AI programs and hold your own with engineers.' },
      { title: 'Run AI Programs End to End', desc: 'Plan and deliver probabilistic AI work, from model uncertainty to launch, without faking the technical depth.' },
      { title: 'Prototype With Advanced Prompting and Vibe Coding', desc: 'Validate AI ideas and automate workflows yourself instead of waiting for engineering bandwidth.' },
      { title: 'Drive AI Change Management', desc: 'Drive GenAI adoption and navigate organisational friction when rolling out AI tools.' },
      { title: 'Solve AI Program Cases From First Principles', desc: 'Break down never-before-seen AI program challenges and scope them like the top 1%.' },
      { title: 'Crack AI Program Manager Interviews', desc: 'Behavioural, execution, ambiguity, stakeholder and metrics rounds, the five interview types you will face.' },
    ],
    modulesSummary: `8 modules · ${PGM_TOTALS}`,
    moduleUnit: 'Module',
    modules: [
      { title: 'AI Program Manager Interview Prep', summary: 'The full AI program manager interview loop: program responsibilities, change management, behavioural and leadership, execution and delivery, ambiguity, stakeholders and metrics.', tags: ['Behavioural & leadership', 'Execution & delivery', 'Ambiguity', 'Stakeholders', 'Metrics', 'Meta & Google TPM guides'], lessons: 13 },
      {
        title: 'TPM Interview Prep Guides',
        summary: `One guide per company for the TPM and Program Manager loop: ${PGM_GUIDES_SENTENCE}. How each loop is structured, what interviewers score and the real questions they ask.`,
        tags: [],
        lessons: PGM_GUIDES_COUNT,
        highlight: true,
      },
      { title: 'AI & Machine Learning', summary: 'AI program management starts here: the AI flywheel, the AI product lifecycle and the ML data pipelines your programs depend on.', tags: ['AI program management', 'AI flywheel', 'AI lifecycle', 'ML data pipelines'], lessons: 4 },
      { title: 'AI Algorithms & Applications', summary: 'Regression and decision trees, and where each one fits in a real AI program.', tags: ['Linear regression', 'Logistic regression', 'Decision trees'], lessons: 3 },
      { title: 'Generative AI', summary: 'How generative AI and LLMs work, and the advanced prompting techniques that make their output reliable.', tags: ['Generative AI', 'LLMs', 'Advanced prompting'], lessons: 4 },
      { title: 'AI Prototyping & Vibe Coding', summary: 'Prototype AI workflows yourself with advanced vibe coding, model and temperature control, and an AI reliability framework.', tags: ['Advanced vibe coding', 'Prompt engineering', 'AI reliability'], lessons: 5 },
      { title: 'Strategic Cases, RAG & AI Evals', summary: 'Strategic case studies, first-principles case interviews and guesstimates, plus RAG and AI evals for program managers.', tags: ['Strategic cases', 'Guesstimates', 'RAG', 'AI evals'], lessons: 6 },
      { title: 'Certificate of Competency', summary: 'Finish the course and earn your Certificate of Competency in AI Program Management.', tags: [], certificate: true },
    ],
    forWho: [
      'Program and project managers moving onto AI and GenAI programs',
      'TPMs preparing for Staff and Principal PgM roles at top tech firms',
      `Candidates with an upcoming ${PGM_COMPANIES.slice(0, -1).join(', ')} or ${PGM_COMPANIES[PGM_COMPANIES.length - 1]} TPM/PgM loop`,
      'Consultants and operations leads switching into Program Management',
    ],
    notFor: [
      'Anyone looking for a PMP or Agile certification',
      'ML engineers who want model-building depth',
      'People who want live, mentored teaching',
    ],
    reviews: [
      { quote: 'Very helpful and insightful. It is like a powerful tool for gaining confidence for lone preparations. Thank you so much, keep up the good work.', name: 'J. Siddhartha Yadav', role: 'Nov 2025' },
      { quote: 'Very insightful course.', name: 'Lavy Sharma', role: 'Feb 2026' },
      { quote: 'Great content', name: 'Anonymous', role: 'Oct 2025' },
    ],
    instructor: PRIYANKA_DALMIA,
    promo: { pitch: `Lead AI programs with real technical depth, plus ${PGM_COMPANIES_TEXT} TPM/PgM interview guides.`, proof: `${PGM_TOTALS} · lifetime access`, promoCategories: ['Program Management'] },
    questionCategory: 'Program Management',
    faqs: [
      { q: 'What is AI Program Management?', a: 'Running programs that ship AI and ML products. AI is probabilistic, so planning, delivery and change management work differently from traditional software.' },
      { q: 'Who is this AI program management course for?', a: 'Program and project managers moving onto AI and GenAI programs, TPMs preparing for Staff and Principal roles at top tech firms, and consultants and operations leads switching into Program Management.' },
      { q: 'Do I need a technical background?', a: 'No. ML, LLMs and RAG are explained without jargon so you can lead conversations with engineers.' },
      { q: 'Does it include TPM interview guides?', a: `Yes: ${PGM_GUIDES_SENTENCE}, alongside the five AI program manager interview rounds.` },
      { q: 'How is this different from the AI Product Management course?', a: 'This course is about delivering AI programs and cracking Program Manager and TPM interviews. The AI Product Management course is about product sense, building AI products and cracking AI PM interviews.' },
      { q: 'How long is the course?', a: `${PGM_COURSE.lessons} lessons (${PGM_COURSE.videos} videos and ${PGM_COURSE.pdfs} PDFs), about ${PGM_COURSE.hours} hours in total. It is self-paced with lifetime access.` },
      { q: 'Is this AI program manager course online and self-paced?', a: `Yes. It is an online, self-paced course with ${PGM_COURSE.lessons} lessons and lifetime access.` },
      { q: 'Which interview rounds are covered?', a: `Behavioural & Leadership, Program Execution & Delivery, Ambiguity & Problem Solving, Cross Functional & Stakeholder Management, and Domain & Metrics Execution, plus ${PGM_GUIDES_SENTENCE}.` },
      { q: 'Do I get a certificate?', a: 'Yes, a Certificate of Competency in AI Program Management.' },
      { q: 'How long do I have access?', a: 'Lifetime access.' },
      PAY_FAQ,
    ],
    relatedSlugs: ['ai-product-management-course'],
    ctaTitle: 'Become an AI Program Manager',
    ctaSub: `${PGM_COURSE.lessons} lessons, about ${PGM_COURSE.hours} hours, ${PGM_GUIDES_COUNT} company TPM guides and a certificate.`,
  },
  {
    slug: 'ab-testing-interview-course',
    courseId: COURSE_PAGE_IDS['ab-testing-interview-course'],
    checkoutUrl: 'https://topmate.io/technomanagers/2459579/pay',
    seoTitle: 'A/B Testing Course 2027: Interview Questions & Case Studies',
    metaDescription: `A/B testing course for product managers and analysts: ${AB_LESSONS} lessons, ${AB_COURSE.questions} interview questions and case studies set at ${AB_TOP_COMPANIES}.`,
    breadcrumb: 'A/B Testing Interviews',
    category: 'Product & Analytics',
    badge: 'Interview Prep',
    titleBefore: '',
    titleLead: 'A/B Testing',
    titleRest: ' Interview Course',
    headline: `Master A/B testing for product manager, product analyst and data science interviews. ${AB_LESSONS} lessons teach sample size, p-values, metrics and experiment design through case studies set at ${AB_TOP_COMPANIES}, plus ${AB_COMPANY_COUNT - 4} more top companies.`,
    proof: { rating: null, ratingCount: null, ratingLabel: 'ratings', enrolled: null, enrolledLabel: 'learners enrolled' },
    facts: [
      { label: 'Lessons', value: `${AB_LESSONS} videos` },
      { label: 'Case studies', value: `${AB_COMPANIES_LABEL} top companies` },
      { label: 'Interview questions', value: AB_COURSE.questions },
      { label: 'Access', value: 'Lifetime' },
    ],
    includes: [
      { icon: Video, text: `${AB_LESSONS} video lessons in ${AB_MODULES} modules` },
      { icon: BookOpen, text: `Case studies set at ${AB_COMPANIES_LABEL} top companies: ${AB_TOP_COMPANIES} and more` },
      { icon: MessageCircle, text: `${AB_COURSE.questions} A/B testing interview questions with answers` },
      { icon: FileSpreadsheet, text: 'Practice files: dataset, spreadsheet with answers and Python notebook' },
      { icon: Clock, text: 'Lifetime access' },
    ],
    about: [
      'A/B testing questions come up in almost every product manager, product analyst, data analyst and data science interview, and most candidates answer them with the same weak lines. This A/B testing course teaches you to answer them the way a strong candidate does: from first principles, with the statistics explained in plain language.',
      `Every lesson is a case study set at a top company, such as ${AB_TOP_COMPANIES}, Airbnb or Swiggy, and asks the interview question. You pause and answer it yourself. Then you see the answer most candidates give, why it falls short, and the strong answer with the follow-up questions interviewers ask next.`,
      'You start with the foundations of experimentation: hypothesis, p-value, statistical significance, sample size and power. You then move to advanced experiment design, A/B testing interview questions with answers, and hands-on analysis of an experiment in a spreadsheet and in Python.',
    ],
    outcomes: [
      { title: 'A/B Testing and Statistics From First Principles', desc: 'What an A/B test is, p-values, statistical significance, sample size and statistical power, built step by step with no statistics background needed.' },
      { title: 'Choose Success Metrics and Guardrail Metrics', desc: 'Pick the primary metric, set guardrail metrics and judge whether a win is big enough to matter.' },
      { title: 'Design an Experiment That Holds Up', desc: 'Who to split, A/A tests, sample ratio mismatch and the 10 A/B testing mistakes that make a result wrong.' },
      { title: 'Run Advanced Experiments', desc: 'Network effects and switchback tests, CUPED, sequential testing, AI features, pricing tests and long-term impact.' },
      { title: 'Answer Any A/B Testing Interview Question', desc: 'A 7-step framework for product manager, product analyst and data science interviews, from the hypothesis to the launch decision.' },
      { title: 'Make the Ship, Kill or Iterate Decision', desc: 'Read mixed results, a guardrail that went down or a flat test, and defend your decision.' },
      { title: 'Analyse an A/B Test in a Spreadsheet and in Python', desc: 'Work through a practice experiment yourself, with the dataset, an answer sheet and the finished notebook.' },
    ],
    modulesSummary: `${AB_MODULES} modules · ${AB_LESSONS} lessons · case studies set at ${AB_COMPANIES_LABEL} companies`,
    moduleUnit: 'Module',
    modules: [
      {
        title: 'A/B Testing Foundations',
        summary: 'What an A/B test is, p-values and statistical significance, sample size, statistical power, choosing metrics and guardrails, designing a test, and the 10 most common A/B testing mistakes.',
        tags: ['P-value', 'Statistical significance', 'Sample size', 'Statistical power', 'Guardrail metrics', 'A/A tests', 'SRM'],
        caseStudies: [...AB_COURSE.modules[0].companies],
        lessons: AB_COURSE.modules[0].lessons,
      },
      {
        title: 'Advanced A/B Testing and Experimentation',
        summary: 'Mixed results, network effects and switchback tests, CUPED and sequential testing, testing AI features, prices and discounts, long-term impact and holdouts, and what to do when something launched without a test.',
        tags: ['Network effects', 'Switchback tests', 'CUPED', 'Sequential testing', 'Bayesian A/B testing', 'AI evals', 'Holdouts'],
        caseStudies: [...AB_COURSE.modules[1].companies],
        lessons: AB_COURSE.modules[1].lessons,
      },
      {
        title: 'A/B Testing Interview Questions',
        summary: 'A 7-step framework for any A/B testing interview question, then interview questions with answers by topic and complete mock interviews, each one a case study set at a top company.',
        tags: ['7-step framework', 'Practical significance', 'Peeking', 'Novelty effect', 'Simpson’s paradox', 'Ship or kill', 'Mock interviews'],
        caseStudies: [...AB_COURSE.modules[2].companies],
        lessons: AB_COURSE.modules[2].lessons,
        highlight: true,
      },
      {
        title: 'Hands-on A/B Test Analysis',
        summary: 'Analyse a practice experiment in a spreadsheet and then in Python, with the data file, answer sheet and finished notebook.',
        tags: ['Spreadsheet analysis', 'Python', 'Practice dataset'],
        caseStudies: [...AB_COURSE.modules[3].companies],
        lessons: AB_COURSE.modules[3].lessons,
      },
    ],
    forWho: [
      'Product managers preparing for interviews where A/B testing comes up',
      'Product analysts, data analysts and business analysts preparing for analytics interviews',
      'Data scientists facing experimentation rounds',
      'PMs and analysts who run experiments at work and want to read the results correctly',
      'Anyone new to statistics: every idea is built from first principles',
    ],
    notFor: [
      'Anyone wanting a full statistics or data science course',
      'Engineers who want to build an experimentation platform',
      'People who want live, mentored teaching',
    ],
    // No buyers yet (Dec 2026). Add real Topmate reviews here as they come in — never invented ones.
    reviews: [],
    instructor: SHAILESH_SHARMA,
    // Shown on "Analytical" question pages and that hub — the internal links
    // this page ranks on. AI-tagged questions keep the AI PM course (PROMO_ORDER).
    promo: {
      pitch: `Answer A/B testing interview questions from first principles, with case studies set at ${AB_TOP_COMPANIES}.`,
      proof: `${AB_LESSONS} lessons · lifetime access`,
      promoCategories: ['Analytical'],
    },
    questionCategory: 'Analytical',
    faqs: [
      { q: 'What is A/B testing?', a: 'An A/B test shows two versions of a product to two random groups of users at the same time and compares a metric between them, so you can tell whether the change caused the difference.' },
      { q: 'Who is this A/B testing course for?', a: 'Product managers, product analysts, data analysts, business analysts and data scientists, and anyone preparing for interviews where experiments come up.' },
      { q: 'Is this course useful for analytics and data science interviews?', a: 'Yes. It covers what analytics and data science interviews test: hypothesis, p-value and statistical significance, sample size and power, sample ratio mismatch, CUPED, sequential testing and network effects, plus a hands-on analysis in a spreadsheet and in Python.' },
      { q: 'Do I need a statistics background?', a: 'No. Every idea, from p-values to statistical power, is built from first principles on a real product.' },
      { q: 'Which A/B testing interview questions does it cover?', a: `More than 20 A/B testing interview questions with answers, each set at a real company: sample size and power, primary and guardrail metrics, peeking, sample ratio mismatch, novelty effects, Simpson’s paradox, network effects, price tests and ship-or-kill decisions.` },
      { q: 'How do I answer an A/B testing interview question?', a: 'Start with the goal of the change, state a hypothesis, choose a primary metric and guardrail metrics, decide who goes into the test, work out the sample size and duration, check the test is valid while it runs, and then make the launch decision. The course teaches this as a 7-step framework and applies it to full interview questions.' },
      { q: 'Which companies are the case studies set at?', a: `${AB_COMPANY_COUNT} companies, including ${AB_TOP_COMPANIES}, Airbnb, YouTube, WhatsApp, LinkedIn, Spotify, Swiggy, Duolingo and DoorDash. Each lesson uses one company’s product to teach one idea or answer one interview question.` },
      { q: 'How does each lesson work?', a: 'Each lesson is a case study that asks an interview question. You pause and answer it yourself, then see the answer most candidates give, why it falls short, and the strong answer with the follow-up questions interviewers ask next.' },
      { q: 'How is this different from the free YouTube playlist?', a: `The free YouTube playlist covers the foundations. The course has all ${AB_LESSONS} lessons in order, and ${AB_COURSE.notOnYouTube} of them are not in the free playlist: the advanced experiments module, the interview question lessons, mock interviews and the hands-on practice with its files.` },
      { q: 'Is there hands-on practice?', a: 'Yes. The last module analyses a practice experiment in a spreadsheet and then in Python. You get the dataset, the practice and answer workbooks and the finished notebook.' },
      { q: 'Is this A/B testing course online and self-paced?', a: `Yes. It is an online, self-paced course: ${AB_LESSONS} video lessons in ${AB_MODULES} modules that you can watch anytime, with lifetime access.` },
      { q: 'How long do I have access?', a: 'Lifetime access.' },
      PAY_FAQ,
    ],
    relatedSlugs: ['ai-product-management-course'],
    ctaTitle: 'Crack Your A/B Testing Interview',
    ctaSub: `${AB_LESSONS} lessons, ${AB_COURSE.questions} interview questions and case studies set at ${AB_COMPANIES_LABEL} top companies.`,
  },
];

/** The published pages — those listed in lib/course-links.ts. Drafts stay out of routes, sitemap and links. */
export const COURSE_PAGES: readonly CoursePageContent[] = ALL_COURSE_PAGES.filter(
  (p) => (COURSE_PAGE_IDS as Record<string, string>)[p.slug] === p.courseId,
);

export function getCoursePage(slug: string): CoursePageContent | undefined {
  return COURSE_PAGES.find((p) => p.slug === slug);
}

/** "25% off launch offer · till 10 Jan" — the offer badge on a /courses card. */
export function offerBadgeText(offer: CourseOffer): string {
  return `${offer.label} · till ${offerEndDay(offer)}`;
}

/**
 * The short fact line on each on-site course's card on /courses, by
 * `courses.id` — the checkable line its promo card uses, without the
 * "lifetime access" part (owner, Dec 2026: not on the listing cards).
 */
export function courseCardFacts(): Record<string, string> {
  return Object.fromEntries(
    COURSE_PAGES.map((p) => [
      p.courseId,
      p.promo.proof
        .split(' · ')
        .filter((part) => !/lifetime access/i.test(part))
        .join(' · '),
    ]),
  );
}

/** "Rated 4.9 · 53 learners enrolled" — the enroll card / sticky bar line. */
export function proofLine(proof: CoursePageContent['proof']): string {
  return (
    [
      proof.rating ? `Rated ${proof.rating}` : null,
      proof.enrolled ? `${proof.enrolled} ${proof.enrolledLabel}` : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'Enroll on Topmate'
  );
}

/** A course card for question pages and hubs — plain data, safe to pass to client components. */
export interface CoursePromo {
  href: string;
  title: string;
  pitch: string;
  /** Short proof line after the pitch; omitted when there is no checkable fact to show. */
  proof?: string;
  /** True when href leaves the site (a Topmate product page). */
  external?: boolean;
}

// Most specific first: a question tagged both "Program Management" and
// "Artificial Intelligence" is a program-management question.
// The A/B testing course comes last, so an AI question also tagged
// "Analytical" keeps the AI Product Management course.
const PROMO_ORDER = ['ai-program-management-course', 'ai-product-management-course', 'ab-testing-interview-course'];

/** The published course to promote for a question's (or hub's) categories, or null. */
export function coursePromoFor(categories: readonly string[] | null | undefined): CoursePromo | null {
  if (!categories?.length) return null;
  for (const slug of PROMO_ORDER) {
    const page = getCoursePage(slug);
    if (page && page.promo.promoCategories.some((c) => categories.includes(c))) {
      return {
        href: `/courses/${page.slug}`,
        title: `${page.titleBefore}${page.titleLead}${page.titleRest}`,
        pitch: page.promo.pitch,
        proof: page.promo.proof,
      };
    }
  }
  return null;
}

/**
 * Interview-prep courses that have no on-site page (they sell on Topmate),
 * used on question pages the on-site courses don't cover — so every question
 * points at a course. First match wins; the last entry catches everything.
 * Title, pitch (short_description) and link come from the `courses` row, so
 * the admin's copy and active/inactive switch apply here too.
 */
const INTERVIEW_PREP_PROMOS: readonly {
  courseId: string;
  matches: (q: Pick<Question, 'company' | 'role'>) => boolean;
}[] = [
  // Business Case Interviews (AI Edition)
  { courseId: 'f407883a-2867-4ccb-82ea-8c9de800fc67', matches: (q) => q.role === 'Management Consulting' },
  // Google PM Interview Prep
  { courseId: '68048f71-4b37-4ad1-8655-ed3729b738bf', matches: (q) => !!q.company?.includes('Google') },
  // PM Interview Mastery Course
  { courseId: '0332d1ac-4dea-4e8d-950b-a2938f443882', matches: () => true },
];

/**
 * The course card for a question page: the on-site course for its categories
 * (coursePromoFor) when there is one, else the best-matching active
 * interview-prep course from `activeCourses`. Null only when none is active.
 */
export function questionCoursePromo(
  question: Pick<Question, 'category' | 'company' | 'role'>,
  activeCourses: readonly Pick<Course, 'id' | 'title' | 'short_description' | 'external_url'>[],
): CoursePromo | null {
  const onSite = coursePromoFor(question.category);
  if (onSite) return onSite;
  for (const promo of INTERVIEW_PREP_PROMOS) {
    if (!promo.matches(question)) continue;
    const row = activeCourses.find((c) => c.id === promo.courseId);
    if (!row?.external_url) continue;
    return { href: row.external_url, title: row.title, pitch: row.short_description ?? '', external: true };
  }
  return null;
}
