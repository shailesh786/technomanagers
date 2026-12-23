import { useQuery } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { MyCertificate } from '@/lib/certificates';

/** The signed-in person's certificates; the database matches on login email. */
export function useMyCertificates(userId: string | undefined) {
  return useQuery({
    queryKey: ['my-certificates', userId],
    enabled: !!userId,
    queryFn: async () => {
      // Not in the generated Database types yet.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (createSupabaseBrowserClient() as any).rpc('get_my_certificates');
      if (error) throw error;
      return (data ?? []) as MyCertificate[];
    },
  });
}
