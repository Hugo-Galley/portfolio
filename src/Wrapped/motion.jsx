import { createContext, useContext, useLayoutEffect, useState } from 'react';
import { formatNumber } from './format';

// True only for the card playing in the story: thumbnails and exports stay still, at their final value.
export const MotionContext = createContext(false);

export const prefersReducedMotion = () =>
  typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/*
 * A number that runs up to its value when the card appears, then settles with a small punch.
 * It always ends on the exact number from the JSON; without motion it shows that number at once.
 */
export function CountUp({ value, format = formatNumber, prefix = '', duration = 1200, delay = 250 }) {
  const animate = useContext(MotionContext);
  const [shown, setShown] = useState(value);
  useLayoutEffect(() => {
    if (!animate || prefersReducedMotion()) { setShown(value); return undefined; }
    let raf;
    let start;
    setShown(0);
    const tick = (t) => {
      if (start === undefined) start = t + delay;
      const p = Math.min(1, Math.max(0, (t - start) / duration));
      setShown(Math.round(value * (1 - (1 - p) ** 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, animate, duration, delay]);
  return `${prefix}${format(shown)}`;
}
