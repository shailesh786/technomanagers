'use client';

/**
 * components/courses/EnrollLink.tsx — the Topmate checkout link behind every
 * Enroll button on a course page. While an offer runs the link carries the
 * coupon (?coupon_code=CODE on Topmate's /pay page), so checkout opens with
 * the discount already applied. As a fallback the click also copies the code,
 * in case Topmate drops it. Navigation is never blocked: the copy is
 * best-effort and the link opens regardless.
 *
 * `href` is the plain checkout link. A cached page can outlive the offer by a
 * few minutes (ISR), so once `offerEndsAt` has passed a click goes to the
 * plain link and copies nothing.
 *
 * forwardRef + prop spread so it works as the child of <Button asChild>.
 */

import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from 'react';
import { toast } from 'sonner';
import { track } from '@/lib/analytics';
import { checkoutUrlWithCoupon } from '@/lib/course-links';

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  couponCode?: string | null;
  /** The offer's end time; after it the coupon is dropped from the link. */
  offerEndsAt?: string | null;
};

const EnrollLink = forwardRef<HTMLAnchorElement, Props>(function EnrollLink(
  { href, couponCode, offerEndsAt, onClick, ...rest },
  ref,
) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (!couponCode) return;
    if (offerEndsAt && Date.parse(offerEndsAt) <= Date.now()) {
      e.currentTarget.href = href;
      return;
    }
    void navigator.clipboard
      ?.writeText(couponCode)
      .then(() => {
        track('course_coupon_copied', { code: couponCode, via: 'enroll' });
        toast.success(`Code ${couponCode} copied`, {
          description: 'Topmate checkout opens with it applied. If it is not, paste it there.',
        });
      })
      .catch(() => {
        // Clipboard blocked: the code is still in the link and shown on the page.
      });
  };
  return (
    <a
      ref={ref}
      target="_blank"
      rel="noopener noreferrer"
      {...rest}
      href={checkoutUrlWithCoupon(href, couponCode)}
      onClick={handleClick}
    />
  );
});

export default EnrollLink;
