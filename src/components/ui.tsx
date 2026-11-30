import { motion, type HTMLMotionProps } from 'framer-motion';
import type { ReactNode } from 'react';
import { playSfx } from '../audio/audio';
import { vibrate } from '../settings/settings';
import { Icon, type IconName } from './Icon';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  icon?: IconName;
  size?: 'md' | 'lg';
  block?: boolean;
  children?: ReactNode;
}

/** Botão com feedback visual (escala), sonoro e tátil. */
export function Button({ variant = 'primary', icon, size = 'md', block, className, children, onClick, ...rest }: ButtonProps) {
  return (
    <motion.button
      whileHover={rest.disabled ? undefined : { y: -2 }}
      whileTap={rest.disabled ? undefined : { scale: 0.96 }}
      className={`btn btn--${variant} btn--${size} ${block ? 'btn--block' : ''} ${className ?? ''}`}
      onClick={(e) => {
        playSfx('click');
        vibrate(8);
        onClick?.(e);
      }}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'lg' ? 22 : 18} />}
      {children && <span>{children}</span>}
    </motion.button>
  );
}

export function IconButton({ icon, label, onClick, className }: { icon: IconName; label: string; onClick: () => void; className?: string }) {
  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      className={`icon-btn ${className ?? ''}`}
      aria-label={label}
      title={label}
      onClick={() => {
        playSfx('click');
        onClick();
      }}
    >
      <Icon name={icon} size={22} />
    </motion.button>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <label className="toggle-row">
      <span className="toggle-row__text">
        <span className="toggle-row__label">{label}</span>
        {description && <span className="toggle-row__desc">{description}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => {
          playSfx('click');
          onChange(e.target.checked);
        }}
      />
      <span className="toggle" aria-hidden="true">
        <span className="toggle__knob" />
      </span>
    </label>
  );
}

export function Stepper({ value, min, max, onChange, label, disabled, hint }: {
  value: number; min: number; max: number; onChange: (v: number) => void; label: string; disabled?: boolean; hint?: string;
}) {
  return (
    <div className="stepper-row">
      <span className="toggle-row__text">
        <span className="toggle-row__label">{label}</span>
        {hint && <span className="toggle-row__desc">{hint}</span>}
      </span>
      <div className="stepper" aria-label={label}>
        <button type="button" aria-label={`Diminuir ${label}`} disabled={disabled || value <= min} onClick={() => { playSfx('click'); onChange(value - 1); }}>−</button>
        <motion.output key={value} initial={{ scale: 1.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>{value}</motion.output>
        <button type="button" aria-label={`Aumentar ${label}`} disabled={disabled || value >= max} onClick={() => { playSfx('click'); onChange(value + 1); }}>+</button>
      </div>
    </div>
  );
}

export function Glass({ children, className, ...rest }: HTMLMotionProps<'div'> & { children: ReactNode }) {
  return (
    <motion.div className={`glass ${className ?? ''}`} {...rest}>
      {children}
    </motion.div>
  );
}

export function ScreenHeader({ title, onBack, right }: { title?: ReactNode; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="screen-header">
      <div className="screen-header__side">{onBack && <IconButton icon="back" label="Voltar" onClick={onBack} />}</div>
      {title && <h1 className="screen-header__title">{title}</h1>}
      <div className="screen-header__side screen-header__side--right">{right}</div>
    </header>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, max)) * 100));
  return (
    <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <motion.div className="progress__fill" initial={false} animate={{ width: `${pct}%` }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
    </div>
  );
}
