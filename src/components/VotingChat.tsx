import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { CHAT_MAX } from '../../shared/rules';
import type { RoomView } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { api } from '../net/client';
import { Avatar } from './Avatar';
import { Icon } from './Icon';

const hhmm = (t: number) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Chat coletivo da votação (modo online). Só jogadores ativos escrevem; moderação no servidor. */
export function VotingChat({ room, canWrite }: { room: RoomView; canWrite: boolean }) {
  const messages = room.chat ?? [];
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const lastCount = useRef(messages.length);

  // rolagem automática para as mensagens mais recentes
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    if (messages.length > lastCount.current && messages.at(-1)?.playerId !== room.you) playSfx('message');
    lastCount.current = messages.length;
  }, [messages.length, messages, room.you]);

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    const res = await api.sendChat(t);
    setSending(false);
    if (res.ok) setText('');
    else {
      setError(res.error);
      playSfx('error');
    }
  };

  return (
    <section className="chat glass" aria-label="Chat da votação">
      <div className="chat__list" ref={list} role="log" aria-live="polite">
        {messages.length === 0 && <p className="muted small center">Discutam as palavras enviadas. Quem parece não saber o assunto?</p>}
        <AnimatePresence initial={false}>
          {messages.map((m) => {
            const p = room.players.find((x) => x.id === m.playerId);
            const mine = m.playerId === room.you;
            return (
              <motion.div
                key={m.id}
                className={`chat__msg ${mine ? 'chat__msg--mine' : ''} ${m.reaction ? 'chat__msg--reaction' : ''}`}
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                style={{ ['--pc' as string]: p?.color ?? 'var(--border)' }}
              >
                {p && <Avatar index={p.avatar} size={30} ring={p.color} />}
                <div className="chat__bubble">
                  <div className="chat__meta">
                    <strong>{p?.name ?? 'Saiu'}</strong>
                    <time dateTime={new Date(m.at).toISOString()}>{hhmm(m.at)}</time>
                  </div>
                  <p>{m.text}</p>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      {canWrite ? (
        <form
          className="chat__form"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            className="text-input"
            value={text}
            maxLength={CHAT_MAX}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            placeholder="Escreva para todos…"
            autoComplete="off"
            enterKeyHint="send"
            aria-label="Mensagem"
          />
          <button type="submit" className="send-btn" disabled={!text.trim() || sending} aria-label="Enviar mensagem">
            <Icon name="send" size={20} />
          </button>
        </form>
      ) : (
        <p className="muted small center chat__readonly">Somente jogadores ativos podem escrever.</p>
      )}
      {error && <p className="form-error small">{error}</p>}
    </section>
  );
}
