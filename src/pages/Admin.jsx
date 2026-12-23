import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase, traerTodo } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { Avatar, Equipo, Modal, Tabs, Vacio } from '../components/ui.jsx';
import { nombreCorto, fechaLinda, MODALIDADES } from '../lib/util.js';
import { normalizarUsuario } from './Login.jsx';
import Reglas from '../components/Reglas.jsx';
import { equiposDesdeAsientos } from '../lib/engine.js';

function EditarJugador({ j, onCerrar }) {
  const { recargar, yo, jugadores, faltaMigracion } = useDatos();
  const [f, setF] = useState({ nombre: j?.nombre || '', apodo: j?.apodo || '', username: j?.username || '', is_admin: j?.is_admin || false, activo: j?.activo ?? true });
  const [msg, setMsg] = useState(null);
  const [clave, setClave] = useState('');
  const [destino, setDestino] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const guardar = async () => {
    const datos = { nombre: f.nombre.trim(), apodo: f.apodo.trim() || null, is_admin: f.is_admin, activo: f.activo };
    let res;
    if (j) res = await supabase.from('jugadores').update(datos).eq('id', j.id);
    else {
      const u = normalizarUsuario(f.username);
      if (u.length < 3) return setMsg('El usuario tiene que tener al menos 3 letras o números.');
      res = await supabase.from('jugadores').insert({ ...datos, username: u });
    }
    if (res.error) return setMsg(res.error.message);
    await recargar();
    onCerrar();
  };

  const cambiarClave = async () => {
    const { error } = await supabase.rpc('admin_cambiar_clave', { p_jugador: j.id, p_clave: clave });
    setMsg(error ? error.message : `Listo: la contraseña de ${nombreCorto(j)} ahora es "${clave}". Pasásela y que la cambie en su perfil.`);
    if (!error) setClave('');
  };

  const fusionar = async () => {
    const d = jugadores.find((x) => x.id === destino);
    if (!d) return setMsg('Elegí con quién lo fusionás.');
    if (!confirm(`¿Pasar todo lo de ${nombreCorto(j)} (@${j.username}) a ${nombreCorto(d)} (@${d.username})?\n\nPartidas, estadísticas, apuestas y huevos quedan en ${nombreCorto(d)}, y @${j.username} desaparece. No se puede deshacer.`)) return;
    const { error } = await supabase.rpc('admin_fusionar', { p_origen: j.id, p_destino: d.id });
    if (error) return setMsg(error.message);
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
        <button className="btn btn-primario" onClick={guardar}>
          Guardar
        </button>
      </div>

      {j && !faltaMigracion && (
        <>
          {j.user_id && (
            <section className="form">
              <h3>🔑 Cambiar contraseña</h3>
              <p className="muted chico">Para el que se la olvidó. Ponele una provisoria y que después la cambie en su perfil.</p>
              <div className="fila">
                <input value={clave} onChange={(e) => setClave(e.target.value)} placeholder="Nueva contraseña (6 o más)" autoCapitalize="none" />
                <button className="btn" onClick={cambiarClave} disabled={clave.length < 6}>
                  Cambiar
                </button>
              </div>
            </section>
          )}
          {j.id !== yo?.id && (
            <section className="form">
              <h3>🔗 Fusionar con otro jugador</h3>
              <p className="muted chico">Si esta persona está dos veces, pasá todo lo de este usuario al que va a seguir usando.</p>
              <select value={destino} onChange={(e) => setDestino(e.target.value)}>
                <option value="">— pasar todo a… —</option>
                {jugadores
                  .filter((x) => x.id !== j.id)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {nombreCorto(x)} (@{x.username}){x.user_id ? '' : ' · sin cuenta'}
                    </option>
                  ))}
              </select>
              <button className="btn btn-peligro" onClick={fusionar} disabled={!destino}>
                Fusionar
              </button>
            </section>
          )}
        </>
      )}
      {msg && <p className="aviso">{msg}</p>}
    </Modal>
  );
}

function Jugadores() {
  const { jugadores } = useDatos();
  const [editando, setEditando] = useState(undefined);
  return (
    <>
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
    </>
  );
}

