import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import CourseOfferBar from '@/components/courses/CourseOfferBar';
import CourseOfferBox from '@/components/courses/CourseOfferBox';

const offer = { label: '20% off for a limited time', code: 'AIPM20', endsAt: '2026-11-16T23:59:59+05:30' };
const END = Date.parse(offer.endsAt);

describe('course offer expiry', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the coupon before the deadline and removes it the second it passes', () => {
    vi.setSystemTime(END - 3_000);
    render(
      <>
        <CourseOfferBar offer={offer} checkoutUrl="https://topmate.io/x/pay" />
        <CourseOfferBox offer={offer} />
      </>,
    );
    act(() => { vi.advanceTimersByTime(0); });
    expect(screen.getAllByText('AIPM20')).toHaveLength(2);
    expect(screen.getByText('0d 00:00:03 left')).toBeInTheDocument();

    act(() => { vi.advanceTimersByTime(3_000); });
    expect(screen.queryByText('AIPM20')).toBeNull();
    expect(screen.queryByText(/left$/)).toBeNull();
  });

  it('removes an offer that had already ended when the page was served', () => {
    // A cached page rendered before the deadline, opened after it.
    vi.setSystemTime(END + 60_000);
    render(<CourseOfferBox offer={offer} />);
    act(() => { vi.advanceTimersByTime(0); });
    expect(screen.queryByText('AIPM20')).toBeNull();
  });
});

describe('NYE-style offer copy and urgency', () => {
  const nye = { label: 'New Year offer: 40% off', code: 'NYE27', endsAt: '2026-12-31T23:59:00+05:30' };
  const NYE_END = Date.parse(nye.endsAt);

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('spells out the exact deadline in IST', async () => {
    const { offerDeadlineText } = await import('@/lib/course-pages');
    expect(offerDeadlineText(nye)).toBe('Ends Thu, 31 Dec · 11:59 PM IST');
  });

  it('says "Last day" only in the final 24 hours', () => {
    vi.setSystemTime(NYE_END - 2 * 86_400_000);
    const { unmount } = render(<CourseOfferBox offer={nye} />);
    act(() => { vi.advanceTimersByTime(0); });
    expect(screen.queryByText('Last day')).toBeNull();
    unmount();

    vi.setSystemTime(NYE_END - 3 * 3_600_000);
    render(<CourseOfferBox offer={nye} />);
    act(() => { vi.advanceTimersByTime(0); });
    expect(screen.getByText('Last day')).toBeInTheDocument();
  });

  it('copies the code when the offer strip is clicked, without blocking the link', async () => {
    vi.setSystemTime(NYE_END - 5 * 86_400_000);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<CourseOfferBar offer={nye} checkoutUrl="https://topmate.io/technomanagers/2033621/pay" />);
    act(() => { vi.advanceTimersByTime(0); });
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://topmate.io/technomanagers/2033621/pay?coupon_code=NYE27');
    expect(link).toHaveAttribute('target', '_blank');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.addEventListener('click', (e) => e.preventDefault()); // keep jsdom from navigating
    link.dispatchEvent(click);
    expect(writeText).toHaveBeenCalledWith('NYE27');
  });
});

describe('coupon in the checkout link', () => {
  it('adds coupon_code to a Topmate /pay link and turns a product link into one', async () => {
    const { checkoutUrlWithCoupon } = await import('@/lib/course-links');
    expect(checkoutUrlWithCoupon('https://topmate.io/technomanagers/2033621/pay', 'AIPGM40')).toBe(
      'https://topmate.io/technomanagers/2033621/pay?coupon_code=AIPGM40',
    );
    expect(checkoutUrlWithCoupon('https://topmate.io/technomanagers/1861184', 'AIPM20')).toBe(
      'https://topmate.io/technomanagers/1861184/pay?coupon_code=AIPM20',
    );
  });

  it('leaves the link alone without a code or off Topmate', async () => {
    const { checkoutUrlWithCoupon } = await import('@/lib/course-links');
    expect(checkoutUrlWithCoupon('https://topmate.io/technomanagers/2033621/pay', null)).toBe(
      'https://topmate.io/technomanagers/2033621/pay',
    );
    expect(checkoutUrlWithCoupon('https://example.com/2033621/pay', 'X')).toBe('https://example.com/2033621/pay');
  });

  it('goes to the plain checkout link once the offer has ended', async () => {
    const { default: EnrollLink } = await import('@/components/courses/EnrollLink');
    const href = 'https://topmate.io/technomanagers/2033621/pay';
    render(
      <EnrollLink href={href} couponCode="AIPGM40" offerEndsAt="2020-01-01T00:00:00Z">
        Enroll
      </EnrollLink>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', `${href}?coupon_code=AIPGM40`);
    link.addEventListener('click', (e) => e.preventDefault());
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(link).toHaveAttribute('href', href);
  });
});
