import { motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { NAME_MAX } from '../../shared/rules';
import type { Profile } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { CHARACTERS } from '../avatars/characters';
import { Avatar } from './Avatar';
import { Button, Glass } from './ui';

/**
 * Editor de identidade visual (nome + personagem), compartilhado entre a tela
 * de perfil e a etapa de personalização antes de entrar em uma sala.
 */
export function ProfileEditor({ initial, onConfirm, confirmLabel, busy, header }: {
  initial: Profile;
  onConfirm: (p: Profile) => void;
  confirmLabel: string;
  busy?: boolean;
  header?: ReactNode;
}) {
  const [name, setName] = useState(initial.name);
  const [avatar, setAvatar] = useState(initial.avatar);
  const trimmed = name.trim();
  const confirm = () => trimmed && !busy && onConfirm({ name: trimmed, avatar });

  return (
    <>
      {header}
      <Glass className="profile__preview" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <motion.div key={avatar} initial={{ rotateY: 90, scale: 0.8 }} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 14 }}>
          <Avatar index={avatar} size={112} />
        </motion.div>
        <div className="profile__fields">
          <span className="profile__char">{CHARACTERS[avatar].name}</span>
          <label htmlFor="profile-name" className="field-label">Nome</label>
          <input
            id="profile-name"
            className="text-input"
            value={name}
            maxLength={NAME_MAX}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && confirm()}
            placeholder="Como te chamam?"
            autoComplete="nickname"
            enterKeyHint="done"
          />
          <small className="muted">{trimmed.length}/{NAME_MAX}</small>
        </div>
      </Glass>

      <h2 className="section-title">Escolha seu personagem</h2>
      <div className="avatar-grid" role="radiogroup" aria-label="Personagens">
        {CHARACTERS.map((c, i) => (
          <motion.button
            key={c.name}
            role="radio"
            aria-checked={i === avatar}
            className={`avatar-option ${i === avatar ? 'avatar-option--on' : ''}`}
            onClick={() => {
              playSfx('click');
              setAvatar(i);
            }}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.02 }}
            whileTap={{ scale: 0.9 }}
          >
            <Avatar index={i} size={64} />
            <span>{c.name}</span>
          </motion.button>
        ))}
      </div>

      <div className="sticky-actions">
        <Button size="lg" block icon="check" onClick={confirm} disabled={!trimmed || busy}>
          {confirmLabel}
        </Button>
      </div>
    </>
  );
}
