import { motion } from 'framer-motion';

/** Logotipo original: máscara com um olho diferente do outro + wordmark INFILTRA. */
export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className={`logo ${compact ? 'logo--compact' : ''}`}>
      <motion.svg
        viewBox="0 0 120 60"
        className="logo__mark"
        initial={{ opacity: 0, y: -10, rotate: -4 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 90, damping: 12 }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="logoMask" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent-2)" />
            <stop offset="1" stopColor="var(--accent)" />
          </linearGradient>
        </defs>
        <path d="M6 24 C 22 6, 50 6, 60 18 C 70 6, 98 6, 114 24 C 112 44, 94 54, 80 50 C 70 47, 66 40, 60 40 C 54 40, 50 47, 40 50 C 26 54, 8 44, 6 24 Z" fill="url(#logoMask)" />
        <ellipse cx="36" cy="28" rx="11" ry="7" fill="var(--mask-hole)" />
        <ellipse cx="84" cy="28" rx="11" ry="7" fill="var(--mask-hole)" />
        <circle className="logo__pupil" cx="36" cy="28" r="3.6" fill="var(--eye-good)" />
        <circle className="logo__pupil logo__pupil--sus" cx="84" cy="28" r="3.6" fill="var(--danger)" />
      </motion.svg>
      <motion.h1 className="logo__word" initial={{ opacity: 0, letterSpacing: '0.5em' }} animate={{ opacity: 1, letterSpacing: '0.08em' }} transition={{ duration: 0.9, ease: 'easeOut' }}>
        INFILTR<span>A</span>
      </motion.h1>
      {!compact && (
        <motion.p className="logo__tag" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
          Alguém aqui não sabe a palavra.
        </motion.p>
      )}
    </div>
  );
}
