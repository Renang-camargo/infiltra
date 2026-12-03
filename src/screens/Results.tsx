import { motion } from 'framer-motion';
import { useEffect } from 'react';
import type { RoomView } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { Avatar } from '../components/Avatar';
import { Confetti } from '../components/Feedback';
import { Button, Glass } from '../components/ui';
import { api } from '../net/client';
import { useSettings } from '../settings/settings';

const fmtDuration = (s: number) => `${Math.floor(s / 60)}min ${String(s % 60).padStart(2, '0')}s`;

export function Results({ room }: { room: RoomView }) {
  const r = room.result!;
  const settings = useSettings();
  const isHost = room.hostId === room.you;
  const myRole = room.private?.role;
  const iWon = myRole ? (r.winner === 'crew') === (myRole === 'crew') : null;
  const crewWon = r.winner === 'crew';

  useEffect(() => {
    playSfx(iWon === false ? 'lose' : 'win');
  }, [iWon]);

  return (
    <div className={`screen results ${crewWon ? 'results--crew' : 'results--impostors'}`}>
      {settings.richAnimations && !settings.reducedMotion && iWon !== false && <Confetti />}

      <motion.div className="results__hero" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 14 }}>
        <span className="kicker">{iWon === null ? 'Fim de partida' : iWon ? 'Vitória!' : 'Derrota'}</span>
        <h1 className="display">{crewWon ? 'OS JOGADORES COMUNS VENCERAM!' : 'OS IMPOSTORES VENCERAM!'}</h1>
        <p className="muted">{r.reason}</p>
      </motion.div>

      <div className="results__grid">
        <Glass className="results__secret" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <span className="kicker">Palavra secreta · {r.themeName}</span>
          <strong className="results__word">{r.word}</strong>
          <span className="muted small">{r.hint ? `Dica dos impostores: ${r.hint}` : 'Impostores jogaram sem dica'}</span>
        </Glass>

        <Glass className="results__impostors" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <span className="kicker">{r.impostors.length > 1 ? 'Os impostores eram' : 'O impostor era'}</span>
          <div className="results__imp-list">
            {r.impostors.map((p, i) => (
              <motion.div key={p.id} className="results__imp" initial={{ opacity: 0, rotateY: 90 }} animate={{ opacity: 1, rotateY: 0 }} transition={{ delay: 0.5 + i * 0.2 }}>
                <Avatar index={p.avatar} size={64} ring={p.color} />
                <span>{p.name}{p.id === room.you ? ' (você)' : ''}</span>
              </motion.div>
            ))}
          </div>
        </Glass>

        <Glass className="results__stats" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <span className="kicker">Estatísticas</span>
          <div className="stats">
            <div><strong>{fmtDuration(r.stats.durationSec)}</strong><span>duração</span></div>
            <div><strong>{r.stats.votingRounds}</strong><span>votações</span></div>
            <div><strong>{r.stats.totalVotes}</strong><span>votos</span></div>
            <div><strong>{r.stats.eliminations.length}</strong><span>eliminados</span></div>
            {room.settings.mode === 'online' && <div><strong>{r.stats.wordsSent}</strong><span>palavras</span></div>}
          </div>
          {r.stats.eliminations.length > 0 && (
            <ol className="timeline">
              {r.stats.eliminations.map((e, i) => (
                <li key={e.playerId}>
                  <span className="timeline__n">{i + 1}</span>
                  <Avatar index={e.avatar} size={28} ring={e.color} />
                  <span className="timeline__name">{e.name}</span>
                  {e.reason === 'timeout' && <span className="tag" title="Eliminado por tempo esgotado">⏱️ tempo</span>}
                  <span className={`tag ${e.wasImpostor ? 'tag--out' : ''}`}>{e.wasImpostor ? 'impostor' : 'inocente'}</span>
                </li>
              ))}
            </ol>
          )}
        </Glass>
      </div>

      <div className="sticky-actions results__actions">
        {isHost ? (
          <>
            <Button size="lg" block icon="sparkle" onClick={() => void api.start()}>Jogar novamente</Button>
            <Button block variant="secondary" icon="gear" onClick={() => void api.backToLobby()}>Ajustar sala</Button>
          </>
        ) : (
          <div className="waiting">
            <span className="dots"><i /><i /><i /></span>
            Aguardando o host iniciar uma nova partida
          </div>
        )}
        <Button block variant="ghost" icon="logout" onClick={() => void api.leaveRoom()}>Voltar ao menu</Button>
      </div>
    </div>
  );
}
