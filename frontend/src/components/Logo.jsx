import { useId } from 'react';
import { cn } from '../lib/cn';

/**
 * FinSight mark: a gold squircle holding three ascending bars (your money),
 * a rising trend line drawn over them (the forecast) that ends in a four-point
 * spark (the AI).
 */
function LogoMark({ size }) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className="shrink-0 overflow-visible"
      role="img" aria-label="FinSight AI">
      <defs>
        <linearGradient id={`g-${uid}`} x1="6" y1="2" x2="42" y2="46" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FBF1CF" />
          <stop offset="0.45" stopColor="#E2BE4E" />
          <stop offset="1" stopColor="#9A7516" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#g-${uid})`} />
      <rect x="2.5" y="2.5" width="43" height="43" rx="12.5" stroke="#fff" strokeOpacity="0.35" />
      <rect x="11" y="29" width="5.5" height="9" rx="1.8" fill="#0B0C10" />
      <rect x="20" y="25.5" width="5.5" height="12.5" rx="1.8" fill="#0B0C10" />
      <rect x="29" y="20" width="5.5" height="18" rx="1.8" fill="#0B0C10" />
      <path d="M9.5 25.5 L18.5 19.5 L24 22.5 L32 15" stroke="#0B0C10" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M37 5.5C37.55 9.4 38.6 10.45 42.5 11C38.6 11.55 37.55 12.6 37 16.5C36.45 12.6 35.4 11.55 31.5 11C35.4 10.45 36.45 9.4 37 5.5Z" fill="#0B0C10" />
    </svg>
  );
}

/** Mark + wordmark. `tagline` adds the strapline underneath. */
export default function Logo({ size = 34, tagline = false, className, textClassName }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={size} />
      <span className="leading-none">
        <span className={cn('title block whitespace-nowrap text-[19px] text-fg', textClassName)}>FinSight AI</span>
        {tagline && <span className="mt-1.5 block text-[13px] text-fg-muted">Predict smarter. Spend better.</span>}
      </span>
    </span>
  );
}
