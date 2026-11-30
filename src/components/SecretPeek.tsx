import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import type { PrivateInfo } from '../../shared/types';
import { Icon } from './Icon';

/** Segure para ver a própria palavra/dica (protege contra olhares curiosos). */
export function SecretPeek({ info }: { info: PrivateInfo | null }) {
  const [open, setOpen] = useState(false);
  if (!info) return null;
  const show = () => setOpen(true);
  const hide = () => setOpen(false);
  const impostor = info.role === 'impostor';
  return (
    <button
      className={`peek ${open ? 'peek--open' : ''} ${open && impostor ? 'peek--impostor' : ''}`}
      onPointerDown={show}
      onPointerUp={hide}
      onPointerLeave={hide}
      onPointerCancel={hide}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && show()}
      onKeyUp={hide}
      onBlur={hide}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="Segure para ver sua palavra"
    >
      <AnimatePresence mode="wait" initial={false}>
        {open ? (
          <motion.span key="open" className="peek__content" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            {impostor ? (
              <>
                <small>Você é o impostor · {info.hint ? 'dica' : 'sem dica'}</small>
                <strong>{info.hint ?? 'Blefe!'}</strong>
              </>
            ) : (
              <>
                <small>{info.themeName}</small>
                <strong>{info.word}</strong>
              </>
            )}
          </motion.span>
        ) : (
          <motion.span key="closed" className="peek__content" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <small><Icon name="eye" size={14} /> Segure para ver</small>
            <strong>Sua palavra secreta</strong>
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
