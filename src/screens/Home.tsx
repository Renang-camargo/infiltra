import { motion } from 'framer-motion';
import { useState } from 'react';
import { Avatar, characterName } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Button, IconButton } from '../components/ui';
import { api, useNet } from '../net/client';
import { currentProfile, useProfile } from '../profile/profile';

interface Props {
  onJoin: () => void;
  onProfile: () => void;
  onSettings: () => void;
}

export function Home({ onJoin, onProfile, onSettings }: Props) {
  const profile = useProfile();
  const { conn } = useNet();
  const [creating, setCreating] = useState(false);

  const create = async () => {
    setCreating(true);
    await api.createRoom(currentProfile());
    setCreating(false);
  };

  return (
    <div className="screen home">
      <div className="home__top">
        <motion.button className="profile-chip" onClick={onProfile} whileTap={{ scale: 0.95 }} aria-label="Editar perfil">
          <Avatar index={profile.avatar} size={44} />
          <span className="profile-chip__text">
            <strong>{profile.name}</strong>
            <small>
              {characterName(profile.avatar)} · <Icon name="edit" size={11} /> editar
            </small>
          </span>
        </motion.button>
        <IconButton icon="gear" label="Configurações" onClick={onSettings} className="gear" />
      </div>

      <div className="home__center">
        <Logo />
      </div>

      <motion.div className="home__actions" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, type: 'spring', stiffness: 120 }}>
        <Button size="lg" block icon="plus" onClick={create} disabled={creating || conn !== 'online'}>
          {creating ? 'Criando…' : 'Criar sala'}
        </Button>
        <Button size="lg" block variant="secondary" icon="door" onClick={onJoin}>
          Entrar em uma sala
        </Button>
        <p className="home__hint">
          <Icon name="users" size={14} /> De 3 a 12 jogadores · cada um no seu celular
        </p>
      </motion.div>
    </div>
  );
}
