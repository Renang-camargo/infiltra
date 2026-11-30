import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { playSfx } from '../audio/audio';
import { Button, Glass, ScreenHeader } from '../components/ui';
import { api, useNet } from '../net/client';
import { currentProfile } from '../profile/profile';

const clean = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

export function Join({ onBack, initialCode = '' }: { onBack: () => void; initialCode?: string }) {
  const [code, setCode] = useState(clean(initialCode));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { conn } = useNet();
  const input = useRef<HTMLInputElement>(null);
  const autoTried = useRef(false);

  const submit = async (value = code) => {
    if (value.length !== 5) {
      setError('O código tem 5 caracteres.');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await api.joinRoom(value, currentProfile());
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      playSfx('error');
    }
  };

  // Validação automática: ao completar os 5 caracteres (ou abrir um link de convite), tenta entrar.
  useEffect(() => {
    if (code.length === 5 && conn === 'online' && !autoTried.current) {
      autoTried.current = true;
      void submit(code);
    }
    if (code.length < 5) autoTried.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, conn]);

  useEffect(() => {
    input.current?.focus();
  }, []);

  return (
    <div className="screen join">
      <ScreenHeader title="Entrar em uma sala" onBack={onBack} />
      <Glass className="join__card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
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
            {busy ? 'Entrando…' : 'Entrar'}
          </Button>
        </form>
        <p className="muted small center">Peça o código para quem criou a sala.</p>
      </Glass>
    </div>
  );
}
