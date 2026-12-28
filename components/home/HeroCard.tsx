import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Search,
  Users,
  Video,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { heroTagTextColor } from '@/lib/hero';
import type { HeroItem } from '@/types';
import { trackAttrs } from '@/lib/analytics';

/** Lucide glyphs available for a card without an image (see HERO_ICONS). */
export const HERO_GLYPHS: Record<string, LucideIcon> = {
  'graduation-cap': GraduationCap,
  'book-open': BookOpen,
  search: Search,
  video: Video,
  users: Users,
};

/** Resolves an item's stored icon slug to its Lucide component. */
export function heroGlyph(icon: string): LucideIcon {
  return HERO_GLYPHS[icon] ?? GraduationCap;
}

/**
 * The three-stop brand gradient (primary → secondary → accent), composed from
 * existing tokens — same stops as the `.text-gradient-brand` utility.
 */
export const HERO_FALLBACK_GRADIENT =
  'linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--secondary)) 55%, hsl(var(--accent)) 100%)';

/**
 * One card of the Hero Priority Board. The whole card is a single link — the
 * CTA row is a text affordance, not a nested control.
 *
 * Two layouts:
 *   - With an image: a 16:9 picture on top, tag chip over it, text below.
 *   - Without one: compact. A small glyph chip sits beside the kicker and the
 *     title follows straight away. There is no empty picture area — a blank
 *     gradient block pushed the title and offer below the first screen for
 *     most laptop visitors (Dec 2026 readout, docs/analytics/measurement-plan.md).
 *
 * `mediaRow` is true when another card on the board has an image. A card
 * without one then keeps the gradient block on md+, so three side-by-side
 * cards stay level; on mobile, where cards stack, it is still compact.
 */
export default function HeroCard({
  item,
  className,
  imagePriority = false,
  mediaRow = false,
}: {
  item: HeroItem;
  className?: string;
  /** True for the first (LCP-candidate) card: preloads the image eagerly
   *  instead of next/image's default lazy loading. */
  imagePriority?: boolean;
  /** True when at least one card on the board has an image. */
  mediaRow?: boolean;
}) {
  const navy = item.surface === 'navy';
  const Glyph = heroGlyph(item.icon);
  const isExternal = /^https?:\/\//i.test(item.cta_href);
  const hasImage = Boolean(item.image_url);
  // Gradient stand-in for a missing image — md+ only, and only in a media row.
  const placeholder = !hasImage && mediaRow;
  const tracking = trackAttrs('hero_card_click', {
    title: item.title,
    href: item.cta_href,
    slot: item.priority,
    layout: hasImage || mediaRow ? 'media' : 'compact',
  });

  const tagChip = (extra: string) =>
    item.tag_label ? (
      <span
        className={cn(
          'rounded-full px-2.5 py-1.5 font-mono text-[8.5px] font-bold uppercase tracking-[0.11em] md:text-[9.5px]',
          extra,
        )}
        style={{
          backgroundColor: item.tag_color,
          color: heroTagTextColor(item.tag_color),
        }}
      >
        {item.tag_label}
      </span>
    ) : null;

  const card = (
    <>
      {/* Picture area — 16:9. Rendered only for an image, or as the md+
          stand-in that keeps a media row level. */}
      {(hasImage || placeholder) && (
        <div className={cn('relative aspect-video w-full overflow-hidden', placeholder && 'hidden md:block')}>
          {item.image_url ? (
            <Image
              src={item.image_url}
              alt={item.title}
              fill
              priority={imagePriority}
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 33vw"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center text-white/70"
              style={{ backgroundImage: HERO_FALLBACK_GRADIENT }}
            >
              <Glyph className="h-[34px] w-[34px]" strokeWidth={2} />
            </div>
          )}
          {tagChip('absolute right-3 top-3 md:right-4 md:top-4')}
        </div>
      )}

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2 p-5 pb-[22px] md:p-6 md:pb-[26px]">
        {/* Header row. Compact cards lead with the glyph chip and carry the
            tag here; image cards show just the kicker (their tag is on the
            picture). */}
        {(item.kind || !hasImage) && (
          <div
            className={cn(
              // Wraps between md and lg, where three columns are too narrow
              // for chip, kicker and tag on one line (the kicker drops below).
              'flex flex-wrap items-center gap-x-3 gap-y-2',
              !hasImage && (placeholder ? 'mb-1.5 md:mb-0' : 'mb-1.5 md:mb-2'),
            )}
          >
            {!hasImage && (
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-9 w-9 flex-none items-center justify-center rounded-[10px] text-white md:h-10 md:w-10',
                  navy && 'ring-1 ring-inset ring-white/20',
                  placeholder && 'md:hidden',
                )}
                style={{ backgroundImage: HERO_FALLBACK_GRADIENT }}
              >
                <Glyph className="h-[18px] w-[18px] md:h-5 md:w-5" strokeWidth={2} />
              </span>
            )}
            {item.kind && (
              <span
                className={cn(
                  'min-w-0 flex-1 font-mono text-[9.5px] font-semibold uppercase leading-[1.45] tracking-[0.12em] md:text-[10px]',
                  !hasImage && !placeholder && 'md:order-last md:flex-none md:basis-full lg:order-none lg:flex-1 lg:basis-0',
                  navy ? 'text-accent' : 'text-muted-foreground',
                )}
              >
                {item.kind}
              </span>
            )}
            {!hasImage && tagChip(cn('ml-auto flex-none', placeholder && 'md:hidden'))}
          </div>
        )}
        <h3
          className={cn(
            'font-heading text-[20px] font-bold leading-[1.2] tracking-[-0.016em] [text-wrap:pretty] md:text-[23px] md:tracking-[-0.018em]',
            navy ? 'text-primary-foreground' : 'text-foreground',
          )}
        >
          {item.title}
        </h3>
        {item.subtitle && (
          <p
            className={cn(
              'font-body text-[13.5px] leading-[1.55] md:text-sm md:leading-[1.6]',
              navy ? 'text-primary-foreground/70' : 'text-muted-foreground',
            )}
          >
            {item.subtitle}
          </p>
        )}
        {/* Stacked on mobile (a phone is too narrow for the meta line and the
            CTA side by side); one row from md up. */}
        <div className="mt-auto flex flex-col items-start gap-1.5 pt-4 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-2.5">
          <span
            className={cn(
              'font-body text-[12.5px] font-semibold md:text-[13px]',
              navy ? 'text-accent' : 'text-primary',
            )}
          >
            {item.meta}
          </span>
          {item.cta_label && (
            <span
              className={cn(
                'flex items-center gap-[7px] font-heading text-[13.5px] font-semibold',
                navy ? 'text-accent' : 'text-secondary',
              )}
            >
              {item.cta_label}
              <ArrowRight className="h-[15px] w-[15px]" strokeWidth={2} />
            </span>
          )}
        </div>
      </div>
    </>
  );

  const rootClass = cn(
    'flex flex-col overflow-hidden rounded-xl border border-border no-underline',
    // transition-shadow's default curve is cubic-bezier(.4,0,.2,1), per spec
    'shadow-sm transition-shadow duration-200 hover:shadow-md',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
    navy ? 'bg-primary' : 'bg-background',
    className,
  );

  if (isExternal) {
    return (
      <a href={item.cta_href} target="_blank" rel="noopener noreferrer" className={rootClass} {...tracking}>
        {card}
      </a>
    );
  }
  return (
    <Link href={item.cta_href || '/'} className={rootClass} {...tracking}>
      {card}
    </Link>
  );
}
