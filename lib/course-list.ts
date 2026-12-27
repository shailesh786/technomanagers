/**
 * lib/course-list.ts — pure helpers for the /courses listing: the category
 * pills and which cards a pill shows. Client-safe (no course page copy), so
 * the listing component can import it.
 */

import type { Course } from '@/types';

/** The pill that shows every course. */
export const ALL_COURSES = 'All';

export interface CourseCategoryPill {
  name: string;
  count: number;
}

/**
 * One pill per category, in the order the admin's course order first reaches
 * it, each with its course count, after an "All" pill. Courses without a
 * category only show under "All". With a single category there is nothing to
 * filter, so no pills come back.
 */
export function courseCategoryPills(courses: readonly Pick<Course, 'category'>[]): CourseCategoryPill[] {
  const counts = new Map<string, number>();
  for (const c of courses) {
    const name = c.category?.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  if (counts.size < 2) return [];
  return [{ name: ALL_COURSES, count: courses.length }, ...Array.from(counts, ([name, count]) => ({ name, count }))];
}

/** The courses a pill shows; an unknown pill falls back to all of them. */
export function coursesInCategory<T extends Pick<Course, 'category'>>(courses: readonly T[], pill: string): T[] {
  if (pill === ALL_COURSES) return [...courses];
  const matches = courses.filter((c) => c.category?.trim() === pill);
  return matches.length > 0 ? matches : [...courses];
}

/** What the server adds to a course's card on /courses — plain data. */
export interface CourseListMeta {
  /** Short checkable line under the description. */
  facts?: string;
  /** Live offer for the thumbnail badge; hidden in the browser once `endsAt` passes. */
  offer?: { text: string; endsAt: string };
}
