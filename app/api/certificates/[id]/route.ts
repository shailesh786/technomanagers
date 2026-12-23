import { NextResponse } from 'next/server';
import { CERTIFICATE_BUCKET, certificateDownloadName, type MyCertificate } from '@/lib/certificates';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * GET /api/certificates/:id — downloads the signed-in person's certificate.
 *
 * Runs as that person, never the service role: get_my_certificates() returns
 * only rows matching their login email, and the bucket's own policy checks it
 * again. Somebody else's id gives the same 404 as one that doesn't exist.
 * The redirect target is a signed link that expires after a minute.
 */
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL('/auth?next=/profile', req.url), { headers: NO_STORE });
  }

  // Not in the generated Database types yet.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc('get_my_certificates');
  if (error) {
    console.error('Certificate lookup failed:', error.message);
    return NextResponse.json({ error: 'Please try again' }, { status: 500, headers: NO_STORE });
  }
  const certificate = (data as MyCertificate[]).find((c) => c.id === params.id);
  if (!certificate) {
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(CERTIFICATE_BUCKET)
    .createSignedUrl(certificate.file_path, 60, { download: certificateDownloadName(certificate) });
  if (signError || !signed) {
    console.error('Certificate link failed:', signError?.message);
    return NextResponse.json({ error: 'Please try again' }, { status: 500, headers: NO_STORE });
  }
  return NextResponse.redirect(signed.signedUrl, { headers: NO_STORE });
}
