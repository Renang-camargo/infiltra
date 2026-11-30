import { memo } from 'react';

/**
 * Fundo temático: névoa em gradiente, grade sutil e "olhos" que piscam no escuro.
 * Apenas CSS (transform/opacity) para rodar bem em celulares simples.
 */
export const Background = memo(function Background() {
  const eyes = [
    { x: '12%', y: '18%', d: '0s', s: 1 },
    { x: '82%', y: '12%', d: '2.4s', s: 0.8 },
    { x: '88%', y: '62%', d: '4.1s', s: 1.1 },
    { x: '8%', y: '74%', d: '6.3s', s: 0.9 },
    { x: '52%', y: '90%', d: '3.2s', s: 0.7 },
  ];
  return (
    <div className="bg" aria-hidden="true">
      <div className="bg__blob bg__blob--a" />
      <div className="bg__blob bg__blob--b" />
      <div className="bg__blob bg__blob--c" />
      <div className="bg__grid" />
      {eyes.map((e, i) => (
        <span key={i} className="bg__eyes" style={{ left: e.x, top: e.y, animationDelay: e.d, transform: `scale(${e.s})` }}>
          <i />
          <i />
        </span>
      ))}
      <div className="bg__vignette" />
    </div>
  );
});
