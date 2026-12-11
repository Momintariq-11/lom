import type { Transition } from 'framer-motion';

/** Spring physics tuned strictly to 150–350ms, never blocking fast entry */
export const SPRING_FAST: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 34,
  mass: 0.75,
};

export const SPRING_ACCORDION: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 32,
  mass: 0.85,
};

export const SPRING_LOGO_FLIGHT: Transition = {
  type: 'spring',
  stiffness: 220,
  damping: 26,
  mass: 0.9,
};

export const FADE_QUICK: Transition = {
  duration: 0.15,
  ease: [0.22, 1, 0.36, 1],
};

export function dirSign(lang: 'en' | 'ur'): 1 | -1 {
  return lang === 'ur' ? -1 : 1;
}
