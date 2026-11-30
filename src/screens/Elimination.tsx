import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { RoomView } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { Avatar } from '../components/Avatar';
import { useSettings, vibrate } from '../settings/settings';

/** Revelação do eliminado. Mostra apenas se era impostor — nunca a palavra ou a dica. */
export function Elimination({ room }: { room: RoomView }) {
  const e = room.elimination!;
  const settings = useSettings();
  const quick = settings.reducedMotion;
  const [verdict, setVerdict] = useState(quick);

  useEffect(() => {
    playSfx('eliminate');
    vibrate(120);
    const t = window.setTimeout(() => {
      setVerdict(true);
      playSfx(e.wasImpostor ? 'win' : 'lose');
    }, quick ? 0 : 2200);
    return () => window.clearTimeout(t);
  }, [e.playerId, e.wasImpostor, quick]);

  const isYou = e.playerId === room.you;

  return (
    <div className={`screen elimination ${verdict ? (e.wasImpostor ? 'elimination--caught' : 'elimination--innocent') : ''}`}>
      <div className="elimination__center">
        <motion.p className="kicker" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          Jogador eliminado{e.byLot ? ' · desempate por sorteio' : ` · ${e.votes} voto${e.votes === 1 ? '' : 's'}`}
        </motion.p>
        <motion.h1 className="display" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 15, delay: 0.15 }}>
          {isYou ? 'VOCÊ FOI ELIMINADO!' : <>VOCÊS ELIMINARAM <span style={{ color: e.color }}>{e.name.toUpperCase()}</span>!</>}
        </motion.h1>

        <motion.div
          className="elimination__avatar"
          initial={{ y: -60, opacity: 0, rotate: -10 }}
          animate={
            verdict
              ? { y: 0, opacity: 1, rotate: 0, scale: e.wasImpostor ? 1.08 : 0.94, filter: e.wasImpostor ? 'none' : 'grayscale(0.85)' }
              : { y: 0, opacity: 1, rotate: [0, -6, 6, -4, 4, 0] }
          }
          transition={verdict ? { type: 'spring', stiffness: 140 } : { duration: 1.4, delay: 0.4 }}
        >
          <Avatar index={e.avatar} size={150} ring={e.color} />
          {verdict && (
            <motion.span className={`verdict-stamp ${e.wasImpostor ? 'verdict-stamp--caught' : ''}`} initial={{ scale: 3, opacity: 0, rotate: -25 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }}>
              {e.wasImpostor ? 'IMPOSTOR' : 'INOCENTE'}
            </motion.span>
          )}
        </motion.div>

        <div className="elimination__verdict" aria-live="assertive">
          {verdict ? (
            <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              {isYou
                ? e.wasImpostor ? 'VOCÊ ERA UM IMPOSTOR!' : 'VOCÊ NÃO ERA O IMPOSTOR!'
                : e.wasImpostor ? `${e.name.toUpperCase()} ERA UM IMPOSTOR!` : `${e.name.toUpperCase()} NÃO ERA O IMPOSTOR!`}
            </motion.h2>
          ) : (
            <h2 className="suspense">
              Era o impostor?<span className="dots"><i /><i /><i /></span>
            </h2>
          )}
        </div>
      </div>
    </div>
  );
}
