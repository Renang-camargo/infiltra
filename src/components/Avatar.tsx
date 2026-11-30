import { memo, useId } from 'react';
import { CHARACTERS, type Character } from '../avatars/characters';

const INK = '#1a1027';
const MOUTH = '#3b1d2a';
const EYES = { L: 42, R: 58, Y: 48 };

function Eyes({ c }: { c: Character }) {
  const color = c.eyeColor ?? INK;
  const pair = (render: (x: number) => JSX.Element) => (
    <>
      {render(EYES.L)}
      {render(EYES.R)}
    </>
  );
  switch (c.eyes) {
    case 'dot':
      return pair((x) => <circle key={x} cx={x} cy={EYES.Y} r={2.8} fill={color} />);
    case 'narrow':
      return pair((x) => <ellipse key={x} cx={x} cy={EYES.Y} rx={3.6} ry={1.4} fill={color} />);
    case 'wide':
      return pair((x) => (
        <g key={x}>
          <circle cx={x} cy={EYES.Y} r={4.6} fill="#fff" />
          <circle cx={x + 0.6} cy={EYES.Y + 0.6} r={2.4} fill={color} />
        </g>
      ));
    case 'sleepy':
      return pair((x) => (
        <path key={x} d={`M${x - 3.5} ${EYES.Y} Q${x} ${EYES.Y + 2.6} ${x + 3.5} ${EYES.Y}`} stroke={color} strokeWidth={2} fill="none" strokeLinecap="round" />
      ));
    case 'wink':
      return (
        <>
          <circle cx={EYES.L} cy={EYES.Y} r={2.8} fill={color} />
          <path d={`M54.5 48.5 Q58 45 61.5 48.5`} stroke={color} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        </>
      );
    case 'angry':
      return (
        <>
          {pair((x) => <circle key={x} cx={x} cy={EYES.Y + 0.5} r={2.6} fill={color} />)}
          <path d="M37 42 L46 45 M63 42 L54 45" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        </>
      );
    case 'glow':
      return pair((x) => (
        <g key={x}>
          <circle cx={x} cy={EYES.Y} r={6} fill={color} opacity={0.25} />
          <circle cx={x} cy={EYES.Y} r={3.2} fill={color} />
        </g>
      ));
    case 'hollow':
      return pair((x) => <ellipse key={x} cx={x} cy={EYES.Y} rx={4} ry={5.5} fill="#120a1f" />);
  }
}

function Mouth({ c }: { c: Character }) {
  const stroke = { stroke: MOUTH, strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round' as const };
  switch (c.mouth) {
    case 'smile':
      return <path d="M44 60 Q50 66 56 60" {...stroke} />;
    case 'smirk':
      return <path d="M45 62 Q52 64.5 57 59" {...stroke} />;
    case 'o':
      return <ellipse cx={50} cy={62} rx={2.6} ry={3.2} fill={MOUTH} />;
    case 'flat':
      return <path d="M45 62 L55 62" {...stroke} />;
    case 'grin':
      return (
        <>
          <path d="M43 59 Q50 69 57 59 Z" fill={MOUTH} />
          <path d="M45 59.6 L55 59.6 L54 62 L46 62 Z" fill="#fff" />
        </>
      );
    case 'frown':
      return <path d="M44 64 Q50 59 56 64" {...stroke} />;
    case 'fangs':
      return (
        <>
          <path d="M44 61 Q50 64 56 61" {...stroke} />
          <path d="M46.5 61.6 L47.8 65.4 L49 62.3 Z M51 62.3 L52.2 65.4 L53.5 61.6 Z" fill="#fff" />
        </>
      );
  }
}

function HairBack({ c }: { c: Character }) {
  if (c.hair === 'long') return <path d="M27 48 C 25 22, 75 22, 73 48 L 76 84 C 68 88, 62 84, 64 72 L 36 72 C 38 84, 32 88, 24 84 Z" fill={c.hairColor} />;
  if (c.hair === 'bob') return <path d="M26 50 C 24 24, 76 24, 74 50 L 75 68 C 70 71, 64 70, 62 66 L 38 66 C 36 70, 30 71, 25 68 Z" fill={c.hairColor} />;
  return null;
}

function HairFront({ c }: { c: Character }) {
  const f = c.hairColor;
  switch (c.hair) {
    case 'short':
      return <path d="M29 46 C 27 26, 73 26, 71 46 C 66 36, 58 33, 50 34 C 42 33, 34 36, 29 46 Z" fill={f} />;
    case 'slick':
      return <path d="M29 45 C 28 25, 72 25, 71 45 C 64 33, 46 30, 36 38 C 33 40, 31 42, 29 45 Z" fill={f} />;
    case 'spiky':
      return <path d="M28 46 L29 30 L36 34 L39 22 L46 30 L51 19 L56 29 L63 22 L65 33 L72 30 L72 46 C 64 36, 36 36, 28 46 Z" fill={f} />;
    case 'long':
    case 'bob':
      return <path d="M29 46 C 28 27, 72 27, 71 46 C 68 38, 60 34, 52 36 C 46 34, 34 38, 29 46 Z" fill={f} />;
    case 'bun':
      return (
        <>
          <circle cx={50} cy={23} r={8} fill={f} />
          <path d="M29 46 C 27 26, 73 26, 71 46 C 66 36, 58 33, 50 34 C 42 33, 34 36, 29 46 Z" fill={f} />
        </>
      );
    case 'mohawk':
      return <path d="M44 36 C 43 22, 46 12, 50 8 C 54 12, 57 22, 56 36 Z" fill={f} />;
    case 'curly':
      return (
        <g fill={f}>
          {[[31, 40], [36, 31], [44, 26], [52, 25], [60, 27], [67, 33], [70, 42]].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={7} />
          ))}
        </g>
      );
    default:
      return null;
  }
}

