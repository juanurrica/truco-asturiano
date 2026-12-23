import { toque } from '../lib/huevos.js';

// Ilustraciones planas (estilo vector, sin contornos) para la app.

// Un fósforo: palito de madera con cabeza roja.
function Fosforo({ x1, y1, x2, y2, quemado = false }) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const hx = x2 + Math.cos(ang) * 1.5;
  const hy = y2 + Math.sin(ang) * 1.5;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#F2D9A6" strokeWidth="3.4" strokeLinecap="round" />
      <line x1={x1} y1={y1 + 0.8} x2={x2} y2={y2 + 0.8} stroke="#D9B57A" strokeWidth="1.2" strokeLinecap="round" opacity=".6" />
      <circle cx={hx} cy={hy} r="3.1" fill={quemado ? '#3B2A22' : '#E8483B'} />
      <circle cx={hx - 0.9} cy={hy - 0.9} r="1" fill="#FF8A7A" opacity={quemado ? 0 : 1} />
    </g>
  );
}

// Cuadradito de 5 puntos hecho con fósforos (4 lados + diagonal).
export function CuadroFosforos({ n }) {
  return (
    <svg viewBox="0 0 48 48" className="cuadro" aria-hidden="true">
      <rect x="3" y="3" width="42" height="42" rx="9" fill="rgba(110,67,41,.07)" />
      {n >= 1 && <Fosforo x1={9} y1={40} x2={9} y2={10} />}
      {n >= 2 && <Fosforo x1={9} y1={8} x2={37} y2={8} />}
      {n >= 3 && <Fosforo x1={39} y1={8} x2={39} y2={37} />}
      {n >= 4 && <Fosforo x1={39} y1={40} x2={11} y2={40} />}
      {n >= 5 && <Fosforo x1={12} y1={36} x2={34} y2={13} />}
    </svg>
  );
}

function Naipe({ x, y, rot, numero, color, palo }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x="-26" y="-38" width="52" height="76" rx="7" fill="#0C2621" opacity=".35" transform="translate(3 4)" />
      <rect x="-26" y="-38" width="52" height="76" rx="7" fill="#FFF4DC" />
      <rect x="-21" y="-33" width="42" height="66" rx="4" fill="none" stroke={color} strokeWidth="1.5" opacity=".35" />
      <text x="-16" y="-18" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="14" fill={color}>
        {numero}
      </text>
      {palo === 'espada' && (
        <g fill={color}>
          <path d="M0 -20 l4 6 v24 h-8 v-24z" />
          <rect x="-10" y="10" width="20" height="4" rx="2" fill="#D9A21B" />
          <rect x="-2" y="14" width="4" height="8" rx="1" fill="#8A5A3B" />
        </g>
      )}
      {palo === 'basto' && <path d="M-5 22 l2 -26 c-6 -3 -7 -10 -3 -14 s11 -3 13 3 -1 9 -4 11 l1 26z" fill={color} />}
      {palo === 'oro' && (
        <g>
          <circle r="15" fill="#FFC23D" />
          <circle r="9" fill="none" stroke="#D99A12" strokeWidth="2.5" />
        </g>
      )}
    </g>
  );
}

// Escena de la mesa para el inicio.
export function MesaIlustrada() {
  return (
    <svg viewBox="0 0 360 200" className="mesa-ilustrada" role="img" aria-label="Mesa de truco con cartas y fósforos">
      <circle cx="300" cy="30" r="70" fill="#163F37" />
      <circle cx="40" cy="190" r="60" fill="#163F37" />
      <ellipse cx="180" cy="128" rx="168" ry="66" fill="#6E4329" />
      <ellipse cx="180" cy="122" rx="168" ry="66" fill="#9A6340" />
      <ellipse cx="180" cy="120" rx="150" ry="55" fill="#1F6B52" />
      <ellipse cx="180" cy="114" rx="120" ry="38" fill="#257A5E" />
      <Naipe x={140} y={108} rot={-16} numero="7" color="#2F6FD6" palo="espada" />
      <Naipe x={180} y={100} rot={0} numero="1" color="#2F6FD6" palo="espada" />
      <Naipe x={220} y={108} rot={16} numero="1" color="#2E8C4F" palo="basto" />
      <g transform="translate(272 118) rotate(-8)">
        <Fosforo x1={0} y1={0} x2={34} y2={0} />
        <Fosforo x1={2} y1={8} x2={34} y2={12} />
        <Fosforo x1={0} y1={16} x2={30} y2={22} quemado />
      </g>
      <g transform="translate(62 128) rotate(10)">
        <Fosforo x1={0} y1={0} x2={30} y2={-6} />
        <Fosforo x1={4} y1={10} x2={34} y2={6} />
      </g>
      <g transform="translate(96 66)" className="vaso-sidra" onClick={() => toque('sidra')}>
        <ellipse cx="0" cy="22" rx="12" ry="4" fill="#0C2621" opacity=".3" />
        <path d="M-9 -18 h18 l-3 38 h-12z" fill="#CFE8D4" opacity=".55" />
        <path d="M-8 -6 h16 l-2.4 26 h-11.2z" fill="#F2C14E" />
        <rect x="-9" y="-19" width="18" height="3" rx="1.5" fill="#E9F5EC" opacity=".8" />
      </g>
    </svg>
  );
}

// Íconos planos para la barra de navegación.
export const IconoNav = {
  inicio: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor" />
    </svg>
  ),
  tablas: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="12" width="5" height="9" rx="1.5" fill="currentColor" />
      <rect x="9.5" y="4" width="5" height="17" rx="1.5" fill="currentColor" />
      <rect x="16" y="8" width="5" height="13" rx="1.5" fill="currentColor" />
    </svg>
  ),
  torneos: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 3h10v6a5 5 0 0 1-10 0z" fill="currentColor" />
      <path d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="10.5" y="13" width="3" height="4" fill="currentColor" />
      <rect x="7" y="17" width="10" height="4" rx="1.5" fill="currentColor" />
    </svg>
  ),
  mas: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="5" cy="12" r="2.4" fill="currentColor" />
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
      <circle cx="19" cy="12" r="2.4" fill="currentColor" />
    </svg>
  ),
  nueva: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),
};
