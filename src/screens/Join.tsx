import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { RoomPreview } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { Icon } from '../components/Icon';
import { modeLabel } from '../components/ModeCards';
import { ProfileEditor } from '../components/ProfileEditor';
import { Button, Glass, ScreenHeader } from '../components/ui';
import { api, useNet } from '../net/client';
import { currentProfile, saveProfile } from '../profile/profile';

const clean = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

/**
 * Entrar em uma sala em duas etapas:
 * 1) código → o servidor verifica se a sala existe e tem vaga;
 * 2) personalização (nome + personagem) → só então entra na sala.
 */
export function Join({ onBack, initialCode = '' }: { onBack: () => void; initialCode?: string }) {
  const [code, setCode] = useState(clean(initialCode));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const { conn } = useNet();
  const input = useRef<HTMLInputElement>(null);
  const autoTried = useRef(false);

  const check = async (value = code) => {
    if (value.length !== 5) {
      setError('O código tem 5 caracteres.');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await api.checkRoom(value);
    setBusy(false);
    if (res.ok) {
      playSfx('join');
      setPreview(res.room);
    } else {
      setError(res.error);
      playSfx('error');
    }
  };

  const join = async (p: { name: string; avatar: number }) => {
    if (!preview) return;
    saveProfile(p);
    setBusy(true);
    const res = await api.joinRoom(preview.code, p);
    setBusy(false);
    if (!res.ok) {
      // a sala pode ter lotado ou começado enquanto o jogador se personalizava
      setPreview(null);
      setError(res.error);
      playSfx('error');
    }
  };

  // Validação automática: ao completar os 5 caracteres (ou abrir um link de convite), verifica a sala.
  useEffect(() => {
    if (code.length === 5 && conn === 'online' && !autoTried.current && !preview) {
      autoTried.current = true;
      void check(code);
    }
    if (code.length < 5) autoTried.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, conn]);

  useEffect(() => {
    if (!preview) input.current?.focus();
  }, [preview]);

  if (preview) {
    return (
      <div className="screen join profile">
        <ScreenHeader title="Antes de entrar" onBack={() => setPreview(null)} />
        <ProfileEditor
          initial={currentProfile()}
          confirmLabel={busy ? 'Entrando…' : 'Confirmar e entrar'}
          busy={busy}
          onConfirm={(p) => void join(p)}
          header={
            <Glass className="join-preview" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
              <span className="code-badge">{preview.code}</span>
              <div>
                <strong>Sala de {preview.hostName || 'um amigo'}</strong>
                <small className="muted">
                  <Icon name={preview.mode === 'online' ? 'globe' : 'sofa'} size={13} /> {modeLabel(preview.mode)} · {preview.players}/{preview.maxPlayers} jogadores
                </small>
              </div>
            </Glass>
          }
        />
      </div>
    );
  }

  return (
    <div className="screen join">
      <ScreenHeader title="Entrar em uma sala" onBack={onBack} />
      <Glass className="join__card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void check();
          }}
        >
          <label htmlFor="room-code" className="field-label">Código da sala</label>
          <div className="code-input-wrap">
            <input
              ref={input}
              id="room-code"
              className={`code-input ${error ? 'code-input--error' : ''}`}
              value={code}
              onChange={(e) => {
                setCode(clean(e.target.value));
                setError(null);
              }}
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              maxLength={8}
              placeholder="•••••"
              aria-invalid={!!error}
              aria-describedby="code-error"
            />
            <div className="code-slots" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => (
                <span key={i} className={i < code.length ? 'filled' : ''} />
              ))}
            </div>
          </div>
          <AnimatePresence>
            {error && (
              <motion.p id="code-error" className="form-error" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 0] }} exit={{ opacity: 0 }}>
                {error}
              </motion.p>
            )}
          </AnimatePresence>
          <Button type="submit" size="lg" block icon="door" disabled={busy || code.length !== 5 || conn !== 'online'}>
            {busy ? 'Verificando…' : 'Continuar'}
          </Button>
        </form>
        <p className="muted small center">Peça o código para quem criou a sala.</p>
      </Glass>
    </div>
  );
}
