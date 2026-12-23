import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { getReglas } from '../lib/reglas.js';
import { cuotas, topeApuesta, fmtX } from '../lib/timba.js';
import { Equipo, NombreJugador } from './ui.jsx';

// Apuestas al SUBCAMPEÓN del torneo (al campeón se apostarían todos a sí mismos).
// Abiertas hasta que arranca el primer partido.
export function ApuestasTorneo({ torneo, equipos }) {
  const { yo, apuestas = [], torneoPartidos, saldo, resultadosApuestas = [], faltaMigracion, recargar } = useDatos();
  const [elegido, setElegido] = useState(null);
  const [monto, setMonto] = useState(0);
  const [msg, setMsg] = useState(null);
  if (faltaMigracion) return null;
  const R = getReglas();
  const mias = apuestas.filter((a) => a.torneo_id === torneo.id);
  const arranco = torneoPartidos.some((p) => p.torneo_id === torneo.id && p.match_id);
  const abiertas = torneo.estado === 'en_curso' && !torneo.apuestas_cerradas && !arranco;
  if (!abiertas && !mias.length) return null;
  const nCampeones = equipos[0]?.jugadores.length || 1;
  const c = cuotas(mias, nCampeones, R);
  const miApuesta = mias.find((a) => a.jugador_id === yo?.id);
  const miEquipo = equipos.find((e) => e.jugadores.includes(yo?.id));
  const miSaldo = saldo[yo?.id] ?? R.reputacion_inicial;
  const tope = topeApuesta(miSaldo, R);
  const resultados = resultadosApuestas.filter((a) => a.torneo_id === torneo.id);

  const apostar = async () => {
    setMsg(null);
    if (!elegido) return setMsg('Elegí quién sale segundo.');
    if (!monto || monto % 10) return setMsg('Se apuesta de a 10.');
    const { error } = await supabase.rpc('apostar_torneo', { p_torneo: torneo.id, p_equipo: elegido, p_monto: monto });
    if (error) return setMsg(error.message);
    setElegido(null);
    setMonto(0);
    recargar();
  };

  return (
    <section className="panel-apuestas">
      <div className="fila-titulo">
        <h3>🥈 ¿Quién sale subcampeón?</h3>
        <span className="chip">Pozo {c.total}</span>
      </div>
      <p className="muted chico">
        {abiertas ? 'Se apuesta antes del primer partido. ' : 'Apuestas cerradas. '}
        Los que aciertan se reparten el pozo; cada campeón se lleva el {R.bolsa_por_jugador}%.
      </p>
      <div className="opciones-torneo">
        {equipos.map((e) => (
          <button
            key={e.id}
            type="button"
            className={`opcion-torneo ${elegido === e.id ? 'sel' : ''} ${torneo.subcampeon_equipo_id === e.id ? 'acerto' : ''}`}
            disabled={!abiertas || Boolean(miApuesta) || e.id === miEquipo?.id}
            onClick={() => setElegido(e.id)}
          >
            <b>{e.nombre}</b>
            <small>
              <Equipo ids={e.jugadores} />
            </small>
            <span className="chico">
              {c.porLado[e.id] || 0} {c.porLado[e.id] ? `· paga ${fmtX(c.paga(e.id))}` : ''}
              {e.id === miEquipo?.id ? ' · tu equipo' : ''}
            </span>
          </button>
        ))}
      </div>
      {miApuesta && (
        <p className="aviso">
          Le pusiste {miApuesta.monto} a {equipos.find((e) => e.id === miApuesta.torneo_equipo_id)?.nombre}.
        </p>
      )}
      {abiertas && !miApuesta && (
        <>
          <div className="fila-botones">
            {[10, 50, 100, 200].filter((m) => m <= tope).map((m) => (
              <button key={m} className={`btn chico ${monto === m ? 'btn-primario' : ''}`} onClick={() => setMonto(m)}>
                {m}
              </button>
            ))}
            {tope > 0 && (
              <button className={`btn chico ${monto === tope ? 'btn-primario' : ''}`} onClick={() => setMonto(tope)}>
                Tope {tope}
              </button>
            )}
          </div>
          <button className="btn btn-primario btn-bloque" onClick={apostar} disabled={tope < 10}>
            {tope < 10 ? 'No te alcanza para apostar' : 'Apostar'}
          </button>
          {msg && <p className="aviso">{msg}</p>}
        </>
      )}
      {resultados.some((a) => a.liquidada) && (
        <div>
          {resultados.map((a) => (
            <div key={a.id} className="fila-apuesta">
              <NombreJugador id={a.jugador_id} avatar size={22} />
              <span className="muted chico">{a.monto}</span>
              <b className={a.cobro > a.monto ? 'txt-ok' : 'txt-mal'}>{a.cobro > a.monto ? `+${a.cobro - a.monto}` : `−${a.monto - a.cobro}`}</b>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
