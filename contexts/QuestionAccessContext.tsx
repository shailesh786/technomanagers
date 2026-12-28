'use client';

/**
 * The free-answer gate.
 *
 * Every question page, and the opening of every sample answer, is open to
 * everyone. Reading an answer in full is free for the first MAX_FREE_ANSWERS
 * questions; after that an anonymous visitor is asked to sign in, on the page,
 * with no redirect. Signed-in users are never gated.
 *
 * The ids of the answers opened are kept in localStorage, so the count
 * survives a reload or a return visit. They are question ids only — nothing
 * about the visitor, and not an auth token.
 */

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { track } from '@/lib/analytics';

interface QuestionAccessContextType {
  /** Full answers this anonymous visitor has opened in this browser. */
  openedCount: number;
  /** Full answers an anonymous visitor may open before the sign-in gate. */
  maxFreeAnswers: number;
  /**
   * True when an anonymous visitor has used the free answers and this is not
   * one of them. An answer already opened stays readable, so visitors truly
   * get MAX_FREE_ANSWERS answers (the gate fires on the next distinct one).
   */
  isAnswerLocked: (questionId: string) => boolean;
  /** Count a full read. Does nothing for signed-in users and repeat reads. */
  recordAnswerOpened: (questionId: string) => void;
  /** Whether the sign-in gate modal is open */
  gateOpen: boolean;
  setGateOpen: (open: boolean) => void;
  /** Open the gate, recording what the visitor was trying to do. */
  openGate: (reason: GateReason) => void;
}

/** What an anonymous visitor tried to do when the sign-in gate came up. */
export type GateReason = 'answer_locked' | 'like' | 'save' | 'comment' | 'comment_like' | 'comment_reply';

const QuestionAccessContext = createContext<QuestionAccessContextType | null>(null);

const MAX_FREE_ANSWERS = 2;

export const FREE_ANSWERS_KEY = 'tm-free-answers';

function readStoredIds(): string[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(FREE_ANSWERS_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    // No storage, or a value we did not write: start from zero.
    return [];
  }
}

function writeStoredIds(ids: Iterable<string>) {
  try {
    window.localStorage.setItem(FREE_ANSWERS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Storage blocked (private mode, quota): the count lasts for this page load only.
  }
}

export function QuestionAccessProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const [openedIds, setOpenedIds] = useState<Set<string>>(new Set());
  const [gateOpen, setGateOpen] = useState(false);

  // Read after mount, never during render: the server has no localStorage, and
  // the first client render has to match the server's.
  useEffect(() => {
    const stored = readStoredIds();
    if (stored.length) setOpenedIds((prev) => new Set([...stored, ...prev]));
  }, []);

  const openedCount = openedIds.size;

  const openGate = useCallback(
    (reason: GateReason) => {
      track('signin_gate_shown', { reason, surface: 'modal', viewed_count: openedIds.size });
      setGateOpen(true);
    },
    [openedIds],
  );

  // While the session is still resolving nobody is locked, so a signed-in
  // reader never sees the sign-in wording flash on load.
  const isAnswerLocked = useCallback(
    (questionId: string) =>
      !isLoading && !user && !openedIds.has(questionId) && openedIds.size >= MAX_FREE_ANSWERS,
    [isLoading, user, openedIds],
  );

  const recordAnswerOpened = useCallback(
    (questionId: string) => {
      if (user || openedIds.has(questionId)) return;
      // Merge with what is stored now, so a second tab's reads are not lost.
      const next = new Set([...readStoredIds(), ...openedIds, questionId]);
      writeStoredIds(next);
      setOpenedIds(next);
    },
    [user, openedIds],
  );

  const value = useMemo(
    () => ({
      openedCount,
      maxFreeAnswers: MAX_FREE_ANSWERS,
      isAnswerLocked,
      recordAnswerOpened,
      gateOpen,
      setGateOpen,
      openGate,
    }),
    [openedCount, isAnswerLocked, recordAnswerOpened, gateOpen, setGateOpen, openGate],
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
