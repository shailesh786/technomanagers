/**
 * lib/certificates.ts — pure helpers for cohort certificates: parsing rows
 * pasted from the certificate register sheet, matching PDFs to those rows,
 * and naming the downloaded file. Access control lives in the database
 * (supabase/migrations/20261223130000_cohort_certificates.sql).
 */
export const CERTIFICATE_BUCKET = 'certificates';

export interface MyCertificate {
  id: string;
  certificate_id: string;
  recipient_name: string;
  cohort: string;
  completion_date: string | null;
  file_path: string;
}

export interface CertificateInput {
  certificate_id: string;
  recipient_name: string;
  email: string;
  cohort: string;
  completion_date: string | null;
}

export interface CertificateRow extends CertificateInput {
  id: string;
  file_path: string | null;
}

const ID_PATTERN = /^TM-[A-Z]+-C\d{2}-\d{4}-\d{3}-[A-Z0-9]{3}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "20 Dec 2026" → "2026-12-20"; null when it isn't a real date. */
export function parseSheetDate(value: string): string | null {
  const m = value.trim().match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})$/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  const date = new Date(Date.UTC(Number(m[3]), month, Number(m[1])));
  if (month < 0 || date.getUTCMonth() !== month) return null;
  return date.toISOString().slice(0, 10);
}

/** Parses cells copied from the register tab, header row included. */
export function parseCertificateSheet(text: string): { rows: CertificateInput[]; errors: string[] } {
  const lines = text.split(/\r?\n/).map((l) => l.split('\t').map((c) => c.trim()));
  const headerAt = lines.findIndex((cells) => cells.includes('Certificate ID') && cells.includes('Email'));
  if (headerAt < 0) {
    return { rows: [], errors: ['Include the header row (S.No, Certificate ID, Name on Certificate, Email…) when you copy.'] };
  }
  const header = lines[headerAt];
  const cell = (cells: string[], name: string) => cells[header.indexOf(name)] ?? '';

  const rows: CertificateInput[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const cells of lines.slice(headerAt + 1)) {
    const id = cell(cells, 'Certificate ID');
    if (!id) continue;
    const name = cell(cells, 'Name on Certificate');
    const email = cell(cells, 'Email').toLowerCase();
    const cohort = cell(cells, 'Cohort');
    const rawDate = cell(cells, 'Completion Date');
    const date = parseSheetDate(rawDate);
    if (!ID_PATTERN.test(id)) errors.push(`${id}: not a valid certificate ID`);
    else if (seen.has(id)) errors.push(`${id}: appears twice`);
    else if (!name) errors.push(`${id}: name is missing`);
    else if (!EMAIL_PATTERN.test(email)) errors.push(`${id}: email is missing or invalid`);
    else if (!cohort) errors.push(`${id}: cohort is missing`);
    else if (rawDate && !date) errors.push(`${id}: can't read the date "${rawDate}"`);
    else rows.push({ certificate_id: id, recipient_name: name, email, cohort, completion_date: date });
    seen.add(id);
  }
  return { rows, errors };
}

const simplify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Finds the certificate a PDF belongs to: by the full certificate ID in the
 * file name, else by "NNN - Full Name - …" where BOTH the serial and the name
 * agree with exactly one row. Anything less certain returns null — giving a
 * member someone else's certificate is worse than asking the admin.
 */
export function matchCertificateFile<T extends Pick<CertificateRow, 'certificate_id' | 'recipient_name'>>(
  fileName: string,
  rows: T[],
): T | null {
  const byId = rows.filter((r) => fileName.toUpperCase().includes(r.certificate_id));
  if (byId.length === 1) return byId[0];

  const m = fileName.match(/^(\d{3}) - (.+?) - /);
  if (!m) return null;
  const hits = rows.filter(
    (r) => r.certificate_id.split('-')[4] === m[1] && simplify(r.recipient_name) === simplify(m[2]),
  );
  return hits.length === 1 ? hits[0] : null;
}

export function certificateDownloadName(c: Pick<MyCertificate, 'recipient_name' | 'cohort'>): string {
  const slug = (s: string) => s.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return ['Technomanagers-Certificate', slug(c.cohort), slug(c.recipient_name)].filter(Boolean).join('-') + '.pdf';
}
