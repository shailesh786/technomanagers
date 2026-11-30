/**
 * The upcoming cohort's start date, shared by the cohort page copy
 * (components/cohort/CohortPage.tsx), the site-wide announcement bar and the
 * Course JSON-LD (app/cohort/page.tsx) so the visible date and the structured
 * data never disagree. Update both values together when the next cohort opens.
 */

/** ISO date (YYYY-MM-DD) — CourseInstance.startDate and <time dateTime>. */
export const NEXT_COHORT_START_ISO = '2027-01-09';

/** Human label for the same date. 9 Jan 2027 is a Saturday. */
export const NEXT_COHORT_START_LABEL = 'Sat, 9 Jan 2027';

/** Shorter form for tight pills (hero badge, announcement bar). */
export const NEXT_COHORT_START_SHORT = '9 Jan 2027';
