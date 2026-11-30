import { AnimatePresence, motion } from 'framer-motion';
import type { RoomView } from '../../shared/types';
import { Icon } from '../components/Icon';
import { PlayerCard } from '../components/PlayerCard';
import { SecretPeek } from '../components/SecretPeek';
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
        <span className="kicker">{label}</span>
        <strong>Partida #{room.matchNumber}</strong>
      </div>
      <span className="code-badge" title="Código da sala">{room.code}</span>
    </header>
  );
}

export function Match({ room }: { room: RoomView }) {
  const me = room.players.find((p) => p.id === room.you);
  const active = room.players.filter((p) => p.inGame && !p.eliminated);
  const eliminated = !!me?.eliminated;
  const spectator = !me?.inGame;
  const canRequest = !eliminated && !spectator && !room.iRequestedVote;

  return (
    <div className="screen match">
      <MatchHeader room={room} label="Investigação" />

      <AnimatePresence>
        {room.notice && (
          <motion.div className="notice" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {room.notice}
          </motion.div>
        )}
      </AnimatePresence>

      {eliminated && (
        <div className="notice notice--out">
          Você foi eliminado. Continue acompanhando — mas sem votar.
        </div>
      )}
      {spectator && <div className="notice">Você está assistindo esta partida. Entra na próxima!</div>}

      {!spectator && <SecretPeek info={room.private} />}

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
