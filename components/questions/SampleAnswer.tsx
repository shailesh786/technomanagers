'use client';

/**
 * components/questions/SampleAnswer.tsx — the sample answer on a question page.
 *
 * The whole answer is always in the HTML: crawlers read it, and
 * `.question-answer` is the paywall selector in the route's JSON-LD. Visitors
 * see its opening lines, clipped with a fade, and one button that opens the
 * rest in place. Opening the rest is what the free-answer gate counts
 * (contexts/QuestionAccessContext.tsx): past the free answers an anonymous
 * visitor gets the sign-in modal here, on the page, and the opening stays
 * readable. An answer too short to preview is simply shown whole.
 *
 * The text is typeset from lib/answer-format.ts (step headings, lists, bold
 * labels). It is never rendered as HTML.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useQuestionAccess } from '@/contexts/QuestionAccessContext';
import { track } from '@/lib/analytics';
import { ANSWER_PREVIEW_MIN_WORDS, answerStats, parseAnswer, splitLabel, type AnswerBlock } from '@/lib/answer-format';
import { cn } from '@/lib/utils';

/**
 * The answer a visitor asked to read when the sign-in gate came up. Kept for
 * the tab (sessionStorage survives the Google round trip) so the page they
 * come back to opens it without a second click.
 */
export const ANSWER_AFTER_SIGN_IN_KEY = 'tm-answer-after-signin';

function rememberAnswer(questionId: string) {
  try {
    window.sessionStorage.setItem(ANSWER_AFTER_SIGN_IN_KEY, questionId);
  } catch {
    // No sessionStorage: they press the button again after signing in.
  }
}

function takeRememberedAnswer(questionId: string): boolean {
  try {
    if (window.sessionStorage.getItem(ANSWER_AFTER_SIGN_IN_KEY) !== questionId) return false;
    window.sessionStorage.removeItem(ANSWER_AFTER_SIGN_IN_KEY);
    return true;
  } catch {
    return false;
  }
}

function Labelled({ text }: { text: string }) {
  const parts = splitLabel(text);
  if (!parts) return <>{text}</>;
  return (
    <>
      <strong className="font-semibold text-foreground">{parts.label}:</strong> {parts.rest}
    </>
  );
}

function AnswerBlocks({ blocks }: { blocks: AnswerBlock[] }) {
  return (
    <>
      {blocks.map((block, index) => {
        // The source's own blank lines decide what belongs together.
        const gap = index === 0 ? '' : block.type === 'heading' ? 'mt-7' : block.spaced ? 'mt-4' : 'mt-2';

        if (block.type === 'heading') {
          return (
            <h3 key={index} className={cn(gap, 'font-heading text-[17px] font-bold leading-snug text-foreground')}>
              {block.step !== undefined && <span className="text-secondary">Step {block.step}. </span>}
              {block.text}
            </h3>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <p key={index} className={cn(gap, block.lead && 'font-medium text-foreground')}>
              <Labelled text={block.text} />
            </p>
          );
        }

        const List = block.ordered ? 'ol' : 'ul';
        return (
          <List
            key={index}
            start={block.ordered && block.start !== 1 ? block.start : undefined}
            className={cn(gap, 'space-y-1.5 pl-5 marker:text-muted-foreground', block.ordered ? 'list-decimal' : 'list-disc')}
          >
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex} className="pl-1">
                <Labelled text={item.text} />
                {item.children.length > 0 && (
                  <ul className="mt-1.5 list-[circle] space-y-1 pl-5">
                    {item.children.map((child, childIndex) => (
                      <li key={childIndex} className="pl-1">
                        <Labelled text={child} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </List>
        );
      })}
    </>
  );
}

interface Props {
  questionId: string;
  answer: string;
}

export default function SampleAnswer({ questionId, answer }: Props) {
  const { user } = useAuth();
  const { isAnswerLocked, recordAnswerOpened, openGate, maxFreeAnswers } = useQuestionAccess();
  const blocks = useMemo(() => parseAnswer(answer), [answer]);
  const { words, minutes } = useMemo(() => answerStats(answer), [answer]);
  const [expanded, setExpanded] = useState(false);
  const boxRef = useRef<HTMLElement>(null);

  const collapsible = words > ANSWER_PREVIEW_MIN_WORDS;
  const open = !collapsible || expanded;
  const locked = !open && isAnswerLocked(questionId);

  const reveal = (signedIn: boolean) => {
    recordAnswerOpened(questionId);
    track('answer_revealed', { question_id: questionId, signed_in: signedIn });
    setExpanded(true);
  };

  // Back from Google after pressing "read" on a locked answer: open it.
  const userId = user?.id;
  useEffect(() => {
    if (!userId || !collapsible) return;
    if (takeRememberedAnswer(questionId)) reveal(true);
  }, [userId, questionId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggle = () => {
    if (expanded) {
      setExpanded(false);
      // The page just got shorter: bring the answer back if it is now above the screen.
      requestAnimationFrame(() => boxRef.current?.scrollIntoView?.({ block: 'nearest' }));
      return;
    }
    if (isAnswerLocked(questionId)) {
      rememberAnswer(questionId);
      openGate('answer_locked');
      return;
    }
    reveal(Boolean(user));
  };

  return (
    <section ref={boxRef} aria-labelledby="sample-answer-heading" className="scroll-mt-20 rounded-xl border">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 pt-4 md:px-5">
        <h2 id="sample-answer-heading" className="font-heading text-base font-semibold">
          Sample answer
        </h2>
        <p className="text-xs text-muted-foreground">
          {words} words · {minutes} min read
        </p>
      </div>

      <div className="relative">
        <div
          id="sample-answer"
          className={cn(
            'question-answer scroll-mt-20 px-4 pb-4 pt-3 leading-7 text-foreground/90 md:px-5',
            !open && 'max-h-56 overflow-hidden',
          )}
        >
          <AnswerBlocks blocks={blocks} />
        </div>
        {!open && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent"
          />
        )}
      </div>

      {collapsible && (
        <div className="px-4 pb-4 md:px-5">
          {expanded ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleToggle}
              aria-expanded="true"
              aria-controls="sample-answer"
              className="-ml-3 gap-1.5 text-muted-foreground"
            >
              <ChevronUp className="h-4 w-4" />
              Show less
            </Button>
          ) : (
            <>
              <Button
                onClick={handleToggle}
                aria-expanded="false"
                aria-controls="sample-answer"
                className="w-full gap-2 sm:w-auto"
              >
                {locked && <Lock className="h-4 w-4" />}
                {locked ? 'Sign in to read the full answer' : 'Read the full answer'}
                {!locked && <ChevronDown className="h-4 w-4" />}
              </Button>
              {locked && (
                <p className="mt-2 text-xs text-muted-foreground">
                  You have read your {maxFreeAnswers} free answers. Sign in with Google to read every answer.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
