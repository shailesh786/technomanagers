import { describe, expect, it } from 'vitest';
import { certificateDownloadName, matchCertificateFile, parseCertificateSheet, parseSheetDate } from '@/lib/certificates';

const HEADER = 'S.No\tCertificate ID\tName on Certificate\tName as Supplied\tEmail\tProgram\tCohort\tStart Date\tCompletion Date';
const line = (id: string, name: string, email: string, date = '20 Dec 2026') =>
  `1\t${id}\t${name}\t${name}\t${email}\tAI PM Builder Cohort\tCohort 02\t\t${date}`;

describe('parseCertificateSheet', () => {
  it('reads rows by header name, skipping the title lines above', () => {
    const { rows, errors } = parseCertificateSheet(
      ['Technomanagers register', '', HEADER, line('TM-AIPM-C02-2026-001-BLC', 'Asha Rao', ' Asha@Gmail.com ')].join('\r\n'),
    );
    expect(errors).toEqual([]);
    expect(rows).toEqual([{
      certificate_id: 'TM-AIPM-C02-2026-001-BLC', recipient_name: 'Asha Rao', email: 'asha@gmail.com',
      cohort: 'Cohort 02', completion_date: '2026-12-20',
    }]);
  });

  it('asks for the header row when it is missing', () => {
    expect(parseCertificateSheet(line('TM-AIPM-C02-2026-001-BLC', 'A', 'a@b.com')).errors).toHaveLength(1);
  });

  it('reports bad IDs, missing emails, duplicates and unreadable dates', () => {
    const id = 'TM-AIPM-C02-2026-001-BLC';
    const { rows, errors } = parseCertificateSheet([
      HEADER, line('nope', 'A', 'a@b.com'), line(id, 'A', 'a@b.com'), line(id, 'A', 'a@b.com'),
      line('TM-AIPM-C02-2026-002-UHU', 'B', ''), line('TM-AIPM-C02-2026-003-KJR', 'C', 'c@b.com', '31 Feb 2026'),
    ].join('\n'));
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(4);
  });
});

it('parses sheet dates and rejects impossible ones', () => {
  expect(parseSheetDate('06 Sep 2026')).toBe('2026-09-06');
  expect(parseSheetDate('31 Feb 2026')).toBeNull();
  expect(parseSheetDate('2026-12-20')).toBeNull();
});

describe('matchCertificateFile', () => {
  const rows = [
    { certificate_id: 'TM-AIPM-C02-2026-001-BLC', recipient_name: 'Asha Rao' },
    { certificate_id: 'TM-AIPM-C02-2026-045-48A', recipient_name: 'Namandeep Singh Bisht' },
  ];
  it('matches the Drive file names on serial and name together', () => {
    expect(matchCertificateFile('001 - Asha Rao - AI Product Builder Certificate (HQ).pdf', rows)).toBe(rows[0]);
  });
  it('matches on the full certificate ID', () => {
    expect(matchCertificateFile('tm-aipm-c02-2026-045-48a.pdf', rows)).toBe(rows[1]);
  });
  it('refuses when only the serial or only the name agrees', () => {
    expect(matchCertificateFile('001 - Someone Else - Certificate.pdf', rows)).toBeNull();
    expect(matchCertificateFile('043 - Mandeep Singh - Certificate.pdf', rows)).toBeNull();
    expect(matchCertificateFile('002 - Asha Rao - Certificate.pdf', rows)).toBeNull();
  });
  it('refuses when two rows fit equally', () => {
    expect(matchCertificateFile('001 - Asha Rao - x.pdf', [rows[0], { ...rows[0], certificate_id: 'TM-AIPM-C01-2026-001-ABC' }])).toBeNull();
  });
});

it('names the download safely', () => {
  expect(certificateDownloadName({ recipient_name: 'Asha "R" Rao', cohort: 'Cohort 02' }))
    .toBe('Technomanagers-Certificate-Cohort-02-Asha-R-Rao.pdf');
});
