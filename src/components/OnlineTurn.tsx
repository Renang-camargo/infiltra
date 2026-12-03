import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { TURN_WORD_MAX } from '../../shared/rules';
import type { RoomView } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { api } from '../net/client';
import { vibrate } from '../settings/settings';
import { Avatar } from './Avatar';
import { Countdown } from './Countdown';
import { Icon } from './Icon';

/** Jogador da vez + cronômetro de 30 s + campo de resposta (só para quem está na vez). */
export function TurnPanel({ room }: { room: RoomView }) {
  const turn = room.turn;
  const [word, setWord] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const mine = turn?.currentId === room.you;
  const current = room.players.find((p) => p.id === turn?.currentId);
  const turnKey = turn ? `${turn.round}-${turn.currentId}` : '';

  useEffect(() => {
    setWord('');
    setError(null);
    if (mine) {
      playSfx('turn');
      vibrate([40, 40, 40]);
      input.current?.focus({ preventScroll: true });
    }
  }, [turnKey, mine]);

  if (!turn || !current) return null;

  const submit = async () => {
    if (!word.trim() || sending) return;
    setSending(true);
    const res = await api.submitWord(word.trim());
    setSending(false);
    if (!res.ok) {
      setError(res.error);
      playSfx('error');
    } else {
      playSfx('vote');
    }
  };

  const position = turn.order.indexOf(turn.currentId) + 1;

  return (
    <motion.section layout className={`turn-panel glass ${mine ? 'turn-panel--mine' : ''}`} aria-live="polite">
      <div className="turn-panel__head">
        <AnimatePresence mode="wait">
          <motion.div key={turnKey} className="turn-panel__who" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <Avatar index={current.avatar} size={52} ring={current.color} />
            <div>
              <span className="kicker">Rodada {turn.round} · vez {position}/{turn.order.length}</span>
              <strong>{mine ? 'Sua vez!' : current.name}</strong>
              <small className="muted">{mine ? 'Escreva uma palavra ligada ao assunto' : 'está pensando em uma palavra…'}</small>
            </div>
          </motion.div>
        </AnimatePresence>
        <Countdown endsAt={turn.endsAt} durationMs={turn.durationMs} size={60} label="Tempo do turno" tick={mine} />
      </div>
      {mine && (
        <form
          className="turn-panel__form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <input
            ref={input}
            className={`text-input ${error ? 'text-input--error' : ''}`}
            value={word}
            maxLength={TURN_WORD_MAX}
            onChange={(e) => {
              setWord(e.target.value.replace(/\s/g, ''));
              setError(null);
            }}
            placeholder="Uma palavra…"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="Sua palavra"
            aria-invalid={!!error}
          />
          <button type="submit" className="send-btn" disabled={!word.trim() || sending} aria-label="Enviar palavra">
            <Icon name="send" size={20} />
          </button>
        </form>
      )}
      {mine && error && <p className="form-error small">{error}</p>}
      {mine && !error && <p className="muted small">Sem frases, números ou palavras repetidas. Se o tempo acabar, você é eliminado.</p>}
    </motion.section>
  );
}

/** Palavras enviadas na partida, por rodada, com o autor de cada uma. */
export function WordsFeed({ room }: { room: RoomView }) {
  const rounds = [...new Set(room.words.map((w) => w.round))].sort((a, b) => b - a);
  if (rounds.length === 0) {
    return <p className="muted small center words-empty">As palavras enviadas aparecem aqui em tempo real.</p>;
  }
  return (
    <div className="words-feed">
      {rounds.map((round) => (
        <div key={round} className="words-feed__round">
          <span className="kicker">Rodada {round}</span>
          <ul>
            <AnimatePresence initial={false}>
              {room.words
                .filter((w) => w.round === round)
                .map((w) => {
                  const p = room.players.find((x) => x.id === w.playerId);
                  return (
                    <motion.li key={`${w.round}-${w.playerId}-${w.word}`} layout initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} style={{ ['--pc' as string]: p?.color ?? 'var(--border)' }}>
                      {p && <Avatar index={p.avatar} size={26} ring={p.color} />}
                      <span className="words-feed__name">{p?.name ?? 'Saiu'}</span>
                      <strong>{w.word}</strong>
                    </motion.li>
                  );
                })}
            </AnimatePresence>
          </ul>
        </div>
      ))}
    </div>
  );
}
