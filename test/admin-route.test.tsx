import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  replace: vi.fn(),
  router: null as unknown,
  profile: null as unknown,
  user: null as unknown,
  resolveProfile: null as null | (() => void),
  emit: null as null | ((event: string) => void),
}));
h.router = { replace: h.replace };

vi.mock('next/navigation', () => ({ useRouter: () => h.router }));
vi.mock('next/dynamic', () => ({ default: () => () => <div>ADMIN PANEL</div> }));
vi.mock('@/lib/analytics', () => ({ markSignInStarted: vi.fn() }));
vi.mock('@/lib/supabase/client', () => {
  const query = {
    select: () => query,
    eq: () => query,
    single: () => new Promise((resolve) => { h.resolveProfile = () => resolve({ data: h.profile }); }),
  };
  const client = {
    from: () => query,
    auth: {
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        h.emit = (e) => cb(e, h.user ? { user: h.user } : null);
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
  };
  return { createSupabaseBrowserClient: () => client };
});

import AdminRoute from '@/app/admin/[[...slug]]/page';
import { AuthProvider } from '@/contexts/AuthContext';

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 5)); });
const start = async () => {
  render(<AuthProvider><AdminRoute /></AuthProvider>);
  await act(async () => { h.emit!('INITIAL_SESSION'); });
  await tick();
};

beforeEach(() => {
  h.replace.mockClear();
  h.resolveProfile = null;
  h.user = { id: 'u1' };
});

describe('/admin opened directly', () => {
  it('waits for the profile, then shows the panel to an admin', async () => {
    h.profile = { id: 'u1', is_admin: true };
    await start();
    expect(h.replace).not.toHaveBeenCalled();
    expect(screen.queryByText('ADMIN PANEL')).toBeNull();
    await act(async () => { h.resolveProfile!(); });
    expect(screen.getByText('ADMIN PANEL')).toBeTruthy();
    expect(h.replace).not.toHaveBeenCalled();
  });

  it('keeps the panel mounted through a token refresh', async () => {
    h.profile = { id: 'u1', is_admin: true };
    await start();
    await act(async () => { h.resolveProfile!(); });
    await act(async () => { h.emit!('TOKEN_REFRESHED'); });
    await tick();
    expect(screen.getByText('ADMIN PANEL')).toBeTruthy();
  });

  it.each([['a member', { id: 'u1', is_admin: false }], ['a failed profile lookup', null]])(
    'sends %s home without showing the panel',
    async (_label, profile) => {
      h.profile = profile;
      await start();
      await act(async () => { h.resolveProfile!(); });
      expect(h.replace).toHaveBeenCalledWith('/');
      expect(screen.queryByText('ADMIN PANEL')).toBeNull();
    },
  );

  it('sends signed-out visitors home', async () => {
    h.user = null;
    await start();
    expect(h.replace).toHaveBeenCalledWith('/');
  });
});
