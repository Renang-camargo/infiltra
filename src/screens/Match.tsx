import { AnimatePresence, motion } from 'framer-motion';
import type { RoomView } from '../../shared/types';
import { Icon } from '../components/Icon';
import { TurnPanel, WordsFeed } from '../components/OnlineTurn';
import { PlayerCard } from '../components/PlayerCard';
import { ReactionBar } from '../components/Reactions';
import { SecretCard } from '../components/SecretCard';
import { Button, Glass, IconButton, ProgressBar } from '../components/ui';
import { api } from '../net/client';

export function confirmLeaveMatch() {
  if (confirm('Sair da partida? Você não poderá voltar a esta rodada.')) void api.leaveRoom();
}

export function MatchHeader({ room, label }: { room: RoomView; label: string }) {
  return (
    <header className="match-header">
      <IconButton icon="logout" label="Sair da sala" onClick={confirmLeaveMatch} />
      <div className="match-header__title">
        <span className="kicker">{label} · {room.settings.mode === 'online' ? 'online' : 'local'}</span>
        <strong>Partida #{room.matchNumber}</strong>
      </div>
      <div className="match-header__right">
        <span className="code-badge" title="Código da sala">{room.code}</span>
        <span
          className={`elim-pill ${room.eliminationsCount >= room.eliminationTarget - 1 ? 'elim-pill--danger' : ''}`}
          title={`Os impostores vencem com ${room.eliminationTarget} eliminações`}
          aria-label={`Eliminações: ${room.eliminationsCount} de ${room.eliminationTarget}`}
        >
          ☠ {room.eliminationsCount}/{room.eliminationTarget}
        </span>
      </div>
    </header>
  );
}

export function MatchNotices({ room }: { room: RoomView }) {
  const me = room.players.find((p) => p.id === room.you);
  return (
    <>
      <AnimatePresence>
        {room.notice && (
          <motion.div key={room.notice} className={`notice ${/tempo esgotado/i.test(room.notice) ? 'notice--out' : ''}`} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {room.notice}
          </motion.div>
        )}
      </AnimatePresence>
      {me?.eliminated && <div className="notice notice--out">Você foi eliminado. Continue acompanhando — mas sem votar.</div>}
      {!me?.inGame && <div className="notice">Você está assistindo esta partida. Entra na próxima!</div>}
    </>
  );
}

export function Match({ room }: { room: RoomView }) {
  const me = room.players.find((p) => p.id === room.you);
  const active = room.players.filter((p) => p.inGame && !p.eliminated);
  const eliminated = !!me?.eliminated;
  const spectator = !me?.inGame;
  const canRequest = !eliminated && !spectator && !room.iRequestedVote;
  const online = room.settings.mode === 'online';

  return (
    <div className={`screen match ${online ? 'match--online' : ''}`}>
      <MatchHeader room={room} label="Investigação" />
      <MatchNotices room={room} />

      {!spectator && <SecretCard info={room.private} matchNumber={room.matchNumber} />}

      {online ? (
        <div className="online-grid">
          <div className="online-grid__main">
            <TurnPanel room={room} />
            <Glass className="words-card">
              <div className="section-head">
                <h2 className="section-title">Palavras enviadas</h2>
                <span className="count-pill"><Icon name="pen" size={14} /> {room.words.length}</span>
              </div>
              <WordsFeed room={room} />
            </Glass>
          </div>
          <div className="online-grid__side">
            <div className="section-head">
              <h2 className="section-title">Jogadores</h2>
              <span className="count-pill"><Icon name="users" size={14} /> {active.length} ativos</span>
            </div>
            <div className="players-grid players-grid--compact">
              {room.players.map((p, i) => (
                <PlayerCard key={p.id} player={p} index={i} isYou={p.id === room.you} badge={room.turn?.currentId === p.id ? <span className="tag tag--turn">na vez</span> : undefined} />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <>
          <Glass className="howto">
            <ol>
              <li>Em ordem, cada um diz <strong>uma palavra</strong> ligada ao segredo.</li>
              <li>Desconfiou de alguém? Peça a votação.</li>
              <li>Com mais de 70% dos pedidos, a votação abre.</li>
            </ol>
          </Glass>
          <div className="section-head">
            <h2 className="section-title">Jogadores</h2>
            <span className="count-pill"><Icon name="users" size={14} /> {active.length} ativos</span>
          </div>
          <div className="players-grid">
            {room.players.map((p, i) => (
              <PlayerCard key={p.id} player={p} index={i} isYou={p.id === room.you} />
            ))}
          </div>
        </>
      )}

      {!eliminated && !spectator && <ReactionBar />}

      <div className="sticky-actions vote-request">
        <div className="vote-request__info">
          <span>Pedidos de votação</span>
          <strong>{room.voteRequests}/{room.voteThreshold}</strong>
        </div>
        <ProgressBar value={room.voteRequests} max={room.voteThreshold} label="Pedidos de votação" />
        {!eliminated && !spectator && (
          <Button size="lg" block variant={room.iRequestedVote ? 'secondary' : 'danger'} icon={room.iRequestedVote ? 'check' : 'hand'} disabled={!canRequest} onClick={() => void api.requestVote()}>
            {room.iRequestedVote ? 'Pedido enviado' : 'Solicitar votação'}
          </Button>
        )}
      </div>
    </div>
  );
}
