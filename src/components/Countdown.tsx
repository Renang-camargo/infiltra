import { useEffect, useRef, useState } from 'react';
import { playSfx } from '../audio/audio';
import { serverNow } from '../net/client';

/** Segundos restantes até `endsAt` (relógio do servidor), atualizados várias vezes por segundo. */
export function useRemaining(endsAt: number | null | undefined): number {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    if (!endsAt) return;
    const id = window.setInterval(() => setNow(serverNow()), 200);
    return () => window.clearInterval(id);
  }, [endsAt]);
  if (!endsAt) return 0;
  return Math.max(0, (endsAt - now) / 1000);
}

const fmt = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.ceil(s)}`);

/** Anel de contagem regressiva (fica vermelho e pulsa nos últimos segundos). */
export function Countdown({ endsAt, durationMs, size = 64, label, tick = false }: {
  endsAt: number;
  durationMs: number;
  size?: number;
  label?: string;
  tick?: boolean;
}) {
  const remaining = useRemaining(endsAt);
  const total = durationMs / 1000;
  const pct = Math.max(0, Math.min(1, remaining / total));
  const urgent = remaining <= Math.min(10, total / 3);
  const r = 26;
  const c = 2 * Math.PI * r;
  const lastTick = useRef(-1);
  useEffect(() => {
    const s = Math.ceil(remaining);
    if (tick && urgent && s > 0 && s !== lastTick.current) {
      lastTick.current = s;
      playSfx('tick');
    }
  }, [remaining, tick, urgent]);
  return (
    <div className={`countdown ${urgent ? 'countdown--urgent' : ''}`} style={{ width: size, height: size }} role="timer" aria-label={`${label ?? 'Tempo restante'}: ${Math.ceil(remaining)} segundos`}>
      <svg viewBox="0 0 60 60" width={size} height={size} aria-hidden="true">
        <circle cx="30" cy="30" r={r} className="countdown__track" />
        <circle cx="30" cy="30" r={r} className="countdown__bar" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <span className="countdown__value">{fmt(remaining)}</span>
    </div>
  );
}
