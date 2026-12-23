'use client';

import dynamic from 'next/dynamic';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const AdminPage = dynamic(() => import('@/components/admin/AdminPage'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  ),
});

export default function AdminRoute() {
  const { user, isAdmin, isLoading, isProfileLoading } = useAuth();
  const router = useRouter();
  // isAdmin is false until the profile arrives, so don't act on it before then —
  // otherwise opening /admin directly sends admins to the homepage.
  const checking = isLoading || isProfileLoading;

  useEffect(() => {
    if (!checking && (!user || !isAdmin)) {
      router.replace('/');
    }
  }, [user, isAdmin, checking, router]);

  if (checking || !user || !isAdmin) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return <AdminPage />;
}
