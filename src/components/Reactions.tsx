import { AnimatePresence, motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { REACTIONS } from '../../shared/rules';
import type { RoomView } from '../../shared/types';
import { api, toast, useReactions } from '../net/client';
import { vibrate } from '../settings/settings';
import { Avatar } from './Avatar';

/** Barra de reações rápidas (lista fechada de emojis, com intervalo mínimo entre envios). */
export function ReactionBar({ disabled }: { disabled?: boolean }) {
  const [cooling, setCooling] = useState(false);
  const busy = useRef(false);
  const send = async (emoji: string) => {
    if (disabled || busy.current) return;
    busy.current = true;
    setCooling(true);
    vibrate(10);
    const res = await api.sendReaction(emoji);
    if (!res.ok) toast(res.error, 'info');
    window.setTimeout(() => {
      busy.current = false;
      setCooling(false);
    }, 1000);
  };
  return (
    <div className={`reaction-bar ${cooling ? 'reaction-bar--cooling' : ''}`} role="group" aria-label="Reações rápidas">
      {REACTIONS.map((e) => (
        <motion.button key={e} type="button" whileTap={{ scale: 1.35 }} disabled={disabled} onClick={() => send(e)} aria-label={`Reagir com ${e}`}>
          {e}
        </motion.button>
      ))}
    </div>
  );
}

/** Reação mais recente de um jogador (para o balão sobre o avatar). */
export function useLatestReaction(playerId: string) {
  const list = useReactions();
  for (let i = list.length - 1; i >= 0; i--) if (list[i].playerId === playerId) return list[i];
  return null;
}

/** Balão animado sobre o avatar do jogador. */
export function ReactionBubble({ playerId }: { playerId: string }) {
  const r = useLatestReaction(playerId);
  return (
    <AnimatePresence>
      {r && (
        <motion.span
          key={r.id}
          className="reaction-bubble"
          initial={{ opacity: 0, y: 10, scale: 0.4 }}
          animate={{ opacity: 1, y: -6, scale: 1 }}
          exit={{ opacity: 0, y: -24, scale: 0.6 }}
          transition={{ type: 'spring', stiffness: 400, damping: 18 }}
          aria-hidden="true"
        >
          {r.emoji}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** Fluxo flutuante com avatar + emoji (visível em qualquer tela da partida). */
export function ReactionStream({ room }: { room: RoomView }) {
  const list = useReactions();
  return (
    <div className="reaction-stream" aria-live="off">
      <AnimatePresence>
        {list.slice(-5).map((r) => {
          const p = room.players.find((x) => x.id === r.playerId);
          if (!p) return null;
          return (
            <motion.div
              key={r.id}
              className="reaction-stream__item"
              initial={{ opacity: 0, x: 40, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            >
              <Avatar index={p.avatar} size={28} ring={p.color} />
              <span className="reaction-stream__emoji">{r.emoji}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
