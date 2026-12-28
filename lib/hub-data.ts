/**
 * lib/hub-data.ts — data loading for the hub pages. Cookieless client only:
 * every caller is ISR. The taxonomy is unstable_cache'd under the 'questions'
 * tag, so admin edits flush it immediately via /api/revalidate/questions.
 */

import { unstable_cache } from 'next/cache';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { pgArrayLiteral } from '@/lib/postgrest';
import { QUESTION_LIST_SELECT, flattenCommentCount } from '@/lib/question-list-select';
import {
  buildHubTaxonomy,
  HUB_LIST_CAP,
  toNavHubs,
  type HubKind,
  type HubTaxonomy,
  type NavHubs,
} from '@/lib/hubs';
import type { Question } from '@/types';

/** Straight from the database, uncached. Pages want getHubTaxonomy(). */
export async function loadHubTaxonomy(): Promise<HubTaxonomy> {
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from('questions')
    .select('company, category, role, updated_at')
    .eq('status', 'published');
  // Throw so unstable_cache does NOT cache the result — a swallowed DB blip
  // would otherwise cache an empty taxonomy and 404 every hub URL for 300s.
  if (error) throw error;
  return buildHubTaxonomy(data ?? []);
}

export const getHubTaxonomy = unstable_cache(loadHubTaxonomy, ['question-hub-taxonomy'], {
  revalidate: 300,
  tags: ['questions'],
});

/** Flushing this tag empties every page's cache: the root layout reads it. */
export const NAV_HUBS_TAG = 'nav-hubs';

/** The navbar's hub names. Not tagged 'questions' — see app/layout.tsx. */
export const getNavHubs = unstable_cache(
  async (): Promise<NavHubs> => toNavHubs(await loadHubTaxonomy()),
  ['nav-hubs'],
  { revalidate: 300, tags: [NAV_HUBS_TAG] },
);

/** The hub's questions as list rows (same shape as the /questions cards), newest first. */
export async function getHubQuestions(kind: HubKind, name: string): Promise<Question[]> {
  const supabase = createSupabasePublicClient();
  let query = supabase
    .from('questions')
    .select(QUESTION_LIST_SELECT)
    .eq('status', 'published')
    // count only non-deleted comments — must match useQuestions()/useCommentCount()
    .is('question_comments.deleted_at', null);
  query = kind === 'role' ? query.eq('role', name) : query.contains(kind, pgArrayLiteral([name]));
  // Same chain as the /questions 'Newest' sort in useQuestions() — keep in sync.
  const { data } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(HUB_LIST_CAP);
  return flattenCommentCount(data ?? []) as unknown as Question[];
}
