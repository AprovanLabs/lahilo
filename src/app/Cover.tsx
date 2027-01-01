import type { ReactNode } from 'react';
import { hash } from '../core/text';

const INK = '#1d1b26';
const CREAM = '#f3ecdc';
const LILAC = '#c3aee6';
const PLUM = '#8f78c4';
const MINT = '#a9d3b4';
const SAGE = '#6fa585';

const ART = new Set(['ship', 'forest', 'windmill', 'lighthouse', 'garden']);

const cloud = (x: number, y: number, c = CREAM, s = 1) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    fill={c}
    d="M0 20a12 12 0 0 1 10-12 16 16 0 0 1 30-2 10 10 0 0 1 14 14z"
  />
);

const scenes: Record<string, { bg: string; art: ReactNode }> = {
  market: {
    bg: CREAM,
    art: (
      <>
        <circle cx="100" cy="95" r="62" fill={MINT} />
        {cloud(10, 50)}
        <rect x="38" y="120" width="8" height="120" fill={INK} />
        <rect x="154" y="120" width="8" height="120" fill={INK} />
        <path d="M30 100h140l12 34H18z" fill={PLUM} />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M${18 + i * 27.3} 134a13.7 13.7 0 0 0 27.3 0z`} fill={i % 2 ? CREAM : PLUM} />
        ))}
        {[0, 2, 4].map((i) => (
          <path key={i} d={`M${30 + i * 23.3} 100h23.3L${45.3 + i * 27.3} 134h-27.3z`} fill={LILAC} />
        ))}
        {[52, 72, 92].map((x) => (
          <circle key={x} cx={x} cy="192" r="11" fill={SAGE} />
        ))}
        <circle cx="62" cy="176" r="11" fill={SAGE} />
        <circle cx="82" cy="176" r="11" fill={SAGE} />
        <ellipse cx="128" cy="190" rx="22" ry="12" fill={CREAM} stroke={INK} strokeWidth="3" />
        <path d="M118 184l6 10M128 183l6 10" stroke={INK} strokeWidth="3" />
        <rect x="26" y="202" width="148" height="50" fill={INK} />
        <rect x="0" y="250" width="200" height="50" fill={LILAC} />
      </>
    ),
  },
  cat: {
    bg: LILAC,
    art: (
      <>
        <circle cx="100" cy="120" r="70" fill={CREAM} />
        <rect x="0" y="230" width="200" height="70" fill={PLUM} />
        <path d="M62 120l4-48 26 24h16l26-24 4 48z" fill={INK} />
        <ellipse cx="100" cy="128" rx="42" ry="36" fill={INK} />
        <ellipse cx="84" cy="124" rx="7" ry="9" fill={MINT} />
        <ellipse cx="116" cy="124" rx="7" ry="9" fill={MINT} />
        <path d="M95 138h10l-5 6z" fill={CREAM} />
        <path d="M40 165h120v90H40z" fill={SAGE} />
        <path d="M40 165l-22-26h60l22 26zM160 165l22-26h-60l-22 26z" fill={MINT} />
        <rect x="92" y="165" width="16" height="40" fill={CREAM} />
      </>
    ),
  },
  bike: {
    bg: MINT,
    art: (
      <>
        <circle cx="130" cy="80" r="44" fill={CREAM} />
        {cloud(20, 60)}
        <path d="M0 190q60-70 120-20t80-10v140H0z" fill={LILAC} />
        <path d="M0 225h200v75H0z" fill={SAGE} />
        <g fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
          <circle cx="58" cy="200" r="28" />
          <circle cx="142" cy="200" r="28" />
          <path d="M58 200l24-44h44l16 44M82 156l18 44 26-44M100 200H58M82 156l-5-12h-10M126 156l-4-16h14" />
        </g>
      </>
    ),
  },
  train: {
    bg: INK,
    art: (
      <>
        <circle cx="140" cy="70" r="30" fill={CREAM} />
        <circle cx="152" cy="62" r="26" fill={INK} />
        {[
          [30, 40],
          [70, 70],
          [50, 110],
          [100, 30],
          [170, 130],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="2" fill={LILAC} />
        ))}
        <path d="M0 190l50-50 40 35 50-55 60 60v120H0z" fill={PLUM} />
        <rect x="0" y="215" width="200" height="85" fill={INK} />
        <rect x="-10" y="160" width="130" height="56" rx="6" fill={LILAC} />
        <path d="M128 160h40q24 10 30 56h-70z" fill={MINT} />
        {[4, 34, 64, 94].map((x) => (
          <rect key={x} x={x} y="172" width="20" height="18" fill={CREAM} />
        ))}
        <path d="M160 172h12l10 18h-22z" fill={INK} />
        <path d="M0 226h200M0 240h200" stroke={SAGE} strokeWidth="3" />
      </>
    ),
  },
  rabbit: {
    bg: MINT,
    art: (
      <>
        <circle cx="100" cy="110" r="66" fill={CREAM} />
        <ellipse cx="100" cy="250" rx="90" ry="30" fill={INK} />
        <ellipse cx="82" cy="90" rx="11" ry="40" fill="#fff" stroke={INK} strokeWidth="3" />
        <ellipse cx="118" cy="90" rx="11" ry="40" fill="#fff" stroke={INK} strokeWidth="3" />
        <path d="M60 250q0-90 40-90t40 90z" fill={PLUM} />
        <circle cx="100" cy="145" r="30" fill="#fff" stroke={INK} strokeWidth="3" />
        <circle cx="90" cy="140" r="4" fill={INK} />
        <circle cx="110" cy="140" r="4" fill={INK} />
        <circle cx="100" cy="205" r="20" fill={CREAM} stroke={INK} strokeWidth="4" />
        <path d="M100 205v-12M100 205l9 5" stroke={INK} strokeWidth="3" />
      </>
    ),
  },
  castle: {
    bg: LILAC,
    art: (
      <>
        <circle cx="100" cy="110" r="70" fill={CREAM} />
        <path d="M0 230q100-50 200 0v70H0z" fill={SAGE} />
        <path d="M50 220V120h20v100zM130 220V120h20v100zM70 220v-70h60v70z" fill={INK} />
        <path d="M45 120l15-40 15 40zM125 120l15-40 15 40zM80 150l20-50 20 50z" fill={PLUM} />
        <path d="M90 215v-25a10 10 0 0 1 20 0v25z" fill={MINT} />
        <rect x="56" y="135" width="8" height="14" fill={CREAM} />
        <rect x="136" y="135" width="8" height="14" fill={CREAM} />
      </>
    ),
  },
  candle: {
    bg: INK,
    art: (
      <>
        <circle cx="100" cy="110" r="64" fill={PLUM} />
        <circle cx="100" cy="110" r="40" fill={LILAC} />
        <path d="M100 70q22 30 0 52-22-22 0-52z" fill={CREAM} />
        <rect x="84" y="128" width="32" height="100" fill={CREAM} />
        <path d="M100 120v10" stroke={INK} strokeWidth="3" />
        <path d="M50 228h100l-14 18H64z" fill={SAGE} />
        {[
          [30, 40],
          [165, 50],
          [40, 190],
          [170, 180],
          [150, 260],
          [50, 265],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3" fill={CREAM} />
        ))}
      </>
    ),
  },
  globe: {
    bg: CREAM,
    art: (
      <>
        <circle cx="100" cy="190" r="62" fill={SAGE} />
        <path d="M60 160q20-20 40 0t10 30-30 10zM110 210q20-10 30 5t-20 25z" fill={MINT} />
        <ellipse
          cx="100"
          cy="190"
          rx="92"
          ry="22"
          fill="none"
          stroke={INK}
          strokeWidth="3"
          strokeDasharray="6 6"
          transform="rotate(-15 100 190)"
        />
        <path d="M100 30c40 0 50 30 40 52-8 18-24 28-28 38H88c-4-10-20-20-28-38-10-22 0-52 40-52z" fill={PLUM} />
        <path d="M100 30c14 0 18 30 14 52-3 18-8 28-9 38H95c-1-10-6-20-9-38-4-22 0-52 14-52z" fill={LILAC} />
        <rect x="90" y="126" width="20" height="14" fill={INK} />
      </>
    ),
  },
  chest: {
    bg: MINT,
    art: (
      <>
        <circle cx="100" cy="120" r="64" fill={LILAC} />
        {cloud(120, 50)}
        <path d="M0 220q100-40 200 0v80H0z" fill={CREAM} />
        <path d="M50 160q0-40 50-40t50 40z" fill={PLUM} stroke={INK} strokeWidth="5" />
        <rect x="50" y="160" width="100" height="65" fill={INK} />
        <rect x="68" y="160" width="10" height="65" fill={PLUM} />
        <rect x="122" y="160" width="10" height="65" fill={PLUM} />
        <rect x="92" y="152" width="16" height="22" fill={CREAM} />
        <path d="M30 255l16 16M46 255l-16 16" stroke={INK} strokeWidth="5" />
      </>
    ),
  },
  hills: {
    bg: CREAM,
    art: (
      <>
        <circle cx="100" cy="140" r="56" fill={LILAC} />
        <path d="M0 170l60-60 50 50 40-40 50 50v130H0z" fill={PLUM} />
        <path d="M0 210q70-50 200 0v90H0z" fill={SAGE} />
        <path d="M90 300q-30-50 20-80t0-30q40 10 10 40t20 70z" fill={CREAM} />
        <path d="M150 230l12-50 12 50zM30 250l14-60 14 60z" fill={INK} />
      </>
    ),
  },
};

const PLAIN = [LILAC, MINT, CREAM, '#d9cbb0'];

export function Cover({ cover, title, id }: { cover: string; title: string; id: string }) {
  if (ART.has(cover)) return <img className="cover" src={`/art/${cover}.jpg`} alt="" loading="lazy" />;
  const sc = scenes[cover];
  if (sc)
    return (
      <svg className="cover" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="200" height="300" fill={sc.bg} />
        {sc.art}
      </svg>
    );
  const bg = PLAIN[hash(id) % PLAIN.length];
  return (
    <div className="cover cover-plain" style={{ background: bg, color: INK }} aria-hidden="true">
      <span>{title}</span>
    </div>
  );
}
