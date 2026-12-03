import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { RoomView } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { Countdown } from '../components/Countdown';
import { Icon } from '../components/Icon';
import { WordsFeed } from '../components/OnlineTurn';
import { PlayerCard } from '../components/PlayerCard';
import { ReactionBar } from '../components/Reactions';
import { SecretCard } from '../components/SecretCard';
import { Button, Glass, ProgressBar } from '../components/ui';
import { VotingChat } from '../components/VotingChat';
import { api } from '../net/client';
import { useSettings, vibrate } from '../settings/settings';
import { MatchHeader } from './Match';

type Tab = 'vote' | 'chat';

export function Voting({ room }: { room: RoomView }) {
  const v = room.voting!;
  const settings = useSettings();
  const [selected, setSelected] = useState<string | null>(null);
  const [intro, setIntro] = useState(true);
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<Tab>('vote');
  const me = room.players.find((p) => p.id === room.you);
  const active = !!me?.inGame && !me.eliminated;
  const candidates = room.players.filter((p) => v.candidates.includes(p.id));
  const online = room.settings.mode === 'online';
  const unread = room.chat?.length ?? 0;

  // Efeito de abertura (alarme) a cada nova rodada de votação.
  useEffect(() => {
    setSelected(null);
    setIntro(true);
    playSfx('alarm');
    vibrate([80, 60, 80]);
    const t = window.setTimeout(() => setIntro(false), settings.reducedMotion ? 300 : 1500);
    return () => window.clearTimeout(t);
  }, [v.round, settings.reducedMotion]);

  const confirmVote = async () => {
    if (!selected) return;
    setSending(true);
    const res = await api.castVote(selected);
    setSending(false);
    if (res.ok) {
      playSfx('vote');
      vibrate(30);
    }
  };

  const voted = v.myVote !== null;

  const voteSection = (
    <section className="vote-section">
      <h2 className="section-title">
        {voted ? 'Voto registrado — aguardando os demais' : v.canVote ? 'Escolha um suspeito' : 'Você está acompanhando a votação'}
      </h2>
      <div className="players-grid players-grid--vote">
        {candidates.map((p, i) => {
          const self = p.id === room.you;
          return (
            <PlayerCard
              key={p.id}
              player={p}
              index={i}
              isYou={self}
              selected={(voted ? v.myVote : selected) === p.id}
              disabled={self || !v.canVote}
              onClick={
                v.canVote && !self
                  ? () => {
                      playSfx('click');
                      setSelected(p.id);
                    }
                  : undefined
              }
              badge={(voted ? v.myVote : selected) === p.id ? <span className="tag tag--vote">seu voto</span> : undefined}
            />
          );
        })}
      </div>
      {online && room.words.length > 0 && (
        <Glass className="words-card words-card--mini">
          <h3 className="field-label">Palavras enviadas</h3>
          <WordsFeed room={room} />
        </Glass>
      )}
    </section>
  );

  return (
    <div className={`screen voting ${online ? 'voting--online' : ''}`}>
      <AnimatePresence>
        {intro && (
          <motion.div className="vote-intro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.1 }}>
            <motion.div className="vote-intro__flash" animate={{ opacity: [0, 0.8, 0, 0.6, 0] }} transition={{ duration: 1 }} />
            <motion.h1 initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }}>
              {v.isRunoff ? 'DESEMPATE!' : 'VOTAÇÃO ABERTA'}
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
              {v.isRunoff ? `+${Math.round(v.durationMs / 1000)} segundos` : 'Quem é o impostor?'}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      <MatchHeader room={room} label={v.isRunoff ? 'Desempate' : 'Votação'} />

      {room.notice && <div className="notice notice--warn">{room.notice}</div>}

      <div className="vote-status glass">
        <Countdown endsAt={v.endsAt} durationMs={v.durationMs} size={64} label="Tempo da votação" tick />
        <div className="vote-status__info">
          <div className="vote-request__info">
            <span>Votos registrados</span>
            <strong>{v.votesCast}/{v.votersTotal}</strong>
          </div>
          <ProgressBar value={v.votesCast} max={v.votersTotal} label="Votos registrados" />
          <small className="muted">Ao fim do tempo, valem os votos já registrados.</small>
        </div>
      </div>

      {active && <SecretCard info={room.private} matchNumber={room.matchNumber} />}

      {online ? (
        <>
          <div className="segmented vote-tabs" role="tablist" aria-label="Votação e chat">
            <button role="tab" aria-selected={tab === 'vote'} className={tab === 'vote' ? 'on' : ''} onClick={() => setTab('vote')}>
              <Icon name="vote" size={16} /> Votar
            </button>
            <button role="tab" aria-selected={tab === 'chat'} className={tab === 'chat' ? 'on' : ''} onClick={() => setTab('chat')}>
              <Icon name="chat" size={16} /> Chat {unread > 0 && <span className="badge">{unread}</span>}
            </button>
          </div>
          <div className={`vote-split vote-split--${tab}`}>
            <div className="vote-split__vote">{voteSection}</div>
            <div className="vote-split__chat">
              <VotingChat room={room} canWrite={active} />
            </div>
          </div>
        </>
      ) : (
        voteSection
      )}

      {active && <ReactionBar />}

      <div className="sticky-actions">
        {v.canVote ? (
          <Button size="lg" block variant="danger" icon="vote" disabled={!selected || sending} onClick={confirmVote}>
            {selected ? `Votar em ${candidates.find((c) => c.id === selected)?.name}` : 'Selecione um jogador'}
          </Button>
        ) : (
          <div className="waiting">
            <span className="dots"><i /><i /><i /></span>
            {voted ? 'Seu voto é secreto. Aguardando…' : 'Aguardando os votos'}
          </div>
        )}
      </div>
    </div>
  );
}
