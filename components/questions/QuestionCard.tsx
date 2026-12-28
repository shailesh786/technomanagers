'use client';

/**
 * components/questions/QuestionCard.tsx  —  Client Component ✅
 *
 * Needs 'use client': onClick event handlers (upvote, save). Opening a
 * question is never gated: the sign-in gate sits on the full answer
 * (SampleAnswer).
 *
 * The body is a next/link with `prefetch`, so a question is loaded while its
 * card is on screen and the click only has to show it. A plain <a> with
 * router.push() starts loading at the click, which readers feel as lag.
 *
 * Changes from src/components/questions/QuestionCard.tsx:
 * - Added 'use client' directive
 * - `useNavigate()` + `navigate('/questions/id')` → `<Link href>`
 * - `@/components/ui/badge` → `@/components/ui/badge` ✅
 * - `@/types` → `@/types` ✅
 * - All visual design UNCHANGED.
 */

import Link from 'next/link';
import { ThumbsUp, Bookmark, BookmarkCheck, MessageCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { Question } from '@/types';

interface QuestionCardProps {
  question: Question;
  isSaved?: boolean;
  isLiked?: boolean;
  onUpvote: () => void;
  onToggleSave: () => void;
  /** Data attributes for the card link (trackAttrs from lib/analytics). */
  linkAttrs?: Record<string, string>;
}

const difficultyColors: Record<string, string> = {
  Easy: 'bg-success/10 text-success border-success/20',
  Medium: 'bg-warning/10 text-warning border-warning/20',
  Hard: 'bg-destructive/10 text-destructive border-destructive/20',
};

export default function QuestionCard({
  question,
  isSaved,
  isLiked,
  onUpvote,
  onToggleSave,
  linkAttrs,
}: QuestionCardProps) {
  return (
    <div className="group relative rounded-xl border bg-background p-5 shadow-sm hover:shadow-md transition-all duration-200">
      {/* Clickable body — everything above the footer navigates to the question */}
      <Link href={`/questions/${question.id}`} prefetch className="block cursor-pointer" {...linkAttrs}>
        {/* Company badges */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {question.company?.map((c) => (
            <Badge key={c} variant="secondary" className="text-xs font-medium">
              Asked at {c}
            </Badge>
          ))}
          {question.difficulty && (
            <Badge variant="outline" className={`text-xs ${difficultyColors[question.difficulty] || ''}`}>
              {question.difficulty}
            </Badge>
          )}
        </div>

        {/* Question text */}
        <h3 className="font-heading font-semibold text-base leading-relaxed group-hover:text-secondary transition-colors">
          {question.question_text}
        </h3>

        {/* Category tags */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {question.category?.map((cat) => (
            <span key={cat} className="text-xs font-mono px-2 py-0.5 rounded-md bg-muted text-muted-foreground">
              {cat}
            </span>
          ))}
        </div>
      </Link>

      {/* Stats row */}
      <div className="flex items-center gap-4 mt-4 pt-3 border-t">
        <button
          onClick={onUpvote}
          className={cn(
            'flex items-center gap-1.5 text-sm transition-colors',
            isLiked
              ? 'text-primary hover:text-primary/80'
              : 'text-muted-foreground hover:text-secondary',
          )}
          aria-label={isLiked ? 'Unlike' : 'Upvote'}
        >
          <ThumbsUp className={cn('h-4 w-4', isLiked && 'fill-primary stroke-primary')} />
          <span>{question.upvotes || 0}</span>
        </button>
        <button
          onClick={onToggleSave}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-secondary transition-colors"
        >
          {isSaved ? (
            <BookmarkCheck className="h-4 w-4 text-secondary" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
          <span>{isSaved ? 'Saved' : 'Save'}</span>
        </button>
        {/* Community answers count — from the question_comments(count) embed.
            Conditional so any data path without the embed degrades gracefully. */}
        {typeof question.comment_count === 'number' && (
          <a
            href={`/questions/${question.id}#comments-section`}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-secondary transition-colors"
            aria-label={`${question.comment_count} community answers`}
          >
            <MessageCircle className="h-4 w-4" />
            <span>{question.comment_count}</span>
          </a>
        )}
      </div>
    </div>
  );
}
