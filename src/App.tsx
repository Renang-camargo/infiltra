import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { Background } from './components/Background';
import { ConnectionBanner, Toasts } from './components/Feedback';
import { setMusicMode } from './audio/audio';
import { ReactionStream } from './components/Reactions';
import { useNet } from './net/client';
import { Create } from './screens/Create';
import { Elimination } from './screens/Elimination';
import { Home } from './screens/Home';
import { Join } from './screens/Join';
import { Lobby } from './screens/Lobby';
import { Match } from './screens/Match';
import { ProfileScreen } from './screens/ProfileScreen';
import { Results } from './screens/Results';
import { Reveal } from './screens/Reveal';
import { SettingsScreen } from './screens/SettingsScreen';
import { Voting } from './screens/Voting';
import { applySettingsToDocument, useSettings } from './settings/settings';

type Local = 'home' | 'join' | 'create';
type Overlay = 'profile' | 'settings' | null;

const inviteCode = new URLSearchParams(location.search).get('sala') ?? '';

function Page({ id, children }: { id: string; children: ReactNode }) {
  return (
    <motion.main
      key={id}
      className="page"
      initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: -12, filter: 'blur(6px)' }}
      transition={{ duration: 0.32, ease: [0.4, 0, 0.2, 1] }}
    >
      {children}
    </motion.main>
  );
}

export function App() {
  const { room } = useNet();
  const settings = useSettings();
  const [local, setLocal] = useState<Local>(inviteCode ? 'join' : 'home');
  const [overlay, setOverlay] = useState<Overlay>(null);

  useEffect(() => applySettingsToDocument(settings), [settings]);

  // Trilha de suspense: começa quando a partida inicia, intensifica na votação,
  // vira fanfarra no fim e silencia fora das partidas.
  const phase = room?.phase;
  useEffect(() => {
    if (phase === 'reveal' || phase === 'playing' || phase === 'elimination') setMusicMode('match');
    else if (phase === 'voting') setMusicMode('voting');
    else if (phase === 'ended') setMusicMode('victory');
    else setMusicMode('off');
  }, [phase]);

  // Ao entrar numa sala, o link de convite é consumido; ao sair, volta-se ao menu inicial.
  const inRoom = !!room;
  const [invite, setInvite] = useState(inviteCode);
  useEffect(() => {
    if (inRoom) {
      if (location.search) history.replaceState(null, '', location.pathname);
      setInvite('');
      setLocal('home');
    }
  }, [inRoom]);

  let screenId: string;
  let screen: ReactNode;
  if (overlay === 'profile') {
    screenId = 'profile';
    screen = <ProfileScreen onClose={() => setOverlay(null)} />;
  } else if (overlay === 'settings') {
    screenId = 'settings';
    screen = <SettingsScreen onClose={() => setOverlay(null)} />;
  } else if (room) {
    screenId = `${room.phase}-${room.matchNumber}`;
    switch (room.phase) {
      case 'lobby':
        screen = <Lobby room={room} onProfile={() => setOverlay('profile')} />;
        break;
      case 'reveal':
        screen = <Reveal room={room} />;
        break;
      case 'playing':
        screen = <Match room={room} />;
        break;
      case 'voting':
        screen = <Voting room={room} />;
        break;
      case 'elimination':
        screenId += room.elimination?.playerId ?? '';
        screen = <Elimination room={room} />;
        break;
      case 'ended':
        screen = <Results room={room} />;
        break;
    }
  } else if (local === 'create') {
    screenId = 'create';
    screen = <Create onBack={() => setLocal('home')} onProfile={() => setOverlay('profile')} />;
  } else if (local === 'join') {
    screenId = 'join';
    screen = (
      <Join
        initialCode={invite}
        onBack={() => {
          setInvite('');
          setLocal('home');
        }}
      />
    );
  } else {
    screenId = 'home';
    screen = <Home onCreate={() => setLocal('create')} onJoin={() => setLocal('join')} onProfile={() => setOverlay('profile')} onSettings={() => setOverlay('settings')} />;
  }

  const reduced = settings.reducedMotion || !settings.richAnimations;

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'never'} transition={reduced ? { duration: 0.15 } : undefined}>
      <Background />
      <ConnectionBanner />
      <Toasts />
      <AnimatePresence mode="wait" initial={false}>
        <Page id={screenId}>{screen}</Page>
      </AnimatePresence>
      {room && room.phase !== 'lobby' && room.phase !== 'ended' && !overlay && <ReactionStream room={room} />}
    </MotionConfig>
  );
}
