import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import type { Theme } from '../../lib/theme';
import { SPRING_FAST } from '../../lib/motion';

interface ThemeToggleProps {
  theme: Theme;
  onChange: (next: Theme) => void;
  /** Accessible name, e.g. "Theme". */
  label: string;
  /** Spoken state names (Pearl / Obsidian). */
  lightName: string;
  darkName: string;
}

/**
 * Small iPhone-style switch with rounded-square track and knob. Day -> night: the knob slides across while
 * the sun spins away and the moon spins in; the track turns from pearl sky to obsidian night with stars.
 */
export function ThemeToggle({ theme, onChange, label, lightName, darkName }: ThemeToggleProps) {
  const reduced = useReducedMotion();
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={`${label}: ${isDark ? darkName : lightName}`}
      title={isDark ? darkName : lightName}
      data-dark={isDark}
      className="lom-theme-toggle"
      onClick={() => onChange(isDark ? 'light' : 'dark')}
    >
      {/* night stars fade in on the track */}
      <span className="lom-theme-stars" aria-hidden="true" />
      <motion.span
        className="lom-theme-knob"
        layout
        transition={reduced ? { duration: 0 } : SPRING_FAST}
        aria-hidden="true"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {isDark ? (
            <motion.span
              key="moon"
              className="lom-theme-icon"
              initial={reduced ? false : { rotate: -90, scale: 0.4, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { rotate: 90, scale: 0.4, opacity: 0 }}
              transition={reduced ? { duration: 0 } : SPRING_FAST}
            >
              <Moon size={15} strokeWidth={2.2} />
            </motion.span>
          ) : (
            <motion.span
              key="sun"
              className="lom-theme-icon"
              initial={reduced ? false : { rotate: 90, scale: 0.4, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { rotate: -90, scale: 0.4, opacity: 0 }}
              transition={reduced ? { duration: 0 } : SPRING_FAST}
            >
              <Sun size={15} strokeWidth={2.2} />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>
    </button>
  );
}
