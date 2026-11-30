import { motion } from 'framer-motion';
import { useState } from 'react';
import { NAME_MAX } from '../../shared/rules';
import { CHARACTERS } from '../avatars/characters';
import { Avatar } from '../components/Avatar';
import { Button, Glass, ScreenHeader } from '../components/ui';
import { api, toast, useNet } from '../net/client';
import { saveProfile, useProfile } from '../profile/profile';
import { playSfx } from '../audio/audio';

export function ProfileScreen({ onClose }: { onClose: () => void }) {
  const profile = useProfile();
  const { room } = useNet();
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);
  const trimmed = name.trim();

  const save = () => {
    if (!trimmed) return;
    saveProfile({ name: trimmed, avatar });
    if (room) void api.updateProfile({ name: trimmed, avatar });
    toast('Perfil salvo!', 'success');
    onClose();
  };

  return (
    <div className="screen profile">
      <ScreenHeader title="Seu perfil" onBack={onClose} />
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
            onKeyDown={(e) => e.key === 'Enter' && save()}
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
        <Button size="lg" block icon="check" onClick={save} disabled={!trimmed}>
          Salvar perfil
        </Button>
      </div>
    </div>
  );
}
