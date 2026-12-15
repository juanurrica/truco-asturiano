import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDatos } from '../lib/store.jsx';
import { Avatar, Insignias } from '../components/ui.jsx';
import { nombreCorto } from '../lib/util.js';
import { tablaJugadores } from '../lib/stats.js';

export default function Jugadores() {
  const { jugadores, terminadas } = useDatos();
  const [q, setQ] = useState('');
  const tabla = Object.fromEntries(tablaJugadores(terminadas, jugadores).map((f) => [f.id, f]));
  const lista = jugadores
    .filter((j) => j.activo)
    .filter((j) => !q || [j.nombre, j.apodo, j.username].some((x) => x && x.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="pagina">
      <h1>Jugadores ({lista.length})</h1>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" />
      <div className="lista">
        {lista.map((j) => (
          <Link key={j.id} to={`/jugador/${j.id}`} className="fila-jugador">
            <Avatar jugador={j} size={40} />
            <span className="crece">
              <b>{nombreCorto(j)}</b>
              <Insignias id={j.id} />
              <br />
              <small className="muted">
                @{j.username}
                {!j.user_id && ' · sin cuenta'}
              </small>
            </span>
            <span className="muted chico">{tabla[j.id] ? `${tabla[j.id].pg}/${tabla[j.id].pj} · ${tabla[j.id].elo}` : '—'}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
