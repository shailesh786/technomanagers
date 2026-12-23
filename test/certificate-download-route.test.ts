import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), sign: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: h.getUser }, rpc: h.rpc, storage: { from: () => ({ createSignedUrl: h.sign }) },
  }),
}));
import { GET } from '@/app/api/certificates/[id]/route';

const mine = { id: 'mine', certificate_id: 'X', recipient_name: 'Asha Rao', cohort: 'Cohort 02', completion_date: null, file_path: 'X.pdf' };
const get = (id: string) => GET(new Request(`http://localhost/api/certificates/${id}`), { params: { id } });

beforeEach(() => {
  h.getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
  h.rpc.mockResolvedValue({ data: [mine], error: null });
  h.sign.mockReset().mockResolvedValue({ data: { signedUrl: 'https://files.example/signed' }, error: null });
});

describe('GET /api/certificates/[id]', () => {
  it('sends signed-out visitors to sign in', async () => {
    h.getUser.mockResolvedValue({ data: { user: null } });
    const res = await get('mine');
    expect(res.headers.get('location')).toBe('http://localhost/auth?next=/profile');
    expect(h.sign).not.toHaveBeenCalled();
  });
  it('redirects the owner to a one-minute, uncached link', async () => {
    const res = await get('mine');
    expect(res.headers.get('location')).toBe('https://files.example/signed');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(h.sign).toHaveBeenCalledWith('X.pdf', 60, { download: 'Technomanagers-Certificate-Cohort-02-Asha-Rao.pdf' });
  });
  it("404s for someone else's certificate without signing anything", async () => {
    expect((await get('theirs')).status).toBe(404);
    expect(h.sign).not.toHaveBeenCalled();
  });
  it('fails closed when the lookup errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    h.rpc.mockResolvedValue({ data: null, error: { message: 'down' } });
    expect((await get('mine')).status).toBe(500);
    expect(h.sign).not.toHaveBeenCalled();
  });
});
