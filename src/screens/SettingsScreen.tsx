import { playSfx } from '../audio/audio';
import { Glass, ScreenHeader, Toggle } from '../components/ui';
import { updateSettings, useSettings } from '../settings/settings';

export function SettingsScreen({ onClose }: { onClose: () => void }) {
  const s = useSettings();
  return (
    <div className="screen settings">
      <ScreenHeader title="Configurações" onBack={onClose} />

      <Glass className="settings__group" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
        <h2 className="section-title">Aparência</h2>
        <div className="segmented" role="radiogroup" aria-label="Tema">
          {(['dark', 'light'] as const).map((t) => (
            <button
              key={t}
              role="radio"
              aria-checked={s.theme === t}
              className={s.theme === t ? 'on' : ''}
              onClick={() => {
                playSfx('click');
                updateSettings({ theme: t });
              }}
            >
              {t === 'dark' ? '🌙 Escuro' : '☀️ Claro'}
            </button>
          ))}
        </div>
        <Toggle label="Animações elaboradas" description="Efeitos de suspense, partículas e confete" checked={s.richAnimations} onChange={(v) => updateSettings({ richAnimations: v })} />
      </Glass>

      <Glass className="settings__group" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <h2 className="section-title">Som</h2>
        <Toggle label="Música de suspense" description="Toca durante as partidas e fica mais tensa na votação" checked={s.music} onChange={(v) => updateSettings({ music: v })} />
        <label className={`slider-row ${s.music ? '' : 'slider-row--off'}`}>
          <span className="toggle-row__label">Volume da música</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={s.musicVolume}
            disabled={!s.music}
            onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
            aria-valuetext={`${Math.round(s.musicVolume * 100)}%`}
          />
          <output>{Math.round(s.musicVolume * 100)}%</output>
        </label>
        <Toggle label="Efeitos sonoros" checked={s.sfx} onChange={(v) => updateSettings({ sfx: v })} />
        <label className="slider-row">
          <span className="toggle-row__label">Volume geral</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={s.volume}
            onChange={(e) => updateSettings({ volume: Number(e.target.value) })}
            onPointerUp={() => playSfx('click')}
            aria-valuetext={`${Math.round(s.volume * 100)}%`}
          />
          <output>{Math.round(s.volume * 100)}%</output>
        </label>
      </Glass>

      <Glass className="settings__group" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <h2 className="section-title">Acessibilidade</h2>
        <Toggle label="Reduzir movimento" description="Desativa transições e animações" checked={s.reducedMotion} onChange={(v) => updateSettings({ reducedMotion: v })} />
        <Toggle label="Texto maior" checked={s.largeText} onChange={(v) => updateSettings({ largeText: v })} />
        <Toggle label="Alto contraste" checked={s.highContrast} onChange={(v) => updateSettings({ highContrast: v })} />
        <Toggle label="Vibração" description="Feedback tátil em celulares compatíveis" checked={s.haptics} onChange={(v) => updateSettings({ haptics: v })} />
      </Glass>
      <p className="muted small center">As configurações ficam salvas neste dispositivo.</p>
    </div>
  );
}
