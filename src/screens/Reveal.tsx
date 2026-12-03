import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { RoomView } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { Avatar } from '../components/Avatar';
import { Icon } from '../components/Icon';
import { EyeToggle, SecretText, useSecretVisibility } from '../components/SecretCard';
import { Button } from '../components/ui';
import { api } from '../net/client';
import { useSettings, vibrate } from '../settings/settings';

type Stage = 'shuffling' | 'hidden' | 'revealed';

/** Revelação individual do papel: embaralhamento → carta virada → giro com suspense. */
export function Reveal({ room }: { room: RoomView }) {
  const settings = useSettings();
  const quick = settings.reducedMotion || !settings.richAnimations;
  const [stage, setStage] = useState<Stage>(quick ? 'hidden' : 'shuffling');
  const me = room.players.find((p) => p.id === room.you);
  const priv = room.private;
  const isImpostor = priv?.role === 'impostor';
  const participants = room.players.filter((p) => p.inGame);
  const { visible, toggle } = useSecretVisibility(room.matchNumber);
  const readyCount = participants.filter((p) => p.ready).length;

  useEffect(() => {
    if (stage !== 'shuffling') return;
    playSfx('shuffle');
    const t = window.setTimeout(() => setStage('hidden'), 1900);
    return () => window.clearTimeout(t);
  }, [stage]);

  const flip = () => {
    if (stage !== 'hidden') return;
    setStage('revealed');
    playSfx(isImpostor ? 'impostor' : 'reveal');
    vibrate(isImpostor ? [60, 40, 120] : 40);
  };

  if (!priv || !me?.inGame) {
    return (
      <div className="screen reveal">
        <div className="reveal__center">
          <h1 className="display">Partida em andamento</h1>
          <p className="muted">Você entrou depois do sorteio. Acompanhe e jogue a próxima!</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`screen reveal ${stage === 'revealed' ? (isImpostor ? 'reveal--impostor' : 'reveal--crew') : ''}`}>
      <div className="reveal__center">
        <AnimatePresence mode="wait">
          {stage === 'shuffling' && (
            <motion.div key="shuffle" className="shuffle" exit={{ opacity: 0, scale: 0.8 }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <motion.div
                  key={i}
                  className="shuffle__card"
                  animate={{
                    x: [0, (i - 2) * 46, (2 - i) * 30, 0],
                    rotate: [0, (i - 2) * 12, (2 - i) * 8, 0],
                    y: [0, -20 + i * 6, 10, 0],
                  }}
                  transition={{ duration: 1.6, ease: 'easeInOut', repeat: 0 }}
                >
                  <Icon name="mask" size={36} />
                </motion.div>
              ))}
              <p className="shuffle__label">Sorteando papéis…</p>
            </motion.div>
          )}

          {stage !== 'shuffling' && (
            <motion.div key="card" className="role-card-wrap" initial={{ opacity: 0, y: 40, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
              <motion.button
                className="role-card"
                onClick={flip}
                animate={{ rotateY: stage === 'revealed' ? 180 : 0 }}
                transition={{ duration: quick ? 0.01 : 0.9, ease: [0.4, 0, 0.2, 1] }}
                aria-label={stage === 'hidden' ? 'Toque para revelar seu papel' : 'Seu papel'}
                aria-live="polite"
              >
                <div className="role-card__face role-card__back">
                  <motion.div animate={quick ? undefined : { scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: 1.8 }}>
                    <Icon name="eye" size={56} />
                  </motion.div>
                  <strong>Toque para revelar</strong>
                  <small>Não deixe ninguém ver sua tela</small>
                </div>
                <div className="role-card__face role-card__front">
                  {isImpostor ? (
                    <>
                      <span className="role-card__kicker danger">Atenção</span>
                      <h2 className="role-card__title">VOCÊ É O IMPOSTOR</h2>
                      {priv.hint ? (
                        <div className="secret">
                          <span>Sua dica</span>
                          <SecretText text={priv.hint} visible={visible} />
                        </div>
                      ) : (
                        <div className="secret secret--none">
                          <span>Sem dica nesta partida</span>
                          <strong>Blefe!</strong>
                        </div>
                      )}
                      <p className="role-card__tip">Descubra a palavra pelas falas dos outros e não seja pego.</p>
                    </>
                  ) : (
                    <>
                      <span className="role-card__kicker">Tudo certo</span>
                      <h2 className="role-card__title">VOCÊ NÃO É O IMPOSTOR</h2>
                      <div className="secret">
                        <span>{priv.themeName}</span>
                        <SecretText text={priv.word ?? ''} visible={visible} />
                      </div>
                      <p className="role-card__tip">Fale sobre a palavra sem entregá-la ao impostor.</p>
                    </>
                  )}
                </div>
              </motion.button>
              {stage === 'revealed' && (
                <motion.div className="reveal__eye" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
                  <EyeToggle visible={visible} onToggle={toggle} />
                  <small className="muted">{visible ? 'Esconda antes de passar o celular ou mostrar a tela.' : 'Sua informação está oculta. Toque para ver de novo.'}</small>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="sticky-actions">
        {me.ready ? (
          <div className="waiting">
            <span className="dots"><i /><i /><i /></span>
            Aguardando os outros ({readyCount}/{participants.length})
          </div>
        ) : (
          <Button size="lg" block icon="check" disabled={stage !== 'revealed'} onClick={() => void api.ready()}>
            {stage === 'revealed' ? 'Entendi, estou pronto' : 'Revele seu papel primeiro'}
          </Button>
        )}
        <div className="ready-row" aria-label="Jogadores prontos">
          {participants.map((p) => (
            <motion.span key={p.id} className={`ready-dot ${p.ready ? 'ready-dot--on' : ''}`} animate={{ scale: p.ready ? [1, 1.25, 1] : 1 }} title={p.name}>
              <Avatar index={p.avatar} size={30} ring={p.ready ? p.color : undefined} dimmed={!p.ready} />
            </motion.span>
          ))}
        </div>
      </div>
    </div>
  );
}