function Extras({ c, before }: { c: Character; before: boolean }) {
  return (
    <>
      {c.extras.map((e) => {
        if (before) {
          if (e === 'beard') return <path key={e} d="M30 52 C 31 76, 69 76, 70 52 C 66 62, 58 66, 50 66 C 42 66, 34 62, 30 52 Z" fill={c.hairColor} />;
          if (e === 'mask')
            return (
              <g key={e}>
                <path d="M29 45 C 34 40, 44 41, 50 44 C 56 41, 66 40, 71 45 C 71 53, 61 55, 56 51 C 53 49, 47 49, 44 51 C 39 55, 29 53, 29 45 Z" fill="#0f0a1a" />
                <ellipse cx={EYES.L} cy={EYES.Y} rx={3.6} ry={2.6} fill="#f5f3ff" />
                <ellipse cx={EYES.R} cy={EYES.Y} rx={3.6} ry={2.6} fill="#f5f3ff" />
              </g>
            );
          if (e === 'blush')
            return (
              <g key={e} fill="#f472b6" opacity={0.45}>
                <ellipse cx={36} cy={56} rx={4} ry={2.4} />
                <ellipse cx={64} cy={56} rx={4} ry={2.4} />
              </g>
            );
          if (e === 'freckles')
            return (
              <g key={e} fill="#7c3f24" opacity={0.6}>
                {[[37, 55], [40, 57.5], [34, 57.5], [63, 55], [60, 57.5], [66, 57.5]].map(([x, y]) => (
                  <circle key={`${x}${y}`} cx={x} cy={y} r={0.9} />
                ))}
              </g>
            );
          return null;
        }
        switch (e) {
          case 'glasses':
            return (
              <g key={e} stroke="#1f2937" strokeWidth={1.8} fill="rgba(255,255,255,.18)">
                <circle cx={EYES.L} cy={EYES.Y} r={6} />
                <circle cx={EYES.R} cy={EYES.Y} r={6} />
                <path d="M48 48 L52 48 M36 47 L30 45 M64 47 L70 45" fill="none" />
              </g>
            );
          case 'shades':
            return (
              <g key={e}>
                <rect x={34.5} y={44} width={14} height={8.5} rx={3} fill="#0b0b12" />
                <rect x={51.5} y={44} width={14} height={8.5} rx={3} fill="#0b0b12" />
                <path d="M48.5 46.5 L51.5 46.5" stroke="#0b0b12" strokeWidth={2} />
                <path d="M37 46 L41 46 M54 46 L58 46" stroke="#fff" strokeOpacity={0.5} strokeWidth={1.2} strokeLinecap="round" />
              </g>
            );
          case 'monocle':
            return (
              <g key={e} stroke="#facc15" strokeWidth={1.8}>
                <circle cx={EYES.R} cy={EYES.Y} r={6.5} fill="rgba(255,255,255,.2)" />
                <path d="M64 52 Q 68 62 64 72" fill="none" strokeWidth={1} />
              </g>
            );
          case 'mustache':
            return <path key={e} d="M41 58 Q45.5 53.5 50 57 Q54.5 53.5 59 58 Q55 60.5 50 58.6 Q45 60.5 41 58 Z" fill={c.hairColor} />;
          case 'scar':
            return <path key={e} d="M36 41 L45 55 M38 46 L41 44.5 M40.5 50 L43.5 48.5" stroke="#be123c" strokeWidth={1.6} strokeLinecap="round" />;
          case 'eyepatch':
            return (
              <g key={e}>
                <path d="M28 41 L55 46 M61 45 L72 42" stroke="#0b0b12" strokeWidth={1.6} />
                <ellipse cx={EYES.R} cy={EYES.Y} rx={5.6} ry={4.8} fill="#0b0b12" />
              </g>
            );
          case 'bolts':
            return (
              <g key={e} fill="#94a3b8" stroke="#475569" strokeWidth={1}>
                <circle cx={27.5} cy={52} r={3.4} />
                <circle cx={72.5} cy={52} r={3.4} />
              </g>
            );
          default:
            return null;
        }
      })}
    </>
  );
}

