/**
 * components/courses/CourseCard.tsx  —  Server Component ✅
 *
 * No 'use client' needed: pure display component. Receives a Course object
 * as a prop and renders static HTML. No state, no hooks.
 *
 * Changes from src/components/courses/CourseCard.tsx:
 * - Import path: `@/types` now resolves to root types/index.ts ✅
 * - <img> kept as-is (next/image migration deferred to Phase 5 SEO pass to
 *   avoid inadvertent visual changes from required width/height props)
 * - All content, logic, and visual design UNCHANGED.
 *
 * Courses with an on-site page (lib/course-links.ts) link to /courses/{slug}
 * with "View Course"; every other course still opens Topmate in a new tab.
 */

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BookOpen, Tag } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { courseHref } from '@/lib/course-links';
import type { Course } from '@/types';
import { trackAttrs } from '@/lib/analytics';

/** Extras the /courses listing adds to a card; "Related courses" passes none. */
export interface CourseCardMeta {
  /** Short checkable line, e.g. "26 lessons". */
  facts?: string;
  /** Live offer shown on the thumbnail, e.g. "25% off launch offer · till 10 Jan". */
  offer?: string;
}

interface CourseCardProps {
  course: Course;
  meta?: CourseCardMeta;
}

export default function CourseCard({ course, meta }: CourseCardProps) {
  const { href, external } = courseHref(course);
  const tracking = trackAttrs('course_card_click', { course: course.title, external });
  const className = 'group block rounded-xl border bg-background overflow-hidden shadow-sm hover:shadow-md transition-all duration-200';
  const body = (
    <>
      {/* Thumbnail/gradient — 16:9 so standard-ratio uploads render uncropped */}
      <div className="relative aspect-video bg-gradient-brand flex items-center justify-center overflow-hidden">
        {course.thumbnail_url ? (
          <Image
            src={course.thumbnail_url}
            alt={course.title}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
            className="object-cover"
          />
        ) : (
          <BookOpen className="h-12 w-12 text-primary-foreground/80" />
        )}
        {meta?.offer && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 font-heading text-xs font-semibold text-primary shadow-md">
            <Tag className="h-3 w-3" aria-hidden />
            {meta.offer}
          </span>
        )}
      </div>

      <div className="p-5 space-y-3">
        {course.category && (
          <Badge variant="secondary" className="text-xs">{course.category}</Badge>
        )}
        <h3 className="font-heading font-bold text-lg group-hover:text-secondary transition-colors">
          {course.title}
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-2">{course.short_description}</p>
        {meta?.facts && <p className="text-[13px] font-medium text-foreground">{meta.facts}</p>}
        <div className="flex items-center gap-2 text-sm font-medium text-secondary">
          {external ? 'Start Course' : 'View Course'} <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </>
  );

  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className} {...tracking}>{body}</a>
  ) : (
    <Link href={href} className={className} {...tracking}>{body}</Link>
  );
}
