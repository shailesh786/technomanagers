'use client';


import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuestions } from '@/hooks/useQuestions';
import { useQuestionCardActions } from '@/hooks/useQuestionCardActions';
import QuestionCard from '@/components/questions/QuestionCard';
import { cn } from '@/lib/utils';
import { track, trackAttrs, viewAttrs } from '@/lib/analytics';

const PILLS = [
  'All',
  'Product Management',
  'Program Management',
  'Management Consulting',
  'Category Management',
];

export default function FeaturedQuestionsSection() {
  const [selectedPill, setSelectedPill] = useState('All');

  // Pills are ROLE names (Product Management, Program Management, …). Most
  // questions carry the matching `role`, but a few only carry the equivalent
  // `category` tag — so we match on either to surface everything relevant.
  // limit: 4 — the section renders 4 cards, and the key must match the
  // homepage server prefetch (['questions', { sort: 'Hot', limit: 4 }]).
  const { data: questions, isLoading } = useQuestions({
    sort: 'Hot',
    limit: 4,
    ...(selectedPill !== 'All' ? { roleOrCategory: selectedPill } : {}),
  });

  // Same like/save wiring (and sign-in toasts) as every other question card.
  const { isAuthenticated, savedIds, likedIds, handleUpvote, handleToggleSave } = useQuestionCardActions();

  const featuredQuestions = questions?.slice(0, 4) || [];

  return (
    <section className="container py-16 space-y-6" {...viewAttrs('home_section_viewed', { section: 'featured_questions' })}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-heading font-bold text-2xl">Featured Questions</h2>
        <Link href="/questions" className="text-sm text-secondary hover:underline flex items-center gap-1" {...trackAttrs('home_view_all_click')}>
          View all <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Category pills */}
      <div className="flex flex-wrap gap-2">
        {PILLS.map((pill) => (
          <button
            key={pill}
            type="button"
            onClick={() => {
              if (pill !== selectedPill) track('home_pill_selected', { pill });
              setSelectedPill(pill);
            }}
            className={cn(
              'px-4 py-1.5 rounded-full text-sm font-medium transition-colors border',
              selectedPill === pill
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-foreground',
            )}
          >
            {pill}
          </button>
        ))}
      </div>

      {/* Question grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border p-5 space-y-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-3 w-48" />
            </div>
          ))
        ) : featuredQuestions.length > 0 ? (
          featuredQuestions.map((q, i) => (
            <QuestionCard
              key={q.id}
              linkAttrs={trackAttrs('question_card_click', { question_id: q.id, surface: 'home', position: i + 1, pill: selectedPill })}
              question={q}
              isSaved={savedIds.includes(q.id)}
              isLiked={likedIds.has(q.id)}
              isAuthenticated={isAuthenticated}
              onUpvote={() => handleUpvote(q.id)}
              onToggleSave={() => handleToggleSave(q.id)}
            />
          ))
        ) : (
          <p className="text-muted-foreground col-span-2 text-center py-8">
            {selectedPill === 'All' ? 'Questions coming soon!' : `No ${selectedPill} questions yet.`}
          </p>
        )}
      </div>
    </section>
  );
}