function Hat({ c }: { c: Character }) {
  const f = c.hatColor;
  const shade = 'rgba(0,0,0,.3)';
  switch (c.hat) {
    case 'fedora':
    case 'safari':
      return (
        <>
          <path d="M33 30 C 33 13, 67 13, 67 30 Z" fill={f} />
          <rect x={33} y={24.5} width={34} height={5.5} fill={c.hat === 'safari' ? '#7c5a2a' : shade} />
          <ellipse cx={50} cy={31} rx={30} ry={5.5} fill={f} />
          <ellipse cx={50} cy={30} rx={30} ry={4.5} fill="rgba(255,255,255,.08)" />
        </>
      );
    case 'beanie':
      return (
        <>
          <path d="M28 44 C 27 18, 73 18, 72 44 Z" fill={f} />
          <rect x={27} y={39} width={46} height={8} rx={4} fill={f} />
          <rect x={27} y={39} width={46} height={8} rx={4} fill={shade} />
          <circle cx={50} cy={17} r={5} fill={f} />
        </>
      );
    case 'hood':
      return <path d="M25 62 C 21 22, 79 22, 75 62 C 73 40, 64 31, 50 31 C 36 31, 27 40, 25 62 Z" fill={f} stroke="rgba(255,255,255,.08)" strokeWidth={1} />;
    case 'tophat':
      return (
        <>
          <rect x={36} y={5} width={28} height={24} rx={2} fill={f} />
          <rect x={36} y={22} width={28} height={5} fill="#7f1d1d" />
          <ellipse cx={50} cy={29} rx={25} ry={4.5} fill={f} />
        </>
      );
    case 'cap':
      return (
        <>
          <path d="M29 40 C 28 19, 72 19, 71 40 Z" fill={f} />
          <path d="M48 37 C 62 35, 80 37, 84 42 C 72 44, 58 42, 48 41 Z" fill={f} />
          <path d="M48 37 C 62 35, 80 37, 84 42 C 72 44, 58 42, 48 41 Z" fill={shade} />
          <circle cx={50} cy={21} r={2} fill={shade} />
        </>
      );
    case 'crown':
      return (
        <>
          <path d="M31 33 L31 15 L40.5 24 L50 10 L59.5 24 L69 15 L69 33 Z" fill={f} stroke="#a16207" strokeWidth={1} />
          <circle cx={50} cy={27} r={2.5} fill="#e11d48" />
          <circle cx={40} cy={29} r={1.8} fill="#3b82f6" />
          <circle cx={60} cy={29} r={1.8} fill="#22c55e" />
        </>
      );
    case 'headphones':
      return (
        <>
          <path d="M26 52 C 24 15, 76 15, 74 52" stroke={f} strokeWidth={5} fill="none" />
          <rect x={20} y={44} width={10} height={17} rx={4} fill={f} />
          <rect x={70} y={44} width={10} height={17} rx={4} fill={f} />
        </>
      );
    case 'beret':
      return (
        <>
          <rect x={45} y={17} width={3} height={5} rx={1} fill={f} />
          <ellipse cx={46} cy={29} rx={24} ry={9} fill={f} />
        </>
      );
    case 'witch':
      return (
        <>
          <path d="M34 33 C 42 22, 50 10, 66 1 C 60 14, 64 24, 66 33 Z" fill={f} />
          <path d="M35 29.5 L65.5 29.5 L66 33 L34 33 Z" fill="#a3e635" />
          <ellipse cx={50} cy={33} rx={31} ry={5} fill={f} />
        </>
      );
    case 'bandana':
      return (
        <>
          <path d="M28 42 C 28 23, 72 23, 72 42 C 62 37, 38 37, 28 42 Z" fill={f} />
          <path d="M71 38 L81 33 L79 44 Z M71 40 L83 46 L74 49 Z" fill={f} />
          <g fill="#fff" opacity={0.8}>
            <circle cx={40} cy={31} r={1.2} />
            <circle cx={50} cy={28} r={1.2} />
            <circle cx={60} cy={31} r={1.2} />
          </g>
        </>
      );
    case 'antenna':
      return (
        <>
          <path d="M50 27 L50 12" stroke="#94a3b8" strokeWidth={2.5} />
          <circle cx={50} cy={10} r={4} fill={f} />
        </>
      );
    case 'chef':
      return (
        <>
          <path d="M34 34 L34 22 C 26 22, 26 8, 38 10 C 40 2, 60 2, 62 10 C 74 8, 74 22, 66 22 L66 34 Z" fill={f} stroke="#d4d4d8" strokeWidth={1} />
          <rect x={34} y={28} width={32} height={6} fill="#e4e4e7" />
        </>
      );
    default:
      return null;
  }
}

