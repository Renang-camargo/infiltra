import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import type { PublicPlayer } from '../../shared/types';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { ReactionBubble } from './Reactions';

interface Props {
  player: PublicPlayer;
  isYou?: boolean;
  index?: number;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  badge?: ReactNode;
  action?: ReactNode;
  showReady?: boolean;
}

/** Cartão de jogador com entrada animada, indicação de host, você, offline e eliminado. */
export function PlayerCard({ player, isYou, index = 0, selected, disabled, onClick, badge, action, showReady }: Props) {
  // Cartões de votação continuam sendo <button> mesmo desabilitados (evita remontar e "piscar").
  const interactive = onClick !== undefined || disabled !== undefined;
  const Tag = interactive ? motion.button : motion.div;
  return (
    <Tag
      layout
      initial={{ opacity: 0, y: 16, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22, delay: Math.min(index, 12) * 0.035 }}
      whileTap={onClick && !disabled ? { scale: 0.95 } : undefined}
      className={[
        'player-card',
        player.eliminated && 'player-card--out',
        !player.connected && 'player-card--offline',
        selected && 'player-card--selected',
        disabled && 'player-card--disabled',
        onClick && 'player-card--clickable',
      ].filter(Boolean).join(' ')}
      style={{ ['--pc' as string]: player.color }}
      onClick={disabled ? undefined : onClick}
      disabled={interactive ? disabled || !onClick : undefined}
      aria-pressed={interactive ? !!selected : undefined}
      aria-label={interactive ? `Votar em ${player.name}` : undefined}
    >
      <div className="player-card__avatar">
        <Avatar index={player.avatar} size={56} ring={player.color} dimmed={player.eliminated} />
        {player.isHost && (
          <span className="player-card__host" title="Host">
            <Icon name="crown" size={13} />
          </span>
        )}
        {player.eliminated && <span className="player-card__stamp">✕</span>}
        <ReactionBubble playerId={player.id} />
        {showReady && player.ready && (
          <span className="player-card__ready" title="Pronto">
            <Icon name="check" size={12} />
          </span>
        )}
      </div>
      <div className="player-card__name" title={player.name}>{player.name}</div>
      <div className="player-card__meta">
        {isYou && <span className="tag tag--you">você</span>}
        {!player.connected && <span className="tag tag--off">offline</span>}
        {player.eliminated && <span className="tag tag--out">eliminado</span>}
        {badge}
      </div>
      {action}
    </Tag>
  );
}
