import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { Avatar, Modal } from '../components/ui.jsx';
import { nombreCorto } from '../lib/util.js';

function EditarJugador({ j, onCerrar }) {
  const { recargar, yo } = useDatos();
  const [f, setF] = useState({ nombre: j?.nombre || '', apodo: j?.apodo || '', username: j?.username || '', is_admin: j?.is_admin || false, activo: j?.activo ?? true });
  const [msg, setMsg] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const guardar = async () => {
    const datos = { nombre: f.nombre.trim(), apodo: f.apodo.trim() || null, is_admin: f.is_admin, activo: f.activo };
    let res;
    if (j) res = await supabase.from('jugadores').update(datos).eq('id', j.id);
    else {
      const u = f.username.trim().toLowerCase();
      if (!/^[a-z0-9_.]{3,24}$/.test(u)) return setMsg('Usuario inválido (3 a 24 letras, números, punto o guion bajo).');
      res = await supabase.from('jugadores').insert({ ...datos, username: u });
    }
    if (res.error) return setMsg(res.error.message);
    await recargar();
    onCerrar();
  };

  return (
    <Modal titulo={j ? `Editar a ${nombreCorto(j)}` : 'Agregar jugador'} onCerrar={onCerrar}>
      <div className="form">
        <label>
          Usuario
          <input value={f.username} onChange={set('username')} disabled={Boolean(j)} autoCapitalize="none" />
        </label>
        {!j && <p className="muted chico">Cuando esta persona se registre con este mismo usuario, va a quedar vinculada con su historial.</p>}
        <label>
          Nombre
          <input value={f.nombre} onChange={set('nombre')} />
        </label>
        <label>
          Apodo
          <input value={f.apodo} onChange={set('apodo')} />
        </label>
        <label className="switch">
          <input type="checkbox" checked={f.is_admin} onChange={set('is_admin')} disabled={j?.id === yo?.id} /> Es admin
        </label>
        <label className="switch">
          <input type="checkbox" checked={f.activo} onChange={set('activo')} /> Activo (si lo desactivás, no aparece para nuevas partidas pero su historial queda)
        </label>
        {msg && <p className="aviso">{msg}</p>}
        <button className="btn btn-primario" onClick={guardar}>
          Guardar
        </button>
      </div>
    </Modal>
  );
}

export default function Admin() {
  const { esAdmin, jugadores } = useDatos();
  const [editando, setEditando] = useState(undefined);
  if (!esAdmin) return <div className="pagina">Solo para admins.</div>;
  return (
    <div className="pagina">
      <h1>Admin · Jugadores</h1>
      <button className="btn btn-primario btn-bloque" onClick={() => setEditando(null)}>
        + Agregar jugador
      </button>
      <div className="lista">
        {jugadores.map((j) => (
          <button key={j.id} className={`fila-jugador ${j.activo ? '' : 'inactivo'}`} onClick={() => setEditando(j)}>
            <Avatar jugador={j} size={36} />
            <span className="crece">
              <b>{nombreCorto(j)}</b> <small className="muted">@{j.username}</small>
              <br />
              <small className="muted">
                {j.is_admin && '⭐ admin · '}
                {j.user_id ? 'con cuenta' : 'sin cuenta'}
                {!j.activo && ' · dado de baja'}
              </small>
            </span>
            ✎
          </button>
        ))}
      </div>
      {editando !== undefined && <EditarJugador j={editando} onCerrar={() => setEditando(undefined)} />}
    </div>
  );
}
