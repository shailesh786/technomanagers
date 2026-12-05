'use client';

/**
 * components/questions/HubQuestionList.tsx — the question cards on a hub
 * page. Rows arrive as props from the server route, so every card is in the
 * initial HTML; the cards are the same QuestionCard as everywhere else.
 * Also used for the "Practice" cards on the course pages (with a grid
 * className instead of the default vertical stack).
 */

import QuestionCard from '@/components/questions/QuestionCard';
import { useQuestionCardActions } from '@/hooks/useQuestionCardActions';
import type { Question } from '@/types';
import { trackAttrs } from '@/lib/analytics';

export default function HubQuestionList({
  questions,
  className = 'space-y-3',
  surface = 'hub',
}: {
  questions: Question[];
  className?: string;
  /** Recorded with card clicks: 'hub' (company/category/role pages) or 'course'. */
  surface?: 'hub' | 'course';
}) {
  const { isAuthenticated, savedIds, likedIds, handleUpvote, handleToggleSave } = useQuestionCardActions();

  return (
    <div className={className}>
      {questions.map((q, i) => (
        <QuestionCard
          key={q.id}
          linkAttrs={trackAttrs('question_card_click', { question_id: q.id, surface, position: i + 1 })}
          question={q}
          isSaved={savedIds.includes(q.id)}
          isLiked={likedIds.has(q.id)}
          onUpvote={() => handleUpvote(q.id)}
          onToggleSave={() => handleToggleSave(q.id)}
          isAuthenticated={isAuthenticated}
        />
      ))}
    </div>
  );
}
