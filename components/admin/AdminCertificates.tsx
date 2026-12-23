'use client';

/**
 * Admin → Certificates. Paste rows from the register sheet, then upload the
 * PDFs; each member then sees a download on /profile when signed in with the
 * email here. Writes go through RLS (admins only) and a private bucket.
 */
import { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Eye, Loader2, Pencil, Search, Trash2, Upload } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  CERTIFICATE_BUCKET, matchCertificateFile, parseCertificateSheet, type CertificateRow,
} from '@/lib/certificates';

// cohort_certificates is not in the generated Database types yet.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const supabase = createSupabaseBrowserClient() as any;
const QUERY_KEY = ['admin-certificates'];

export default function AdminCertificates() {
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string; email: string } | null>(null);
  const [deleting, setDeleting] = useState<CertificateRow | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  const { data: rows, isLoading, error } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cohort_certificates')
        .select('id, certificate_id, recipient_name, email, cohort, completion_date, file_path')
        .order('certificate_id');
      if (error) throw error;
      return data as CertificateRow[];
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: QUERY_KEY });
  const onError = (e: Error) => toast.error(e.message);
  const parsed = useMemo(() => parseCertificateSheet(pasted), [pasted]);

  const importRows = useMutation({
    mutationFn: async () => {
      // file_path is left out, so re-importing never detaches a PDF.
      const { error } = await supabase
        .from('cohort_certificates')
        .upsert(parsed.rows, { onConflict: 'certificate_id' });
      if (error) throw error;
      return parsed.rows.length;
    },
    onSuccess: (n: number) => {
      toast.success(`${n} certificates saved`);
      setImportOpen(false);
      setPasted('');
      refresh();
    },
    onError,
  });

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const failed: string[] = [];
      const matched = new Map<string, { row: CertificateRow; file: File }>();
      for (const file of files) {
        const row = matchCertificateFile(file.name, rows ?? []);
        if (!row) failed.push(`${file.name}: no matching person, so it was not uploaded`);
        else if (matched.has(row.id)) failed.push(`${file.name}: another file already matched ${row.recipient_name}`);
        else matched.set(row.id, { row, file });
      }
      let done = 0;
      for (const { row, file } of Array.from(matched.values())) {
        const path = `${row.certificate_id}.pdf`;
        const { error: uploadError } = await supabase.storage
          .from(CERTIFICATE_BUCKET)
          .upload(path, file, { upsert: true, contentType: 'application/pdf' });
        const { error: saveError } = uploadError
          ? { error: uploadError }
          : await supabase.from('cohort_certificates').update({ file_path: path }).eq('id', row.id);
        if (saveError) failed.push(`${file.name}: ${saveError.message}`);
        else done += 1;
      }
      return { done, failed };
    },
    onSuccess: ({ done, failed }) => {
      setProblems(failed);
      if (done) toast.success(`${done} PDFs uploaded`);
      if (failed.length) toast.error(`${failed.length} files need attention`);
      refresh();
    },
    onError,
  });

  const saveEmail = useMutation({
    mutationFn: async ({ id, email }: { id: string; email: string }) => {
      const { error } = await supabase
        .from('cohort_certificates')
        .update({ email: email.trim().toLowerCase() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Email updated'); setEditing(null); refresh(); },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (row: CertificateRow) => {
      // File first: if this fails the row stays, so nothing is orphaned.
      if (row.file_path) {
        const { error } = await supabase.storage.from(CERTIFICATE_BUCKET).remove([row.file_path]);
        if (error) throw error;
      }
      const { error } = await supabase.from('cohort_certificates').delete().eq('id', row.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Certificate removed'); setDeleting(null); refresh(); },
    onError,
  });

  const preview = async (row: CertificateRow) => {
    const tab = window.open('', '_blank'); // opened now so it isn't blocked as a pop-up
    const { data, error } = await supabase.storage.from(CERTIFICATE_BUCKET).createSignedUrl(row.file_path, 60);
    if (error || !tab) {
      tab?.close();
      toast.error(error?.message ?? 'Allow pop-ups to preview');
      return;
    }
    tab.opener = null;
    tab.location.href = data.signedUrl;
  };

  const q = search.trim().toLowerCase();
  const visible = (rows ?? []).filter(
    (r) => !q || [r.recipient_name, r.email, r.certificate_id].some((v) => v.toLowerCase().includes(q)),
  );
  const ready = (rows ?? []).filter((r) => r.file_path).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-bold text-xl">Certificates ({rows?.length ?? 0})</h2>
          <p className="text-sm text-muted-foreground">
            {ready} ready to download. Members see theirs on their profile when signed in with the email below.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>Import from sheet</Button>
          <Button size="sm" className="gap-1.5" disabled={!rows?.length || upload.isPending} onClick={() => fileInput.current?.click()}>
            {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {upload.isPending ? 'Uploading…' : 'Upload PDFs'}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf"
            multiple
            hidden
            aria-label="Certificate PDFs"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (files.length) upload.mutate(files);
            }}
          />
        </div>
      </div>

      {problems.length > 0 && (
        <ul role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm space-y-1">
          {problems.map((p) => <li key={p}>{p}</li>)}
        </ul>
      )}

      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9 h-9" placeholder="Search name, email or ID" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {error ? (
        <p className="text-sm text-destructive">Couldn&apos;t load certificates: {(error as Error).message}</p>
      ) : isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="relative border rounded-lg overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="p-3 font-medium">Name</th>
                <th className="p-3 font-medium">Login email</th>
                <th className="p-3 font-medium">PDF</th>
                <th className="p-3 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No certificates found</td></tr>
              ) : visible.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="p-3">
                    {r.recipient_name}
                    <div className="text-xs text-muted-foreground whitespace-nowrap">{r.certificate_id}</div>
                  </td>
                  <td className="p-3">{r.email}</td>
                  <td className="p-3">{r.file_path ? 'Uploaded' : <span className="text-destructive">Missing</span>}</td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      {r.file_path && (
                        <Button size="icon" variant="ghost" aria-label={`Preview ${r.recipient_name}`} onClick={() => preview(r)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" aria-label={`Change email for ${r.recipient_name}`} onClick={() => setEditing({ id: r.id, name: r.recipient_name, email: r.email })}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" aria-label={`Remove ${r.recipient_name}`} onClick={() => setDeleting(r)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import from sheet</DialogTitle>
            <DialogDescription>
              In the register tab, copy the header row and every person below it, then paste here. Existing certificates are updated.
            </DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Rows from the sheet" rows={8} value={pasted} onChange={(e) => setPasted(e.target.value)} />
          {pasted.trim() && (
            <div className="text-sm space-y-1 max-h-40 overflow-auto">
              <p>{parsed.rows.length} rows ready</p>
              {parsed.errors.map((e) => <p key={e} className="text-destructive">{e}</p>)}
            </div>
          )}
          <DialogFooter>
            <Button disabled={!parsed.rows.length || parsed.errors.length > 0 || importRows.isPending} onClick={() => importRows.mutate()}>
              Save {parsed.rows.length || ''} certificates
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change email</DialogTitle>
            <DialogDescription>The Google account {editing?.name} signs in with. The old email loses access.</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); if (editing) saveEmail.mutate(editing); }} className="space-y-4">
            <Input type="email" required aria-label="Login email" value={editing?.email ?? ''} onChange={(e) => editing && setEditing({ ...editing, email: e.target.value })} />
            <DialogFooter><Button type="submit" disabled={saveEmail.isPending}>Save email</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {deleting?.recipient_name}&apos;s certificate?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the row and the uploaded PDF from the site. The sheet and your Drive copy are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && remove.mutate(deleting)}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
