'use client';

/**
 * components/courses/CoursesPage.tsx  —  Client Component ✅
 *
 * Migrated from src/_vite-pages/Courses.tsx.
 * Changes:
 * - 'use client' added (uses TanStack Query hook)
 * - Hook import: @src/hooks/useCourses
 * - Component import: @/components/courses/CourseCard (migrated RSC)
 * - All logic, JSX, and visual design UNCHANGED.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useCourses } from '@/hooks/useCourses';
import CourseCard from '@/components/courses/CourseCard';
import { BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { track } from '@/lib/analytics';
import { ALL_COURSES, courseCategoryPills, coursesInCategory, type CourseListMeta } from '@/lib/course-list';

interface CoursesPageProps {
  /** Per-course card extras from the server (facts line, live offer), by course id. */
  cardMeta?: Record<string, CourseListMeta>;
}

export default function CoursesPage({ cardMeta = {} }: CoursesPageProps) {
  const { data: courses, isLoading } = useCourses();
  const [category, setCategory] = useState(ALL_COURSES);
  // The page is ISR, so the server's idea of "now" can be minutes old: an
  // offer badge is dropped in the browser once its end time has passed.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);

  const pills = courseCategoryPills(courses ?? []);
  const visible = coursesInCategory(courses ?? [], category);

  return (
    <div className="container py-8">
      <div className="mb-6 space-y-2 max-w-3xl">
        <h1 className="font-heading font-extrabold text-3xl">PM Courses</h1>
        <p className="text-muted-foreground">Level up your PM skills with structured courses.</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border overflow-hidden">
              <Skeleton className="aspect-video w-full" />
              <div className="p-5 space-y-3">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : courses?.length === 0 ? (
        <div className="text-center py-20 space-y-4">
          <BookOpen className="h-12 w-12 text-muted-foreground mx-auto" />
          <p className="text-lg text-muted-foreground">Courses coming soon! Check back later.</p>
        </div>
      ) : (
        <>
          {/* Pills: one swipeable row on phones, wrapping from md up. */}
          {pills.length > 0 && (
            <div className="scrollbar-none mb-6 flex gap-2 overflow-x-auto md:flex-wrap" role="group" aria-label="Filter courses by category">
              {pills.map((pill) => (
                <button
                  key={pill.name}
                  type="button"
                  aria-pressed={category === pill.name}
                  onClick={() => {
                    if (pill.name !== category) {
                      track('course_filter_click', { category: pill.name === ALL_COURSES ? 'all' : pill.name });
                    }
                    setCategory(pill.name);
                  }}
                  className={cn(
                    'flex-none whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-medium transition-colors border',
                    category === pill.name
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground',
                  )}
                >
                  {pill.name}
                  <span className={cn('ml-1.5 tabular-nums', category === pill.name ? 'opacity-75' : 'opacity-60')}>{pill.count}</span>
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visible.map((course) => {
              const meta = cardMeta[course.id];
              const offerLive = meta?.offer && (now === null || Date.parse(meta.offer.endsAt) > now);
              return (
                <CourseCard
                  key={course.id}
                  course={course}
                  meta={meta && { facts: meta.facts, offer: offerLive ? meta.offer?.text : undefined }}
                />
              );
            })}
          </div>
        </>
      )}

      {/* The guide sits under the cards so the courses are the first thing on
          the page; it stays in the HTML for search and for its links. */}
      <section className="mt-12 max-w-3xl space-y-3 border-t pt-8">
        <h2 className="font-heading font-bold text-xl">How to Choose a Course</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Every course here is self-paced and built from real product work — the frameworks, the
          interview patterns, and the AI skills hiring managers actually test for. Start with the
          course that matches your next milestone: breaking into product, preparing for interviews,
          or becoming the AI-first PM on your team. Each one pairs well with the free{' '}
          <Link href="/questions" className="text-secondary hover:text-primary transition-colors underline">
            interview question bank
          </Link>{' '}
          for practice, and with the live{' '}
          <Link href="/cohort" className="text-secondary hover:text-primary transition-colors underline">
            AI Product Builder Cohort
          </Link>{' '}
          when you want mentorship and a working product to show for it.
        </p>
      </section>
    </div>
  );
}
