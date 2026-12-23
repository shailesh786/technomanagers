import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock('@/hooks/useMyCertificates', () => ({ useMyCertificates: () => ({ data: h.data }) }));
import MyCertificates from '@/components/profile/MyCertificates';

it('shows nothing to people without a certificate', () => {
  for (const data of [undefined, []]) {
    h.data = data;
    const { container } = render(<MyCertificates userId="u1" />);
    expect(container.innerHTML).toBe('');
  }
});

it('links to the checked download route, not to the file', () => {
  h.data = [{ id: 'c1', certificate_id: 'TM-1', recipient_name: 'Asha Rao', cohort: 'Cohort 02', completion_date: '2026-12-20', file_path: 'TM-1.pdf' }];
  render(<MyCertificates userId="u1" />);
  expect(screen.getByText(/Completed 20 December 2026/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /download pdf/i }).getAttribute('href')).toBe('/api/certificates/c1');
});
