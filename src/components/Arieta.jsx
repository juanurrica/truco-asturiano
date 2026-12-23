import { toque } from '../lib/huevos.js';

// Arieta: el prestamista del club. Viejo pícaro, pelo blanco medio largo, pelado arriba,
// visera verde de contador, anteojitos y un fajo de billetes. Dibujo original, plano.
export function ArietaDibujo({ size = 120 }) {
  return (
    <svg
      viewBox="0 0 120 140"
      width={size}
      height={(size * 140) / 120}
      className="arieta"
      role="img"
      aria-label="Arieta, el prestamista"
      onClick={() => toque('arieta')}
    >
      <circle cx="60" cy="70" r="58" fill="#163f37" />
      {/* cuerpo: camisa y chaleco */}
      <path d="M18 140 C20 108 36 98 60 98 C84 98 100 108 102 140 Z" fill="#e9e1cc" />
      <path d="M30 140 C32 112 42 104 52 101 L60 128 L68 101 C78 104 88 112 90 140 Z" fill="#6e4329" />
      <circle cx="60" cy="118" r="2" fill="#ffc23d" />
      <circle cx="60" cy="128" r="2" fill="#ffc23d" />
      {/* cuello */}
      <rect x="50" y="86" width="20" height="16" rx="6" fill="#e8b48e" />
      {/* pelo blanco de los costados, medio largo */}
      <path d="M26 58 C22 76 26 92 36 98 C38 84 36 70 38 58 Z" fill="#f2f0ea" />
      <path d="M94 58 C98 76 94 92 84 98 C82 84 84 70 82 58 Z" fill="#f2f0ea" />
      {/* cara */}
      <ellipse cx="60" cy="62" rx="24" ry="28" fill="#f0c29c" />
      {/* pelada */}
      <ellipse cx="60" cy="40" rx="20" ry="12" fill="#f4cfae" />
      {/* orejas */}
      <ellipse cx="35" cy="64" rx="4" ry="7" fill="#e8b48e" />
      <ellipse cx="85" cy="64" rx="4" ry="7" fill="#e8b48e" />
      {/* visera verde de contador */}
      <path d="M34 44 C44 36 76 36 86 44 L88 50 C76 46 44 46 32 50 Z" fill="#2e9d57" opacity="0.92" />
      <rect x="33" y="47" width="54" height="3" rx="1.5" fill="#1f6b52" />
      {/* cejas pobladas */}
      <path d="M44 55 Q50 51 55 55" stroke="#f2f0ea" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <path d="M65 55 Q70 51 76 55" stroke="#f2f0ea" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      {/* anteojitos en la punta */}
      <circle cx="50" cy="66" r="6" fill="#ffffff" opacity="0.35" stroke="#22302f" strokeWidth="1.6" />
      <circle cx="70" cy="66" r="6" fill="#ffffff" opacity="0.35" stroke="#22302f" strokeWidth="1.6" />
      <line x1="56" y1="66" x2="64" y2="66" stroke="#22302f" strokeWidth="1.6" />
      <circle cx="50" cy="66" r="1.8" fill="#22302f" />
      <circle cx="70" cy="66" r="1.8" fill="#22302f" />
      {/* nariz y sonrisa pícara */}
      <path d="M60 64 C57 72 58 75 62 75" stroke="#c98b66" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M50 81 Q60 86 72 79" stroke="#8a4b33" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {/* bigote blanco */}
      <path d="M48 78 C54 74 58 76 60 78 C62 76 66 74 72 78 C66 80 62 79 60 79 C58 79 54 80 48 78 Z" fill="#f2f0ea" />
      {/* fajo de billetes */}
      <g transform="translate(78 104) rotate(-14)">
        <rect x="0" y="0" width="30" height="16" rx="2" fill="#3f9e61" />
        <rect x="2" y="-3" width="30" height="16" rx="2" fill="#4cb874" />
        <rect x="13" y="-3" width="6" height="16" fill="#ffc23d" />
        <circle cx="17" cy="5" r="3.5" fill="#2e7d4f" />
      </g>
      {/* mano */}
      <circle cx="86" cy="116" r="6" fill="#f0c29c" />
    </svg>
  );
}

export const FRASE_ARIETA = 'Arieta te presta, pero si no devolvés… Arieta te aprieta.';
