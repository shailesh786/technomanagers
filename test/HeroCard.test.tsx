import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import HeroCard from '@/components/home/HeroCard';
import type { HeroItem } from '@/types';
import { parseTrackProps } from '@/lib/analytics';

const item = (overrides: Partial<HeroItem> = {}): HeroItem => ({
  id: 'x',
  priority: 1,
  visible: true,
  kind: 'COHORT 04',
  title: 'Ten weeks to an AI PM offer',
  subtitle: 'Live sessions, weekly case reviews.',
  meta: '₹24,999 · starts 24 Aug',
  cta_label: 'Join the cohort',
  cta_href: '/cohort',
  tag_label: 'NEW',
  tag_color: '#00BFFF',
  image_url: null,
  icon: 'graduation-cap',
  surface: 'navy',
  show_from: null,
  hide_after: null,
  created_at: null,
  updated_at: null,
  ...overrides,
});

describe('HeroCard', () => {
  it('renders the whole card as a single link with no nested interactive elements', () => {
    const { container } = render(<HeroCard item={item()} />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/cohort');
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('renders kind, title, subtitle, meta, CTA and tag content', () => {
    render(<HeroCard item={item()} />);
    expect(screen.getByText('COHORT 04')).toBeInTheDocument();
    expect(screen.getByText('Ten weeks to an AI PM offer')).toBeInTheDocument();
    expect(screen.getByText('Live sessions, weekly case reviews.')).toBeInTheDocument();
    expect(screen.getByText('₹24,999 · starts 24 Aug')).toBeInTheDocument();
    expect(screen.getByText('Join the cohort')).toBeInTheDocument();
    expect(screen.getByText('NEW')).toBeInTheDocument();
  });

  it('uses a plain anchor with target=_blank for external CTA links', () => {
    render(<HeroCard item={item({ cta_href: 'https://example.com/x' })} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://example.com/x');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('applies the navy surface to slot-1 style cards and white otherwise', () => {
    const { rerender } = render(<HeroCard item={item({ surface: 'navy' })} />);
    expect(screen.getByRole('link').className).toContain('bg-primary');
    rerender(<HeroCard item={item({ surface: 'white' })} />);
    expect(screen.getByRole('link').className).toContain('bg-background');
  });

  it('is compact without an image — glyph chip, no picture area', () => {
    const { container } = render(<HeroCard item={item({ image_url: null })} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('.aspect-video')).toBeNull();
    expect(container.querySelectorAll('svg.lucide-graduation-cap')).toHaveLength(1);
    // the tag sits in the header row, once
    expect(screen.getAllByText('NEW')).toHaveLength(1);
  });

  it('keeps a gradient picture area on md+ when another card has an image', () => {
    const { container } = render(<HeroCard item={item({ image_url: null })} mediaRow />);
    const block = container.querySelector('.aspect-video')!;
    expect(block.className).toContain('hidden md:block');
    // compact header (chip + inline tag) is the mobile view of the same card
    const chip = container.querySelector('span[aria-hidden="true"]')!;
    expect(chip.className).toContain('md:hidden');
    const tags = screen.getAllByText('NEW');
    expect(tags).toHaveLength(2);
    expect(tags.filter((t) => t.className.includes('md:hidden'))).toHaveLength(1);
  });

  it('renders the uploaded image with the tag over it, and no glyph chip', () => {
    const { container } = render(
      <HeroCard item={item({ image_url: 'https://cdn.example/hero.webp' })} />,
    );
    const img = container.querySelector('img');
    expect(img).toHaveAttribute('src', 'https://cdn.example/hero.webp');
    const block = container.querySelector('.aspect-video')!;
    expect(block.className).not.toContain('hidden md:block');
    expect(container.querySelector('svg.lucide-graduation-cap')).toBeNull();
    const tag = screen.getByText('NEW');
    expect(block.contains(tag)).toBe(true);
  });

  it('reports which layout the click came from', () => {
    const { rerender } = render(<HeroCard item={item()} />);
    const props = () => parseTrackProps(screen.getByRole('link').getAttribute('data-track-props'));
    expect(screen.getByRole('link')).toHaveAttribute('data-track', 'hero_card_click');
    expect(props()).toEqual({ title: 'Ten weeks to an AI PM offer', href: '/cohort', slot: 1, layout: 'compact' });
    rerender(<HeroCard item={item()} mediaRow />);
    expect(props()).toMatchObject({ layout: 'media' });
    rerender(<HeroCard item={item({ image_url: 'https://cdn.example/hero.webp' })} />);
    expect(props()).toMatchObject({ layout: 'media' });
  });

  it('skips the tag chip when tag_label is empty', () => {
    render(<HeroCard item={item({ tag_label: null })} />);
    expect(screen.queryByText('NEW')).toBeNull();
  });

  it('gives light tag swatches dark text for contrast', () => {
    render(<HeroCard item={item({ tag_label: 'HOT', tag_color: '#F59E0B' })} />);
    const chip = screen.getByText('HOT');
    expect(chip.style.color).toBe('rgb(11, 43, 107)'); // #0B2B6B
    expect(chip.style.backgroundColor).toBe('rgb(245, 158, 11)');
  });
});
