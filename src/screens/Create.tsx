import { motion } from 'framer-motion';
import { useState } from 'react';
import type { GameMode } from '../../shared/rules';
import { Avatar, characterName } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { ModeCards } from '../components/ModeCards';
import { Button, ScreenHeader } from '../components/ui';
import { api, useNet } from '../net/client';
import { currentProfile, useProfile } from '../profile/profile';

/** Criar sala: o host precisa escolher o modo de jogo antes. */
export function Create({ onBack, onProfile }: { onBack: () => void; onProfile: () => void }) {
  const [mode, setMode] = useState<GameMode | null>(null);
  const [busy, setBusy] = useState(false);
  const profile = useProfile();
  const { conn } = useNet();

  const create = async () => {
    if (!mode) return;
    setBusy(true);
    await api.createRoom(currentProfile(), mode);
    setBusy(false);
  };

  return (
    <div className="screen create">
      <ScreenHeader title="Criar sala" onBack={onBack} />
      <motion.button className="profile-chip create__me" onClick={onProfile} whileTap={{ scale: 0.97 }} aria-label="Editar perfil">
        <Avatar index={profile.avatar} size={44} />
        <span className="profile-chip__text">
          <strong>{profile.name}</strong>
          <small>{characterName(profile.avatar)} · <Icon name="edit" size={11} /> editar</small>
        </span>
      </motion.button>

      <h2 className="section-title">Como vocês vão jogar?</h2>
      <ModeCards value={mode} onChange={setMode} />
      <p className="muted small center">Você será o host e poderá ajustar jogadores, impostores e temas na sala.</p>

      <div className="sticky-actions">
        <Button size="lg" block icon="plus" disabled={!mode || busy || conn !== 'online'} onClick={create}>
          {busy ? 'Criando…' : mode ? 'Criar sala' : 'Escolha um modo'}
        </Button>
      </div>
    </div>
  );
}
