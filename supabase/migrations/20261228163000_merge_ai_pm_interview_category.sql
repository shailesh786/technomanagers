-- Merge the "AI PM Interview" category into "Artificial Intelligence".
--
-- Both names covered the same questions: every "Artificial Intelligence"
-- question is a Product Management one, but only 2 of the 30 also carried
-- "AI PM Interview", so that menu item opened a nearly empty page.
-- next.config.mjs redirects the old category URL to the merged one.
--
-- Covers drafts too. A question tagged only "AI PM Interview" gets
-- "Artificial Intelligence" in its place, so none loses its topic.
-- Safe to re-run: the WHERE clauses match nothing the second time.

BEGIN;

UPDATE public.questions
SET category = CASE
  WHEN 'Artificial Intelligence' = ANY (category)
    THEN array_remove(category, 'AI PM Interview')
  ELSE array_replace(category, 'AI PM Interview', 'Artificial Intelligence')
END
WHERE 'AI PM Interview' = ANY (category);

-- Hidden rather than deleted, so it can be switched back on from
-- Admin → Categories.
UPDATE public.categories
SET is_active = false
WHERE name = 'AI PM Interview' AND is_active IS DISTINCT FROM false;

COMMIT;

-- Check: expect 0 and 30 (as of 28 Dec 2026).
SELECT
  count(*) FILTER (WHERE 'AI PM Interview' = ANY (category)) AS ai_pm_interview_left,
  count(*) FILTER (WHERE 'Artificial Intelligence' = ANY (category) AND status = 'published') AS ai_published
FROM public.questions;
