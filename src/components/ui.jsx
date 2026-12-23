import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDatos } from '../lib/store.jsx';
import { nombreCorto } from '../lib/util.js';
import { iconoRacha } from '../lib/stats.js';
import { CuadroFosforos } from './Ilustraciones.jsx';

// Cruz de la Victoria estilizada (con alfa y omega colgando).
export function Cruz({ size = 40, color = 'var(--oro)', className = '' }) {
  return (
    <svg className={className} width={size} height={size * 1.25} viewBox="0 0 80 100" aria-hidden="true">
      <g fill={color}>
        <path d="M35 4 h10 l3 6 -3 6 v14 h14 l6 -3 6 3 v10 l-6 3 -6 -3 H45 v42 l3 6 -3 6 H35 l-3 -6 3 -6 V40 H21 l-6 3 -6 -3 V30 l6 -3 6 3 h14 V16 l-3 -6 z" />
        <rect x="14.5" y="43" width="1.6" height="8" />
        <rect x="63.9" y="43" width="1.6" height="8" />
      </g>
      <text x="15.3" y="64" textAnchor="middle" fontSize="14" fontFamily="Georgia, serif" fill={color} fontWeight="700">
        Α
      </text>
      <text x="64.7" y="64" textAnchor="middle" fontSize="14" fontFamily="Georgia, serif" fill={color} fontWeight="700">
        Ω
      </text>
    </svg>
  );
}

// Si se sube el escudo del club a /public/escudo.png, se muestra; si no, la cruz.
export function Escudo({ size = 40 }) {
  const [ok, setOk] = useState(true);
  if (!ok) return <Cruz size={size * 0.8} />;
  return <img src="/escudo.png" alt="Escudo" width={size} height={size} style={{ objectFit: 'contain' }} onError={() => setOk(false)} />;
}

export function Avatar({ jugador, size = 36 }) {
  const ini = nombreCorto(jugador).slice(0, 2).toUpperCase();
  if (jugador?.avatar_url)
    return <img className="avatar" src={jugador.avatar_url} alt="" style={{ width: size, height: size }} />;
  return (
    <span className="avatar avatar-ini" style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {ini}
    </span>
  );
}

export function Insignias({ id }) {
  const { reyActual, morcillaActual, rachas, prestamosActivos = [] } = useDatos();
  const conArieta = prestamosActivos.some((p) => p.deudor_id === id && !p.prestamista_id);
  return (
    <>
      {conArieta && <span title="Le debe a Arieta"> 🦈</span>}
      {reyActual === id && <span title="Rey Pelayo de la última jornada"> 👑</span>}
      {morcillaActual === id && <span title="Se comió toda la morcilla"> 🌭</span>}
      {iconoRacha(rachas[id]) && <span title={`Racha de ${rachas[id].n}`}> {iconoRacha(rachas[id])}</span>}
    </>
  );
}

export function NombreJugador({ id, avatar = false, link = true, size = 28 }) {
  const { jugadorPorId } = useDatos();
  const j = jugadorPorId[id];
  const contenido = (
    <span className="nombre-jugador">
      {avatar && <Avatar jugador={j} size={size} />}
      <span>{nombreCorto(j)}</span>
      <Insignias id={id} />
    </span>
  );
  return link && j ? <Link to={`/jugador/${id}`}>{contenido}</Link> : contenido;
}

export function Equipo({ ids, sep = ' y ' }) {
  return (
    <span>
      {ids.map((id, i) => (
        <span key={id}>
          {i > 0 && sep}
          <NombreJugador id={id} link={false} />
        </span>
      ))}
    </span>
  );
}

// Anotador con fósforos: cuadraditos de 5 (4 lados + diagonal).
export function Palitos({ puntos, objetivo = 30 }) {
  const grupos = [];
  for (let i = 0; i < Math.ceil(objetivo / 5); i++) grupos.push(Math.max(0, Math.min(5, puntos - i * 5)));
  return (
    <div className="palitos">
      {grupos.map((n, i) => (
        <div key={i} className="palitos-celda">
          {objetivo >= 20 && (objetivo / 2) % 5 === 0 && i === objetivo / 10 && <div className="linea-buenas" title="Buenas" />}
          <CuadroFosforos n={n} />
        </div>
      ))}
    </div>
  );
}

export function Modal({ titulo, onCerrar, children }) {
  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-cab">
          <h3>{titulo}</h3>
          <button className="btn-icono" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Tabs({ opciones, valor, onCambio }) {
  return (
    <div className="tabs">
      {opciones.map(([v, label]) => (
        <button key={v} className={valor === v ? 'activo' : ''} onClick={() => onCambio(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Vacio({ children }) {
  return <p className="vacio">{children}</p>;
}

export function BuscadorJugadores({ excluir = [], onElegir, placeholder = 'Buscar por nombre o apodo…' }) {
  const { jugadores } = useDatos();
  const [q, setQ] = useState('');
  const lista = jugadores
    .filter((j) => j.activo && !excluir.includes(j.id))
    .filter((j) => {
      const t = q.trim().toLowerCase();
      if (!t) return true;
      return [j.nombre, j.apodo, j.username].some((x) => x && x.toLowerCase().includes(t));
    });
  return (
    <div className="buscador">
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
      <div className="buscador-lista">
        {lista.map((j) => (
          <button key={j.id} className="fila-jugador" onClick={() => onElegir(j.id)}>
            <Avatar jugador={j} size={32} />
            <span>
              <b>{nombreCorto(j)}</b>
              {j.apodo && <small> · {j.nombre}</small>}
            </span>
          </button>
        ))}
        {!lista.length && <Vacio>No hay jugadores con ese nombre.</Vacio>}
      </div>
    </div>
  );
}
