import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// Signed out — the heading's personalisation is covered in StartHereHeading.test.tsx.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, profile: null }) }));

import HeroPriorityBoard from '@/components/home/HeroPriorityBoard';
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

const three = [item('a', 1), item('b', 2), item('c', 3)];

describe('HeroPriorityBoard', () => {
  it('renders nothing at all with zero items — no empty state', () => {
    const { container } = render(<HeroPriorityBoard items={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the header copy and each item exactly once', () => {
    render(<HeroPriorityBoard items={three} />);
    expect(screen.getByRole('heading', { name: 'Start here.' })).toBeInTheDocument();
    expect(screen.getByText('Three things worth your next hour')).toBeInTheDocument();
    // one list serves every width — no separate mobile copy of the cards
    expect(screen.getAllByText('Title a')).toHaveLength(1);
    expect(screen.getAllByText('Title c')).toHaveLength(1);
    expect(screen.getAllByRole('link')).toHaveLength(3);
  });

  it('uses an h2 for the visible heading — the page h1 lives in app/page.tsx', () => {
    render(<HeroPriorityBoard items={three} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Start here.' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('stacks the cards on mobile and sets three columns from md up', () => {
    render(<HeroPriorityBoard items={three} />);
    const list = screen.getAllByRole('link')[0].parentElement!;
    expect(list.className).toContain('grid-cols-1');
    expect(list.className).toContain('md:grid-cols-3');
  });

  it('shows no picture areas when no card has an image — every card is compact', () => {
    const { container } = render(<HeroPriorityBoard items={three} />);
    expect(container.querySelectorAll('.aspect-video')).toHaveLength(0);
    expect(container.querySelectorAll('img')).toHaveLength(0);
  });

  it('keeps the row level when only some cards have an image', () => {
    const mixed = [{ ...three[0], image_url: 'https://cdn.example/a.webp' }, three[1], three[2]];
    const { container } = render(<HeroPriorityBoard items={mixed} />);
    const blocks = [...container.querySelectorAll('.aspect-video')];
    expect(blocks).toHaveLength(3);
    // the two stand-ins exist for the md+ row only; stacked mobile cards stay compact
    expect(blocks.filter((b) => b.className.includes('hidden md:block'))).toHaveLength(2);
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });

  it('preloads only the first card image (LCP)', () => {
    const withImages = three.map((i) => ({ ...i, image_url: `https://cdn.example/${i.id}.webp` }));
    const { container } = render(<HeroPriorityBoard items={withImages} />);
    const imgs = [...container.querySelectorAll('img')];
    expect(imgs).toHaveLength(3);
    const prioritized = imgs.filter((img) => img.dataset.priority === 'true');
    expect(prioritized).toHaveLength(1);
    expect(prioritized[0]).toHaveAttribute('src', 'https://cdn.example/a.webp');
  });

  it('follows the visible count with fewer items', () => {
    const { rerender } = render(<HeroPriorityBoard items={three.slice(0, 2)} />);
    expect(screen.getAllByRole('link')).toHaveLength(2);
    rerender(<HeroPriorityBoard items={three.slice(0, 1)} />);
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('is not a carousel — no counter, dots, arrows or swipe track', () => {
    const { container } = render(<HeroPriorityBoard items={three} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByText('1 / 3')).toBeNull();
    expect(container.querySelector('[aria-roledescription="carousel"]')).toBeNull();
    expect(container.querySelector('.overflow-x-auto')).toBeNull();
  });
});