interface AvatarProps {
  index: number;
  size?: number;
  ring?: string;
  dimmed?: boolean;
  title?: string;
  className?: string;
}

/** Personagem ilustrado em SVG vetorial (leve, nítido em qualquer tela). */
export const Avatar = memo(function Avatar({ index, size = 56, ring, dimmed, title, className }: AvatarProps) {
  const c = CHARACTERS[((index % CHARACTERS.length) + CHARACTERS.length) % CHARACTERS.length];
  const uid = useId().replace(/:/g, '');
  const robot = c.extras.includes('bolts');
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={title ?? c.name}
      className={`avatar ${dimmed ? 'avatar--dimmed' : ''} ${className ?? ''}`}
      style={ring ? { boxShadow: `0 0 0 ${Math.max(2, size / 22)}px ${ring}` } : undefined}
    >
      <defs>
        <linearGradient id={`bg${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.bg[0]} />
          <stop offset="1" stopColor={c.bg[1]} />
        </linearGradient>
        <radialGradient id={`lt${uid}`} cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`cl${uid}`}>
          <circle cx="50" cy="50" r="50" />
        </clipPath>
      </defs>
      <g clipPath={`url(#cl${uid})`}>
        <rect width="100" height="100" fill={`url(#bg${uid})`} />
        {c.hat === 'hood' && <path d="M14 104 C 12 62, 22 18, 50 16 C 78 18, 88 62, 86 104 Z" fill={c.hatColor} />}
        <HairBack c={c} />
        <path d="M16 104 C 18 80, 34 74, 50 74 C 66 74, 82 80, 84 104 Z" fill={c.outfit} />
        <path d="M42 75 L50 86 L58 75" stroke="rgba(0,0,0,.25)" strokeWidth={2} fill="none" />
        <rect x={44} y={62} width={12} height={14} rx={4} fill={c.skin} />
        <rect x={44} y={62} width={12} height={14} rx={4} fill="rgba(0,0,0,.12)" />
        {robot ? (
          <rect x={29} y={26} width={42} height={44} rx={11} fill={c.skin} />
        ) : (
          <>
            <circle cx={29.5} cy={51} r={4} fill={c.skin} />
            <circle cx={70.5} cy={51} r={4} fill={c.skin} />
            <ellipse cx={50} cy={48} rx={21} ry={23} fill={c.skin} />
          </>
        )}
        <Extras c={c} before />
        <HairFront c={c} />
        <Eyes c={c} />
        <Mouth c={c} />
        <Extras c={c} before={false} />
        <Hat c={c} />
        {c.hat === 'helmet' && (
          <>
            <circle cx={50} cy={50} r={31} fill="rgba(186,230,253,.16)" stroke="#e2e8f0" strokeWidth={3} />
            <path d="M29 38 C 33 27, 41 22, 50 21" stroke="#fff" strokeOpacity={0.6} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          </>
        )}
        <rect width="100" height="100" fill={`url(#lt${uid})`} />
      </g>
    </svg>
  );
});

export const characterName = (index: number) => CHARACTERS[index]?.name ?? '';
