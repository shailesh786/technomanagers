'use client';

/**
 * components/courses/EnrollLink.tsx — the Topmate checkout link behind every
 * Enroll button on a course page. While an offer runs, a click also copies
 * the coupon code, so the buyer only has to paste it at checkout. Navigation
 * is never blocked: the copy is best-effort and the link opens regardless.
 *
 * forwardRef + prop spread so it works as the child of <Button asChild>.
 */

import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from 'react';
import { toast } from 'sonner';
import { track } from '@/lib/analytics';

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { couponCode?: string | null };

const EnrollLink = forwardRef<HTMLAnchorElement, Props>(function EnrollLink({ couponCode, onClick, ...rest }, ref) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (!couponCode) return;
    void navigator.clipboard
      ?.writeText(couponCode)
      .then(() => {
        track('course_coupon_copied', { code: couponCode, via: 'enroll' });
        toast.success(`Code ${couponCode} copied`, { description: 'Paste it at Topmate checkout to get the offer.' });
      })
      .catch(() => {
        // Clipboard blocked: the code is still shown on the page.
      });
  };
  return <a ref={ref} target="_blank" rel="noopener noreferrer" {...rest} onClick={handleClick} />;
});

export default EnrollLink;
