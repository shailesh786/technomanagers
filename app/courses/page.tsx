/**
 * Courses page — prefetches all active courses server-side.
 * Query key ['courses'] matches useCourses() in CoursesPage.
 */

import { QueryClient, HydrationBoundary, dehydrate } from '@tanstack/react-query';
import type { Metadata } from 'next';
import CoursesPage from '@/components/courses/CoursesPage';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { courseCardFacts, courseOfferFromRow, offerBadgeText } from '@/lib/course-pages';
import type { CourseListMeta } from '@/lib/course-list';
import { coursesJsonLd } from '@/lib/marketing-jsonld';
import { serializeJsonLd } from '@/lib/question-seo';
import { resolveSiteUrl } from '@/lib/site-url';
import type { Course } from '@/types';

// ISR: rebuild at most once every 5 minutes — avoids a fresh Supabase hit on every visit
export const revalidate = 300;

export const metadata: Metadata = {
  // No "| Technomanagers" suffix — the root layout's title.template appends it.
  title: 'PM Courses',
  description:
    'Self-paced courses for product managers, analysts and program managers: AI product management, PM interview prep, A/B testing and case interviews.',
  alternates: { canonical: '/courses' },
  openGraph: {
    title: 'PM Courses',
    description:
      'Self-paced courses for product managers, analysts and program managers: AI product management, PM interview prep, A/B testing and case interviews.',
    type: 'website',
    url: '/courses',
  },
};

export default async function Courses() {
  const queryClient = new QueryClient();

  // Fetch once, then both prefetch (key ['courses'] matches useCourses())
  // and emit Course JSON-LD from the same rows.
  const supabase = createSupabasePublicClient();
  const { data } = await supabase
    .from('courses')
    .select('id, title, short_description, thumbnail_url, external_url, category, display_order, status')
    .eq('status', 'active')
    .order('display_order', { ascending: true });
  const courses = (data ?? []) as Course[];

  await queryClient.prefetchQuery({
    queryKey: ['courses'],
    queryFn: async () => courses,
  });

  // Card extras, kept out of the ['courses'] rows so that query stays the
  // same shape as useCourses(). Offers are read on their own: if that read
  // fails the cards simply show no offer badge.
  const { data: offerRows } = await supabase
    .from('courses')
    .select('id, offer_label, offer_code, offer_ends_at')
    .eq('status', 'active');
  const facts = courseCardFacts();
  const now = Date.now();
  const cardMeta: Record<string, CourseListMeta> = {};
  for (const course of courses) {
    const offer = courseOfferFromRow(offerRows?.find((r) => r.id === course.id), now);
    if (!facts[course.id] && !offer) continue;
    cardMeta[course.id] = {
      facts: facts[course.id],
      offer: offer ? { text: offerBadgeText(offer), endsAt: offer.endsAt } : undefined,
    };
  }

  return (
    <>
      {courses.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(coursesJsonLd(courses, resolveSiteUrl())) }}
        />
      )}
      <HydrationBoundary state={dehydrate(queryClient)}>
        <CoursesPage cardMeta={cardMeta} />
      </HydrationBoundary>
    </>
  );
}
