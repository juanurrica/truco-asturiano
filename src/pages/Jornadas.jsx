import { useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { Avatar, Cruz, Escudo, Modal, NombreJugador, Vacio } from '../components/ui.jsx';
import { compartirImagen, fechaLinda, nombreCorto } from '../lib/util.js';
import { VideoFestejo } from '../components/Festejo.jsx';

function Coronacion({ r, tipo, onCerrar }) {
  const { jugadorPorId, cerradas } = useDatos();
  const ref = useRef(null);
  const id = tipo === 'rey' ? r.rey : r.morcilla;
  const j = jugadorPorId[id];
  const s = r.stats.find((x) => x.id === id);
  // ¿De rey a morcilla (o al revés) en jornadas seguidas?
  const i = cerradas.findIndex((x) => x.jornada.id === r.jornada.id);
  const prev = i > 0 ? cerradas[i - 1] : null;
  const giro = prev && ((tipo === 'morcilla' && prev.rey === id) || (tipo === 'rey' && prev.morcilla === id));
  return (
    <Modal titulo={tipo === 'rey' ? 'Coronación' : 'Premiación'} onCerrar={onCerrar}>
      <div ref={ref} className={`coronacion ${tipo}`}>
        <Escudo size={36} />
        <p className="chico">{fechaLinda(r.jornada.fecha)}</p>
        <div className="coronacion-icono">{tipo === 'rey' ? '👑' : '🌭'}</div>
        <Avatar jugador={j} size={110} />
        <h2>{nombreCorto(j)}</h2>
        <h3>{tipo === 'rey' ? 'Rey Pelayo de la jornada' : 'Se comió toda la morcilla asturiana'}</h3>
        {s && (
          <p>
            {s.pg} ganadas · {s.pp} perdidas · {s.dif > 0 ? '+' : ''}
            {s.dif} pts
          </p>
        )}
        {giro && <p className="giro">{tipo === 'morcilla' ? '😱 ¡De rey a morcilla!' : '🙌 ¡De morcilla a rey!'}</p>}
        {tipo === 'rey' && <Cruz size={34} />}
      </div>
      {tipo === 'rey' && j?.video_festejo && <VideoFestejo jugador={j} conSonido />}
      <button className="btn btn-primario btn-bloque" onClick={() => compartirImagen(ref.current, `${tipo}-${r.jornada.fecha}`)}>
        📤 Compartir
      </button>
    </Modal>
  );
}

export default function Jornadas() {
  const { resultadosJornadas, esAdmin, recargar, cerradas } = useDatos();
  const [ver, setVer] = useState(null);
  const lista = [...resultadosJornadas].reverse();
  const cerradaIds = new Set(cerradas.map((c) => c.jornada.id));

  const alternar = async (j) => {
    await supabase.from('jornadas').update({ cerrada: !j.cerrada }).eq('id', j.id);
    recargar();
  };

  return (
    <div className="pagina">
      <h1>Jornadas</h1>
      <p className="muted chico">
        Una jornada es todo lo jugado en una misma noche. Al cerrarse, se corona al <b>Rey Pelayo</b> (más partidas ganadas) y se señala al que{' '}
        <b>se comió toda la morcilla asturiana</b> (más perdidas). Se cierra sola cuando empieza la jornada siguiente, o la cierra un admin.
      </p>
      {!lista.length && <Vacio>Todavía no hay jornadas.</Vacio>}
      {lista.map((r) => {
        const cerrada = cerradaIds.has(r.jornada.id);
        return (
          <div key={r.jornada.id} className="tarjeta jornada">
            <div className="fila-titulo">
              <b>{fechaLinda(r.jornada.fecha)}</b>
              <span className="muted chico">
                {r.partidas} partidas · {cerrada ? 'cerrada' : 'en curso'}
              </span>
            </div>
            <div className="podio-jornada">
              <button className="tarjeta tarjeta-rey" disabled={!cerrada || !r.rey} onClick={() => setVer({ r, tipo: 'rey' })}>
                <span className="corona">👑</span>
                <small>{cerrada ? 'Rey Pelayo' : 'Va ganando'}</small>
                {r.rey ? <NombreJugador id={r.rey} avatar link={false} /> : '—'}
              </button>
              <button className="tarjeta tarjeta-morcilla" disabled={!cerrada || !r.morcilla} onClick={() => setVer({ r, tipo: 'morcilla' })}>
                <span className="corona">🌭</span>
                <small>{cerrada ? 'Morcilla' : 'Va comiendo'}</small>
                {r.morcilla ? <NombreJugador id={r.morcilla} avatar link={false} /> : '—'}
              </button>
            </div>
            {esAdmin && (
              <button className="btn btn-suave" onClick={() => alternar(r.jornada)}>
                {r.jornada.cerrada ? 'Reabrir jornada' : 'Cerrar jornada y coronar'}
              </button>
            )}
          </div>
        );
      })}
      {ver && <Coronacion r={ver.r} tipo={ver.tipo} onCerrar={() => setVer(null)} />}
    </div>
  );
}
