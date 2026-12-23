import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, modoDemo, activarDemo } from '../lib/supabase.js';
import { reiniciarDemo } from '../lib/demo.js';
import { toque } from '../lib/huevos.js';
import { useDatos } from '../lib/store.jsx';
import { Avatar, Cruz } from '../components/ui.jsx';
import { nombreCorto } from '../lib/util.js';

export default function Mas() {
  const { yo, esAdmin } = useDatos();
  const [sonido, setSonido] = useState(() => {
    try {
      return localStorage.getItem('truco:sonido') !== 'off';
    } catch {
      return true;
    }
  });
  const cambiarSonido = () => {
    try {
      localStorage.setItem('truco:sonido', sonido ? 'off' : 'on');
    } catch {
      /* nada */
    }
    setSonido(!sonido);
  };
  const items = [
    ['/jugadores', '👥', 'Jugadores'],
    ['/historial', '📜', 'Historial de partidas'],
    ['/jornadas', '👑', 'Jornadas · Rey Pelayo y Morcilla'],
    ['/huevos', '🥚', 'Easter eggs'],
    ['/sorteo', '🎲', 'Sorteo de la noche'],
    ['/deudas', '💸', '¿Quién paga?'],
    [`/wrapped/${new Date().getFullYear()}`, '🎁', 'El año en el truco'],
    [`/jugador/${yo?.id}`, '🙋', 'Mis estadísticas'],
    ['/perfil', '✎', 'Editar mi perfil'],
  ];
  if (esAdmin) items.push(['/admin', '🛠️', 'Admin']);
  return (
    <div className="pagina">
      <div className="fila-jugador">
        <Avatar jugador={yo} size={48} />
        <span>
          <b>{nombreCorto(yo)}</b>
          <br />
          <small className="muted">@{yo?.username}</small>
        </span>
      </div>
      <div className="menu-lista">
        {items.map(([to, ic, t]) => (
          <Link key={to} to={to} className="menu-item">
            <span>{ic}</span>
            {t}
          </Link>
        ))}
        <button className="menu-item" onClick={cambiarSonido}>
          <span>{sonido ? '🔊' : '🔇'}</span>Sonido de festejos: {sonido ? 'sí' : 'no'}
        </button>
        {modoDemo && (
          <>
            <button className="menu-item" onClick={() => { reiniciarDemo(); location.href = '/'; }}>
              <span>♻️</span>Reiniciar datos de demo
            </button>
            <button className="menu-item" onClick={() => activarDemo(false)}>
              <span>🚫</span>Salir del modo demo
            </button>
          </>
        )}
        <button className="menu-item" onClick={() => supabase.auth.signOut()}>
          <span>🚪</span>Salir
        </button>
      </div>
      <div className="pie">
        <Cruz size={28} />
        <p className="muted chico">
          Truco Asturiano · código abierto (MIT)
          <br />
          <span className="version" onClick={() => toque('version')}>
            Versión {__APP_VERSION__}
          </span>
          <br />
          Hecho por y para los amigos del Centro Asturiano.
        </p>
      </div>
    </div>
  );
}
