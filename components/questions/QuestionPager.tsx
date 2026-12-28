'use client';

/**
 * components/questions/QuestionPager.tsx — "← Previous question / Next
 * question →" under the related clusters. The pair chains every published
 * question in newest-first order (see getNeighbours in the route), so a
 * crawler — or a reader — can walk the whole bank from any entry point.
 *
 * The href is real for crawlers; `prefetch` loads the neighbour while the
 * link is on screen, exactly as QuestionCard does. Opening a question is never
 * gated: the sign-in gate sits on the full answer (SampleAnswer).
 */

import Link from 'next/link';
import type { NeighbourQuestion, QuestionNeighbours } from '@/lib/related-questions';

function PagerLink({
  question,
  direction,
}: {
  question: NeighbourQuestion;
  direction: 'prev' | 'next';
}) {
  return (
    <Link
      href={`/questions/${question.id}`}
      prefetch
      rel={direction}
      className={`flex-1 rounded-xl border bg-background px-4 py-3.5 hover:shadow-md transition-shadow ${
        direction === 'next' ? 'text-right' : ''
      }`}
    >
      <span className="block text-xs text-muted-foreground mb-1">
        {direction === 'prev' ? '← Previous question' : 'Next question →'}
      </span>
      <span className="block font-heading font-semibold text-sm leading-normal">{question.question_text}</span>
    </Link>
  );
}

export default function QuestionPager({ prev, next }: QuestionNeighbours) {
  if (!prev && !next) return null;

  return (
    <nav aria-label="Previous and next question" className="flex flex-col sm:flex-row gap-3 pt-6 border-t">
      {prev ? <PagerLink question={prev} direction="prev" /> : <span aria-hidden="true" className="flex-1" />}
      {next ? <PagerLink question={next} direction="next" /> : <span aria-hidden="true" className="flex-1" />}
    </nav>
  );
}
