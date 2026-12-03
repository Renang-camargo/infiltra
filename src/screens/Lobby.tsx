import { AnimatePresence, motion } from 'framer-motion';
import { MAX_IMPOSTORS, MAX_PLAYERS, MIN_IMPOSTORS, MIN_PLAYERS, eliminationTarget, maxImpostorsFor } from '../../shared/rules';
import { THEMES } from '../../shared/themes';
import type { RoomView } from '../../shared/types';
import { playSfx } from '../audio/audio';
import { Icon } from '../components/Icon';
import { ModeCards } from '../components/ModeCards';
import { PlayerCard } from '../components/PlayerCard';
import { Button, Glass, IconButton, ScreenHeader, Stepper, Toggle } from '../components/ui';
import { copyCode, shareRoom } from '../lib/share';
import { api } from '../net/client';

export function Lobby({ room, onProfile }: { room: RoomView; onProfile: () => void }) {
  const isHost = room.hostId === room.you;
  const { settings } = room;
  const connected = room.players.filter((p) => p.connected).length;
  const maxImp = maxImpostorsFor(connected);

  let blocker: string | null = null;
  if (connected < MIN_PLAYERS) blocker = `Aguardando jogadores (mínimo ${MIN_PLAYERS})`;
  else if (settings.impostors > maxImp) blocker = `Com ${connected} jogadores, use no máximo ${maxImp} impostor(es)`;
  else if (settings.themes.length === 0) blocker = 'Selecione pelo menos um tema';

  const toggleTheme = (id: string) => {
    const has = settings.themes.includes(id);
    if (has && settings.themes.length === 1) return;
    void api.updateSettings({ themes: has ? settings.themes.filter((t) => t !== id) : [...settings.themes, id] });
  };

  const leave = () => {
    if (confirm('Sair da sala?')) void api.leaveRoom();
  };

  return (
    <div className="screen lobby">
      <ScreenHeader
        onBack={leave}
        title="Sala de espera"
        right={<IconButton icon="edit" label="Editar perfil" onClick={onProfile} />}
      />

      <Glass className="room-code" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
        <span className="room-code__label">Código da sala</span>
        <button className="room-code__value" onClick={() => copyCode(room.code)} aria-label={`Copiar código ${room.code}`}>
          {room.code.split('').map((ch, i) => (
            <motion.span key={i} initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ delay: 0.1 + i * 0.07 }}>
              {ch}
            </motion.span>
          ))}
        </button>
        <div className="room-code__actions">
          <Button variant="secondary" icon="copy" onClick={() => copyCode(room.code)}>Copiar</Button>
          <Button variant="secondary" icon="share" onClick={() => shareRoom(room.code)}>Convidar</Button>
        </div>
      </Glass>

      <div className="lobby__grid">
        <section>
          <div className="section-head">
            <h2 className="section-title">Jogadores</h2>
            <span className="count-pill">
              <Icon name="users" size={14} /> {room.players.length}/{settings.maxPlayers}
            </span>
          </div>
          <div className="players-grid">
            <AnimatePresence initial={false}>
              {room.players.map((p, i) => (
                <PlayerCard
                  key={p.id}
                  player={p}
                  index={i}
                  isYou={p.id === room.you}
                  action={
                    isHost && p.id !== room.you ? (
                      <button
                        className="kick-btn"
                        aria-label={`Remover ${p.name}`}
                        title={`Remover ${p.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Remover ${p.name} da sala?`)) void api.kick(p.id);
                        }}
                      >
                        <Icon name="x" size={14} />
                      </button>
                    ) : undefined
                  }
                />
              ))}
              {Array.from({ length: Math.max(0, Math.min(3, settings.maxPlayers - room.players.length)) }, (_, i) => (
                <motion.div key={`empty-${i}`} className="player-card player-card--empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <div className="empty-seat"><Icon name="plus" size={20} /></div>
                  <div className="player-card__name muted">Vaga livre</div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>

        <Glass className="lobby__settings">
          <div className="section-head">
            <h2 className="section-title">Configurações da partida</h2>
            {!isHost && <span className="tag">só o host altera</span>}
          </div>
          <h3 className="field-label">Modo de jogo</h3>
          <ModeCards compact value={settings.mode} disabled={!isHost} onChange={(m) => m !== settings.mode && void api.updateSettings({ mode: m })} />
          <Stepper
            label="Máximo de jogadores"
            value={settings.maxPlayers}
            min={Math.max(MIN_PLAYERS, room.players.length)}
            max={MAX_PLAYERS}
            disabled={!isHost}
            onChange={(v) => void api.updateSettings({ maxPlayers: v })}
          />
          <Stepper
            label="Impostores"
            hint={`${connected < MIN_PLAYERS ? `Mínimo de ${MIN_PLAYERS} jogadores` : `Com ${connected} jogadores: até ${maxImp}`} · vencem com ${eliminationTarget(settings.impostors)} eliminações`}
            value={settings.impostors}
            min={MIN_IMPOSTORS}
            max={MAX_IMPOSTORS}
            disabled={!isHost}
            onChange={(v) => void api.updateSettings({ impostors: v })}
          />
          <fieldset disabled={!isHost} className="plain-fieldset">
            <Toggle
              label="Dica para os impostores"
              description="Uma palavra relacionada ao segredo, sem entregá-lo"
              checked={settings.impostorHint}
              onChange={(v) => void api.updateSettings({ impostorHint: v })}
            />
          </fieldset>
          <div className="section-head">
            <h3 className="field-label">Temas ({settings.themes.length}/{THEMES.length})</h3>
            {isHost && (
              <button
                className="link-btn"
                onClick={() => {
                  playSfx('click');
                  void api.updateSettings({ themes: settings.themes.length === THEMES.length ? [THEMES[0].id] : THEMES.map((t) => t.id) });
                }}
              >
                {settings.themes.length === THEMES.length ? 'Limpar' : 'Todos'}
              </button>
            )}
          </div>
          <div className="theme-chips">
            {THEMES.map((t) => {
              const on = settings.themes.includes(t.id);
              return (
                <motion.button
                  key={t.id}
                  className={`chip ${on ? 'chip--on' : ''}`}
                  disabled={!isHost}
                  aria-pressed={on}
                  whileTap={isHost ? { scale: 0.92 } : undefined}
                  onClick={() => {
                    playSfx('click');
                    toggleTheme(t.id);
                  }}
                >
                  <span aria-hidden="true">{t.icon}</span> {t.name}
                </motion.button>
              );
            })}
          </div>
        </Glass>
      </div>

      <div className="sticky-actions">
        {isHost ? (
          <>
            <Button size="lg" block icon="mask" disabled={!!blocker} onClick={() => void api.start()}>
              Iniciar partida
            </Button>
            {blocker && <p className="muted small center">{blocker}</p>}
          </>
        ) : (
          <div className="waiting">
            <span className="dots"><i /><i /><i /></span>
            Aguardando o host iniciar a partida
          </div>
        )}
      </div>
    </div>
  );
}
