import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { NAV_HUBS_TAG, getNavHubs, loadHubTaxonomy } from '@/lib/hub-data';
import { sameNavLinks, toNavHubs } from '@/lib/hubs';

/**
 * POST /api/revalidate/questions   body: { id, unpublished } (optional)
 *
 * Shows a question edit straight away: flushes the 'questions' tag (homepage,
 * /questions, facets), the hub pages, and the edited question's own page.
 *
 * With an `id`, the OTHER question pages stay cached. A flushed page makes its
 * next visitor wait for a full render (~0.8 s, against ~0.1 s cached), so
 * flushing all of them on every save made the whole question bank slow to
 * open. They refresh themselves through their 60-second ISR window, which
 * serves the cached copy while it rebuilds.
 *
 * Every question page is still flushed when the question was just taken down
 * (`unpublished`), since others may link to it, or when no id is sent.
 *
 * The navbar menu is on every page, so its tag is flushed only when a menu
 * link appeared or vanished.
 *
 * Only callable by authenticated admins (profiles.is_admin = true).
 */

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function menuLinksChanged(): Promise<boolean> {
  try {
    const [shown, fresh] = await Promise.all([getNavHubs(), loadHubTaxonomy()]);
    return !sameNavLinks(shown, toNavHubs(fresh));
  } catch {
    // Unknown: flush, as a slow page beats a dead menu link.
    return true;
  }
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .single();

  if (!profile?.is_admin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === 'string' && UUID_PATTERN.test(body.id) ? body.id : null;
  const onlyThisQuestion = id !== null && body.unpublished !== true;
  // Read before the flush below, while the cache still holds the menu shown now.
  const flushMenu = !id || (await menuLinksChanged());

  revalidateTag('questions');
  // Detail pages are plain time-based ISR (no cache tag), so they are purged
  // by path. 'page' covers every id under the dynamic segment.
  if (onlyThisQuestion) revalidatePath(`/questions/${id}`);
  else revalidatePath('/questions/[id]', 'page');
  revalidatePath('/questions/company/[slug]', 'page');
  revalidatePath('/questions/category/[slug]', 'page');
  revalidatePath('/questions/role/[slug]', 'page');
  if (flushMenu) revalidateTag(NAV_HUBS_TAG);

  return NextResponse.json({ revalidated: true, onlyThisQuestion, flushMenu });
}