function Papelera() {
  const { partidasBorradas = [], recargar } = useDatos();
  const restaurar = async (p) => {
    await supabase.from('partidas').update({ borrada_at: null }).eq('id', p.id);
    await supabase.rpc('revertir_partida', { p_partida: p.id });
    if (p.estado === 'terminada') await supabase.rpc('liquidar_partida', { p_partida: p.id });
    recargar();
  };
  const borrarYa = async (p) => {
    if (!confirm('¿Borrar para siempre? No se puede deshacer.')) return;
    await supabase.from('partidas').delete().eq('id', p.id);
    recargar();
  };
  if (!partidasBorradas.length) return <Vacio>La papelera está vacía.</Vacio>;
  return (
    <>
      <p className="muted chico">Lo que mandás a la papelera queda 30 días y después se borra solo. Las apuestas de esas partidas se devolvieron.</p>
      {partidasBorradas.map((p) => {
        const e = equiposDesdeAsientos(p.asientos);
        const dias = Math.max(0, 30 - Math.floor((Date.now() - new Date(p.borrada_at)) / 86400000));
        return (
          <div key={p.id} className="tarjeta">
            <small className="muted">
              {MODALIDADES[p.modalidad]} · {fechaLinda(p.finished_at || p.started_at)} · se borra en {dias} días
            </small>
            <p>
              <Equipo ids={e.A} /> {p.resumen ? `${p.resumen.puntos.A} – ${p.resumen.puntos.B}` : 'vs'} <Equipo ids={e.B} />
            </p>
            <div className="fila-botones">
              <button className="btn" onClick={() => restaurar(p)}>
                ♻️ Restaurar
              </button>
              <button className="btn btn-suave" onClick={() => borrarYa(p)}>
                Borrar ya
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}

const TABLAS_RESPALDO = [
  'jugadores', 'partidas', 'eventos', 'jornadas', 'torneos', 'torneo_equipos', 'torneo_partidos',
  'comentarios', 'reacciones', 'deudas', 'reglas', 'apuestas', 'movimientos', 'prestamos', 'huevos',
];

function Respaldo() {
  const [estado, setEstado] = useState(null);
  const bajar = async () => {
    setEstado('Juntando todo…');
    const out = { app: 'truco-asturiano', fecha: new Date().toISOString(), tablas: {} };
    for (const t of TABLAS_RESPALDO) {
      try {
        out.tablas[t] = await traerTodo(t);
      } catch {
        out.tablas[t] = null;
      }
    }
    const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `respaldo-truco-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    const filas = Object.values(out.tablas).reduce((s, x) => s + (x?.length || 0), 0);
    setEstado(`Listo: ${filas} registros. Guardalo en tu compu o en Drive (nunca en GitHub, que es público).`);
  };
  return (
    <section>
      <p>Baja un archivo con todo: jugadores, partidas, cada toque del anotador, torneos, apuestas y más.</p>
      <p className="muted chico">Conviene hacerlo una vez por mes y antes de correr una migración. Las fotos y los videos no van en el archivo: quedan en Supabase.</p>
      <button className="btn btn-primario btn-bloque" onClick={bajar}>
        💾 Descargar respaldo
      </button>
      {estado && <p className="aviso">{estado}</p>}
    </section>
  );
}

export default function Admin() {
  const { esAdmin, faltaMigracion } = useDatos();
  const [qs, setQs] = useSearchParams();
  const tab = qs.get('ver') || 'jugadores';
  if (!esAdmin) return <div className="pagina">Solo para admins.</div>;
  return (
    <div className="pagina">
      <h1>🛠️ Admin</h1>
      {faltaMigracion && (
        <p className="aviso">
          Falta correr <b>migracion-v2.sql</b> en Supabase. Hasta entonces no andan las apuestas, las reglas, la papelera ni los huevos.
        </p>
      )}
      <div className="tabs-scroll">
        <Tabs
          opciones={[
            ['jugadores', '👥 Jugadores'],
            ['reglas', '⚙️ Reglas'],
            ['papelera', '🗑️ Papelera'],
            ['respaldo', '💾 Respaldo'],
          ]}
          valor={tab}
          onCambio={(v) => setQs({ ver: v }, { replace: true })}
        />
      </div>
      {tab === 'jugadores' && <Jugadores />}
      {tab === 'reglas' && <Reglas />}
      {tab === 'papelera' && <Papelera />}
      {tab === 'respaldo' && <Respaldo />}
    </div>
  );
}
