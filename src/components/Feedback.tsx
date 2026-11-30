import { AnimatePresence, motion } from 'framer-motion';
import { useMemo } from 'react';
import { useNet } from '../net/client';
import { Icon } from './Icon';

export function Toasts() {
  const { toasts } = useNet();
  return (
    <div className="toasts" role="status" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className={`toast toast--${t.tone}`}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Aviso de conexão: aparece só quando há problema (reconexão automática em andamento). */
export function ConnectionBanner() {
  const { conn } = useNet();
  return (
    <AnimatePresence>
      {conn !== 'online' && (
        <motion.div className="conn-banner" initial={{ y: -40 }} animate={{ y: 0 }} exit={{ y: -40 }}>
          <Icon name="wifiOff" size={16} />
          {conn === 'connecting' ? 'Conectando ao servidor…' : 'Sem conexão — tentando reconectar…'}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Confete leve (DOM + CSS), usado nas comemorações de vitória. */
export function Confetti({ count = 60 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.8,
        dur: 2.2 + Math.random() * 1.8,
        rot: Math.random() * 360,
        color: ['var(--accent)', 'var(--accent-2)', '#facc15', '#38bdf8', '#f472b6'][i % 5],
      })),
    [count],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <i key={i} style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, background: p.color, transform: `rotate(${p.rot}deg)` }} />
      ))}
    </div>
  );
}
