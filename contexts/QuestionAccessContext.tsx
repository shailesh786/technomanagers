'use client';

/**
 * Manages the free-view gate — tracks how many questions an unauthenticated
 * user has viewed before prompting sign-in.
 */

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';

interface QuestionAccessContextType {
  /** Number of question detail pages viewed this session (unauthenticated only) */
  viewedCount: number;
  /** Whether the user can view a new question detail / answer */
  canView: boolean;
  /** Record that a question was viewed. Returns true if allowed, false if gated. */
  recordView: (questionId: string) => boolean;
  /** Whether the sign-in gate modal is open */
  gateOpen: boolean;
  setGateOpen: (open: boolean) => void;
  /** Open the gate, recording what the visitor was trying to do. */
  openGate: (reason: GateReason) => void;
  /** Max free views for non-signed-in users */
  maxFreeViews: number;
  /** Whether the user has exhausted free views (only relevant when not signed in) */
  isExhausted: boolean;
  /**
   * Whether this question is one of the free views already used this session.
   * Lock checks must be `isExhausted && !isViewed(id)` — an already-viewed
   * question keeps its answer readable, so visitors truly get MAX_FREE_VIEWS
   * answers (the gate fires on the next distinct question).
   */
  isViewed: (questionId: string) => boolean;
}

/** What an anonymous visitor tried to do when the sign-in gate came up. */
export type GateReason = 'free_limit' | 'answer_locked' | 'like' | 'save' | 'comment' | 'comment_like' | 'comment_reply';

const QuestionAccessContext = createContext<QuestionAccessContextType | null>(null);

const MAX_FREE_VIEWS = 2;

export function QuestionAccessProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [viewedIds, setViewedIds] = useState<Set<string>>(new Set());
  const [gateOpen, setGateOpen] = useState(false);

  const viewedCount = viewedIds.size;
  const isExhausted = !user && viewedCount >= MAX_FREE_VIEWS;
  const canView = !!user || viewedCount < MAX_FREE_VIEWS;

  const openGate = useCallback(
    (reason: GateReason) => {
      track('signin_gate_shown', { reason, surface: 'modal', viewed_count: viewedIds.size });
      setGateOpen(true);
    },
    [viewedIds],
  );

  const recordView = useCallback(
    (questionId: string) => {
      if (user) return true;
      if (viewedIds.has(questionId)) return true;
      if (viewedIds.size >= MAX_FREE_VIEWS) {
        openGate('free_limit');
        return false;
      }
      setViewedIds((prev) => new Set(prev).add(questionId));
      return true;
    },
    [user, viewedIds, openGate],
  );

  const isViewed = useCallback((questionId: string) => viewedIds.has(questionId), [viewedIds]);

  const value = useMemo(
    () => ({
      viewedCount,
      canView,
      recordView,
      gateOpen,
      setGateOpen,
      openGate,
      maxFreeViews: MAX_FREE_VIEWS,
      isExhausted,
      isViewed,
    }),
    [viewedCount, canView, recordView, gateOpen, setGateOpen, openGate, isExhausted, isViewed],
  );

  return (
    <QuestionAccessContext.Provider value={value}>
      {children}
    </QuestionAccessContext.Provider>
  );
}

export function useQuestionAccess() {
  const ctx = useContext(QuestionAccessContext);
  if (!ctx) throw new Error('useQuestionAccess must be used within QuestionAccessProvider');
  return ctx;
}
