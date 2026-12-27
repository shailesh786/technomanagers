import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));

import HomeHero from '@/components/home/HomeHero';
import HeroPriorityBoard from '@/components/home/HeroPriorityBoard';
import { resetAnalyticsForTests, parseTrackProps } from '@/lib/analytics';
import type { HeroItem } from '@/types';

const item = (id: string, priority: number): HeroItem => ({
  id,
  priority,
  visible: true,
  kind: `KIND ${id}`,
  title: `Title ${id}`,
  subtitle: `Subtitle ${id}`,
  meta: `Meta ${id}`,
  cta_label: 'Open',
  cta_href: `/${id}`,
  tag_label: null,
  tag_color: '#1D7DE8',
  image_url: null,
  icon: 'book-open',
  surface: 'white',
  show_from: null,
  hide_after: null,
  created_at: null,
  updated_at: null,
});

describe('homepage analytics', () => {
  beforeEach(() => resetAnalyticsForTests());

  it('tags each hero CTA with which one it is', () => {
    render(<HomeHero />);
    const cta = (name: RegExp) => screen.getByRole('link', { name });
    for (const [name, value] of [
      [/join next cohort/i, 'cohort'],
      [/start course/i, 'courses'],
      [/explore questions/i, 'questions'],
    ] as const) {
      const link = cta(name);
      expect(link).toHaveAttribute('data-track', 'home_cta_click');
      expect(parseTrackProps(link.getAttribute('data-track-props'))).toEqual({ cta: value });
    }
  });

  it('marks the hero board for the section-view report', () => {
    const { container } = render(<HeroPriorityBoard items={[item('a', 1), item('b', 2)]} />);
    const section = container.querySelector('section')!;
    expect(section).toHaveAttribute('data-track-view', 'home_section_viewed');
    expect(parseTrackProps(section.getAttribute('data-track-props'))).toEqual({ section: 'hero_board' });
  });

  it('tags every hero card with its slot and the board layout', () => {
    render(<HeroPriorityBoard items={[item('a', 1), item('b', 2), item('c', 3)]} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(3);
    links.forEach((link, i) => {
      expect(link).toHaveAttribute('data-track', 'hero_card_click');
      expect(parseTrackProps(link.getAttribute('data-track-props'))).toMatchObject({
        slot: i + 1,
        layout: 'compact',
      });
    });
  });
});
