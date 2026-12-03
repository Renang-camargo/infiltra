import { motion } from 'framer-motion';
import type { GameMode } from '../../shared/rules';
import { playSfx } from '../audio/audio';
import { Icon, type IconName } from './Icon';

const MODES: { id: GameMode; title: string; icon: IconName; text: string; bullets: string[] }[] = [
  {
    id: 'local',
    title: 'Modo local',
    icon: 'sofa',
    text: 'Todos juntos no mesmo lugar, conversando em voz alta.',
    bullets: ['Cada um vê seu papel no celular', 'Debate livre, sem digitar'],
  },
  {
    id: 'online',
    title: 'Modo online',
    icon: 'globe',
    text: 'Cada um em um lugar, jogando pela internet.',
    bullets: ['Turnos de 30 s para escrever uma palavra', 'Chat na hora da votação'],
  },
];

export function ModeCards({ value, onChange, disabled, compact }: { value: GameMode | null; onChange: (m: GameMode) => void; disabled?: boolean; compact?: boolean }) {
  return (
    <div className={`mode-cards ${compact ? 'mode-cards--compact' : ''}`} role="radiogroup" aria-label="Modo de jogo">
      {MODES.map((m, i) => {
        const on = value === m.id;
        return (
          <motion.button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            className={`mode-card ${on ? 'mode-card--on' : ''}`}
            onClick={() => {
              playSfx('click');
              onChange(m.id);
            }}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            whileTap={disabled ? undefined : { scale: 0.97 }}
          >
            <span className="mode-card__icon"><Icon name={m.icon} size={compact ? 20 : 28} /></span>
            <span className="mode-card__body">
              <strong>{m.title}</strong>
              <span>{m.text}</span>
              {!compact && (
                <ul>
                  {m.bullets.map((b) => <li key={b}>{b}</li>)}
                </ul>
              )}
            </span>
            {on && <span className="mode-card__check"><Icon name="check" size={14} /></span>}
          </motion.button>
        );
      })}
    </div>
  );
}

export const modeLabel = (m: GameMode) => (m === 'online' ? 'Modo online' : 'Modo local');
