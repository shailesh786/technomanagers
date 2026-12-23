/**
 * lib/comments-query.ts
 *
 * Single source of truth for the community-answers query shape — shared by the
 * client hooks (hooks/useComments.ts) and the question detail server route,
 * which prefetches the first page so the answers land in the initial HTML.
 *
 * ⚠️ The server prefetch and the client hook MUST produce byte-identical data
 * for the same query key, or the HydrationBoundary cache is silently ignored
 * and the client refetches everything (see CLAUDE.md). Both sides call the
 * functions below, so the select string, filters, ordering and page size
 * cannot drift.
 */

import type { SupabaseClient } from '@supabase/supabase-js';

export type CommentSort = 'newest' | 'top';

export interface Comment {
  id: string;
  question_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  profile?: { full_name: string | null; avatar_url: string | null };
  like_count: number;
  user_liked: boolean;
  replies?: Comment[];
}

export interface CommentsPage {
  data: Comment[];
  nextOffset: number;
}

export const COMMENTS_PAGE_SIZE = 10;
// author_name / author_avatar_url are computed fields (SQL functions on
// question_comments). Do NOT embed profiles here: its rows hold emails and are
// readable only by their owner and admins.
export const COMMENT_SELECT = '*, author_name, author_avatar_url';

type CommentRow = Omit<Comment, 'profile'> & {
  author_name: string | null;
  author_avatar_url: string | null;
};

/** Folds the flat author fields into the `profile` shape the UI renders. */
export function toComment({ author_name, author_avatar_url, ...row }: CommentRow): Comment {
  return { ...row, profile: { full_name: author_name ?? null, avatar_url: author_avatar_url ?? null } };
}

export const commentsQueryKey = (questionId: string, sort: CommentSort) =>
  ['comments', questionId, sort] as const;

export const commentCountQueryKey = (questionId: string) => ['comment_count', questionId] as const;

// Both the cookieless public client and the browser client satisfy this.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = SupabaseClient<any, any, any>;

/** One page of top-level, non-deleted comments for a question. */
export async function fetchCommentsPage(
  client: AnyClient,
  questionId: string,
  sort: CommentSort,
  offset: number,
): Promise<CommentsPage> {
  const { data, error } = await client
    .from('question_comments')
    .select(COMMENT_SELECT)
    .eq('question_id', questionId)
    .is('parent_id', null)
    .is('deleted_at', null)
    // 'top' has always meant oldest-first here. Kept as-is: changing it would
    // change what the ['comments', id, 'top'] key means to every cached reader.
    .order('created_at', { ascending: sort !== 'newest' })
    .range(offset, offset + COMMENTS_PAGE_SIZE - 1);

  if (error) {
    console.error('Failed to fetch comments:', error);
    throw error;
  }
  return { data: ((data ?? []) as unknown as CommentRow[]).map(toComment), nextOffset: offset + COMMENTS_PAGE_SIZE };
}

/** Offset of the page after `lastPage`, or undefined once a short page signals the end. */
export function nextCommentsPageParam(lastPage: CommentsPage): number | undefined {
  return lastPage.data.length < COMMENTS_PAGE_SIZE ? undefined : lastPage.nextOffset;
}

/**
 * Every non-deleted reply on a question, oldest first — ONE query for the
 * whole page. Keyed on the question (not the visible parent ids) so "Load
 * more comments" causes no key churn or refetch.
 */
export async function fetchQuestionReplies(client: AnyClient, questionId: string): Promise<Comment[]> {
  const { data, error } = await client
    .from('question_comments')
    .select(COMMENT_SELECT)
    .eq('question_id', questionId)
    .not('parent_id', 'is', null)
    .is('deleted_at', null)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Failed to fetch replies:', error);
    throw error;
  }
  return ((data ?? []) as unknown as CommentRow[]).map(toComment);
}

/** Groups reply rows under their parent comment id, preserving row order. */
export function groupRepliesByParent(rows: Comment[]): Record<string, Comment[]> {
  const grouped: Record<string, Comment[]> = {};
  for (const row of rows) {
    if (!row.parent_id) continue;
    (grouped[row.parent_id] ??= []).push(row);
  }
  return grouped;
}

/** Count of non-deleted comments (top-level and replies) on a question. */
export async function fetchCommentCount(client: AnyClient, questionId: string): Promise<number> {
  const { count, error } = await client
    .from('question_comments')
    .select('id', { count: 'exact', head: true })
    .eq('question_id', questionId)
    .is('deleted_at', null);

  if (error) {
    console.error('Failed to fetch comment count:', error);
    throw error;
  }
  return count ?? 0;
}
