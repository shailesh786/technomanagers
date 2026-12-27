import HeroCard from '@/components/home/HeroCard';
import StartHereHeading from '@/components/home/StartHereHeading';
import type { HeroItem } from '@/types';
import { viewAttrs } from '@/lib/analytics';

/**
 * Homepage Hero Priority Board.
 *
 * One list of cards at every width: three columns on md+, stacked on mobile.
 * No rotation, arrows, dots, swipe or autoplay.
 *
 * The mobile one-up slideshow was removed after the Dec 2026 readout: only
 * about a third of mobile visitors swiped to the second card, so two of the
 * three offers went unseen (docs/analytics/measurement-plan.md, H29).
 *
 * Picture areas appear only when at least one card has an image; with none,
 * every card is compact and its title sits on the first screen (see HeroCard).
 *
 * Renders nothing at all when no items are visible — no empty state.
 * Server component: only the heading hydrates.
 */
export default function HeroPriorityBoard({ items }: { items: HeroItem[] }) {
  if (items.length === 0) return null;

  const mediaRow = items.some((item) => Boolean(item.image_url));

  return (
    <section aria-label="Start here" className="bg-muted" {...viewAttrs('home_section_viewed', { section: 'hero_board' })}>
      <div className="pb-[30px] pt-[26px] md:container md:pb-12 md:pt-8">
        {/* Header row */}
        <div className="mb-4 flex items-baseline justify-between gap-4 px-5 md:mb-7 md:px-0">
          {/* h2, not h1 — the page's h1 is the rotating headline in HomeHero.
              Personalised ("<Name>, start here.") client-side when signed in. */}
          <StartHereHeading />
          <span className="hidden shrink-0 font-body text-sm text-muted-foreground md:inline">
            Three things worth your next hour
          </span>
        </div>

        {/* Fewer than three items simply render fewer cards; on md+ the
            columns don't stretch. */}
        <div className="grid grid-cols-1 gap-3 px-5 md:grid-cols-3 md:gap-[22px] md:px-0">
          {items.map((item, i) => (
            // priority only on the lead card: it's the LCP candidate.
            <HeroCard key={item.id} item={item} imagePriority={i === 0} mediaRow={mediaRow} />
          ))}
        </div>
      </div>
    </section>
  );
}
