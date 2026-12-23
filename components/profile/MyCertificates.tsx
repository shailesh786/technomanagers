'use client';

/**
 * Certificate download on /profile. Renders nothing unless the signed-in
 * person has a certificate, so other members never see the option.
 */
import { format, parseISO } from 'date-fns';
import { Award, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMyCertificates } from '@/hooks/useMyCertificates';

export default function MyCertificates({ userId }: { userId: string }) {
  const { data: certificates = [] } = useMyCertificates(userId);
  if (certificates.length === 0) return null;

  return (
    <section aria-label="Your certificates" className="mb-8 space-y-3 ph-no-capture">
      {certificates.map((c) => (
        <div key={c.id} className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 min-w-0">
            <Award className="h-5 w-5 shrink-0 text-primary mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-heading font-semibold">AI PM Builder {c.cohort} certificate</h2>
              <p className="text-sm text-muted-foreground">
                {c.recipient_name}
                {c.completion_date && ` · Completed ${format(parseISO(c.completion_date), 'd MMMM yyyy')}`}
              </p>
              <p className="text-xs text-muted-foreground mt-1 break-all">{c.certificate_id}</p>
            </div>
          </div>
          <Button asChild className="gap-1.5 shrink-0">
            {/* Plain link: the route checks the session, then redirects to the file. */}
            <a href={`/api/certificates/${c.id}`}>
              <Download className="h-4 w-4" aria-hidden="true" /> Download PDF
            </a>
          </Button>
        </div>
      ))}
    </section>
  );
}
