import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  user: { id: 'u1' } as { id: string } | null,
  isAdmin: true,
  shown: vi.fn(),
  fresh: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: h.revalidatePath, revalidateTag: h.revalidateTag }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.user }, error: null }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { is_admin: h.isAdmin } }) }) }) }),
  }),
}));
vi.mock('@/lib/hub-data', () => ({ NAV_HUBS_TAG: 'nav-hubs', getNavHubs: h.shown, loadHubTaxonomy: h.fresh }));

import { POST } from '@/app/api/revalidate/questions/route';
import { buildHubTaxonomy, toNavHubs } from '@/lib/hubs';

const ID = 'd3b9042d-7a8f-4b93-b126-c312830de435';
const rows = [{ role: 'PM', category: ['AI'], company: ['Google'] }];
const post = (body?: unknown) =>
  POST(new Request('http://x/api', { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }));
const paths = () => h.revalidatePath.mock.calls.map(([p]) => p);
const tags = () => h.revalidateTag.mock.calls.map(([t]) => t);

beforeEach(() => {
  vi.clearAllMocks();
  h.user = { id: 'u1' };
  h.isAdmin = true;
  h.fresh.mockResolvedValue(buildHubTaxonomy(rows));
  h.shown.mockResolvedValue(toNavHubs(buildHubTaxonomy(rows)));
});

describe('POST /api/revalidate/questions', () => {
  it('flushes the edited question and the lists, and leaves the other question pages and the menu cached', async () => {
    expect((await post({ id: ID, unpublished: false })).status).toBe(200);
    expect(paths()).toEqual([
      `/questions/${ID}`,
      '/questions/company/[slug]',
      '/questions/category/[slug]',
      '/questions/role/[slug]',
    ]);
    expect(tags()).toEqual(['questions']);
  });

  it('flushes every question page when the question was taken down', async () => {
    await post({ id: ID, unpublished: true });
    expect(paths()).toContain('/questions/[id]');
  });

  it.each([undefined, {}, { id: 'not-a-uuid' }, { id: 7 }])('flushes everything without a usable id (%j)', async (body) => {
    await post(body);
    expect(paths()).toContain('/questions/[id]');
    expect(tags()).toEqual(['questions', 'nav-hubs']);
  });

  it('flushes the menu when one of its links vanished', async () => {
    h.fresh.mockResolvedValue(buildHubTaxonomy([{ role: 'PM', category: [], company: ['Google'] }]));
    await post({ id: ID });
    expect(tags()).toEqual(['questions', 'nav-hubs']);
  });

  it('flushes the menu when the comparison fails', async () => {
    h.fresh.mockRejectedValue(new Error('db down'));
    await post({ id: ID });
    expect(tags()).toContain('nav-hubs');
  });

  it('refuses signed-out visitors and non-admins without flushing', async () => {
    h.isAdmin = false;
    expect((await post({ id: ID })).status).toBe(403);
    h.user = null;
    expect((await post({ id: ID })).status).toBe(401);
    expect(h.revalidateTag).not.toHaveBeenCalled();
    expect(h.revalidatePath).not.toHaveBeenCalled();
  });
});
