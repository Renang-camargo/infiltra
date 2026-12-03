import { AnimatePresence, motion } from 'framer-motion';
import type { PrivateInfo } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { createStore, useStore } from '../lib/store';
import { Icon } from './Icon';

/**
 * Visibilidade da palavra/dica: individual, local e nunca enviada ao servidor.
 * Começa VISÍVEL a cada nova partida.
 */
const visibility = createStore<{ match: number; visible: boolean }>({ match: -1, visible: true });

export function useSecretVisibility(matchNumber: number) {
  const v = useStore(visibility);
  const visible = v.match === matchNumber ? v.visible : true;
  const toggle = () => {
    playSfx('click');
    visibility.set({ match: matchNumber, visible: !visible });
  };
  return { visible, toggle };
}

const MASK = '••••••';

/** Texto secreto que pode ser trocado por ••••••. */
export function SecretText({ text, visible }: { text: string; visible: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.strong key={visible ? 'v' : 'h'} initial={{ opacity: 0, filter: 'blur(6px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(6px)' }} transition={{ duration: 0.18 }}>
        {visible ? text : MASK}
      </motion.strong>
    </AnimatePresence>
  );
}

export function EyeToggle({ visible, onToggle, className }: { visible: boolean; onToggle: () => void; className?: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      className={`eye-toggle ${visible ? '' : 'eye-toggle--hidden'} ${className ?? ''}`}
      onClick={onToggle}
      aria-pressed={!visible}
      aria-label={visible ? 'Ocultar minha palavra' : 'Mostrar minha palavra'}
      title={visible ? 'Ocultar' : 'Mostrar'}
    >
      <Icon name={visible ? 'eye' : 'eyeOff'} size={20} />
      <span>{visible ? 'Ocultar' : 'Mostrar'}</span>
    </motion.button>
  );
}

/** Cartão compacto com papel + palavra/dica + botão de olho (usado durante a partida). */
export function SecretCard({ info, matchNumber }: { info: PrivateInfo | null; matchNumber: number }) {
  const { visible, toggle } = useSecretVisibility(matchNumber);
  if (!info) return null;
  const impostor = info.role === 'impostor';
  const label = impostor ? `Você é o impostor · ${info.hint ? 'sua dica' : 'sem dica'}` : `Você não é o impostor · ${info.themeName}`;
  const text = impostor ? info.hint ?? 'Blefe!' : info.word ?? '';
  return (
    <div className={`secret-card ${impostor && visible ? 'secret-card--impostor' : ''}`}>
      <div className="secret-card__text">
        <small>{visible ? label : 'Informação oculta'}</small>
        <SecretText text={text} visible={visible} />
      </div>
      <EyeToggle visible={visible} onToggle={toggle} />
    </div>
  );
}
