import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, subirFoto } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { equiposDesdeAsientos, resumenPartida } from '../lib/engine.js';
import { describirEvento } from '../lib/partidas.js';
import { compartirImagen, fechaLinda, horaLinda, MODALIDADES, nombreCorto } from '../lib/util.js';
import { Equipo, Escudo, Modal, NombreJugador } from './ui.jsx';
import { Reacciones, frasesMomentos } from './Feed.jsx';
import { FestejoMVP, VideoFestejo } from './Festejo.jsx';
import { ResultadoApuestas } from './Apuestas.jsx';

function Comentarios({ partidaId }) {
  const { yo, esAdmin } = useDatos();
  const [lista, setLista] = useState([]);
  const [texto, setTexto] = useState('');
  const cargar = async () => {
    const { data } = await supabase.from('comentarios').select('*').eq('partida_id', partidaId).order('created_at');
    setLista(data || []);
  };
  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partidaId]);
  const enviar = async (e) => {
    e.preventDefault();
    if (!texto.trim()) return;
    await supabase.from('comentarios').insert({ partida_id: partidaId, jugador_id: yo.id, texto: texto.trim() });
    setTexto('');
    cargar();
  };
  return (
    <section>
      <h3>💬 Comentarios</h3>
      {lista.map((c) => (
        <div key={c.id} className="comentario">
          <NombreJugador id={c.jugador_id} avatar size={24} />
          <p>{c.texto}</p>
          {(c.jugador_id === yo?.id || esAdmin) && (
            <button
              className="btn-icono chico"
              onClick={async () => {
                await supabase.from('comentarios').delete().eq('id', c.id);
                cargar();
              }}
            >
              🗑️
            </button>
          )}
        </div>
      ))}
      <form onSubmit={enviar} className="fila">
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Gastalos un poco…" maxLength={500} />
        <button className="btn btn-primario">Enviar</button>
      </form>
    </section>
  );
}

export default function Resumen({ partida, eventos, estado, onRecargar }) {
  const { yo, esAdmin, jugadorPorId, deudas, recargar } = useDatos();
  const nav = useNavigate();
  const tarjeta = useRef(null);
  const [reacciones, setReacciones] = useState([]);
  const [deudaModal, setDeudaModal] = useState(false);
  const [detalleDeuda, setDetalleDeuda] = useState('');
  const [verManos, setVerManos] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [festejo, setFestejo] = useState(() => {
    try {
      const k = `truco:festejar:${partida.id}`;
      const si = sessionStorage.getItem(k) === '1';
      sessionStorage.removeItem(k);
      return si;
    } catch {
      return false;
    }
  });

  // Recalculado desde los eventos (siempre al día).
  const r = resumenPartida(estado);
  const eq = equiposDesdeAsientos(partida.asientos);
  const perdedor = r.ganador === 'A' ? 'B' : 'A';
  const deudasDeEsta = deudas.filter((d) => d.partida_id === partida.id);

  const cargarReacciones = async () => {
    const { data } = await supabase.from('reacciones').select('*').eq('partida_id', partida.id);
    setReacciones(data || []);
  };
  useEffect(() => {
    cargarReacciones();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida.id]);

  // Si las apuestas no se pagaron al cerrar (por ejemplo, sin internet), se pagan ahora. Paga una sola vez.
  const { apuestas = [], resultadosApuestas = [] } = useDatos();
  const hayApuestas = apuestas.some((a) => a.partida_id === partida.id);
  const pagada = resultadosApuestas.some((a) => a.partida_id === partida.id && a.liquidada);
  useEffect(() => {
    if (partida.estado === 'terminada' && hayApuestas && !pagada) {
      supabase.rpc('liquidar_partida', { p_partida: partida.id }).then(() => recargar());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida.id, partida.estado, hayApuestas, pagada]);

  const jugadoresOrden = Object.entries(r.jugadores).sort((a, b) => b[1].impacto - a[1].impacto);
  const manosCerradas = estado.manos.filter((m) => m.cerrada);

  const crearDeuda = async () => {
    await supabase.from('deudas').insert({ partida_id: partida.id, equipo_deudor: perdedor, detalle: detalleDeuda.trim() || 'Una vuelta' });
    setDeudaModal(false);
    setDetalleDeuda('');
    recargar();
  };

  const subir = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setSubiendo(true);
    try {
      const url = await subirFoto(f, `partidas/${partida.id}`);
      await supabase.from('partidas').update({ foto_url: url }).eq('id', partida.id);
      onRecargar();
      recargar();
    } finally {
      setSubiendo(false);
    }
  };

  const reabrir = async () => {
    if (!confirm('¿Reabrir la partida para corregirla?')) return;
    await supabase.rpc('revertir_partida', { p_partida: partida.id }); // se deshacen los pagos; se vuelven a pagar al cerrar
    await supabase.from('partidas').update({ estado: 'en_juego', finished_at: null }).eq('id', partida.id);
    await recargar();
    onRecargar();
  };

  const borrar = async () => {
    if (!confirm('¿Mandar la partida a la papelera? Se puede recuperar durante 30 días desde Admin.')) return;
    const { error } = await supabase.from('partidas').update({ borrada_at: new Date().toISOString() }).eq('id', partida.id);
    if (error) {
      // Sin la migración v2 no hay papelera: se borra como antes
      if (!confirm('No hay papelera todavía (falta la migración). ¿Borrar para siempre?')) return;
      await supabase.from('partidas').delete().eq('id', partida.id);
    } else {
      await supabase.rpc('revertir_partida', { p_partida: partida.id });
      await supabase.rpc('devolver_partida', { p_partida: partida.id });
    }
    await recargar();
    nav('/');
  };

  return (
    <div className="pagina">
      <div ref={tarjeta} className="tarjeta-compartir">
        <div className="tc-cab">
          <Escudo size={36} />
          <div>
            <b>Truco Asturiano</b>
            <small>
              {MODALIDADES[partida.modalidad]} a {partida.puntos_objetivo} · {fechaLinda(partida.finished_at)}
            </small>
          </div>
        </div>
        {['A', 'B'].map((e) => (
          <div key={e} className={`tc-equipo ${r.ganador === e ? 'gano' : ''}`}>
            <span>
              {r.ganador === e && '🏆 '}
              <Equipo ids={eq[e]} />
            </span>
            <b>{r.puntos[e]}</b>
          </div>
        ))}
        {r.mvp && (
          <div className="tc-mvp">
            🏅 MVP asturiano: <NombreJugador id={r.mvp} avatar link={false} size={28} />
          </div>
        )}
        {frasesMomentos({ resumen: r }, jugadorPorId).map((f) => (
          <p key={f} className="tc-momento">
            {f}
          </p>
        ))}
        {partida.foto_url && <img src={partida.foto_url} alt="Foto de la partida" className="tc-foto" crossOrigin="anonymous" />}
      </div>

      {r.mvp && jugadorPorId[r.mvp]?.video_festejo && (
        <section className="mvp-video">
          <VideoFestejo jugador={jugadorPorId[r.mvp]} />
          <div>
            <small className="muted">El festejo del MVP</small>
            <NombreJugador id={r.mvp} avatar size={32} />
          </div>
        </section>
      )}

      <div className="fila-botones">
        <button className="btn btn-primario" onClick={() => compartirImagen(tarjeta.current, `truco-${partida.id.slice(0, 6)}`)}>
          📤 Compartir por WhatsApp
        </button>
        <label className="btn">
          📷 {subiendo ? 'Subiendo…' : partida.foto_url ? 'Cambiar foto' : 'Subir foto'}
          <input type="file" accept="image/*" hidden onChange={subir} />
        </label>
      </div>

      <Reacciones partidaId={partida.id} reacciones={reacciones} onCambio={cargarReacciones} />

      <ResultadoApuestas partida={partida} ganador={r.ganador} />

      <section>
        <h3>Puntos aportados</h3>
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Jugador</th>
                <th title="Puntos que ganó para su equipo">Pts</th>
                <th>Envidos</th>
                <th>Trucos</th>
                <th>⚔️</th>
                <th title="Le ganó la mano a uno que tenía el ancho">🛡️</th>
                <th title="Puntaje de impacto">Impacto</th>
              </tr>
            </thead>
            <tbody>
              {jugadoresOrden.map(([id, x]) => (
                <tr key={id} className={`eq-${x.equipo}`}>
                  <td>
                    {r.mvp === id && '🏅 '}
                    <NombreJugador id={id} />
                  </td>
                  <td>{x.puntos}</td>
                  <td>
                    {x.envidos}
                    {x.tantos.length > 0 && <small className="muted"> ({x.tantos.join(', ')})</small>}
                  </td>
                  <td>{x.trucos}</td>
                  <td>
                    {x.anchos}
                    {x.anchosPerdidos > 0 && <small className="muted"> (−{x.anchosPerdidos})</small>}
                  </td>
                  <td>{x.leGanoAlAncho}</td>
                  <td>
                    <b>{x.impacto}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted chico">
          Impacto = puntos aportados + ancho de espada (+1) + Falta Envido ganada (+2) + le ganó al ancho (+2) − tenía el ancho y perdió (−2).
        </p>
      </section>

      <section>
        <button className="btn btn-bloque btn-suave" onClick={() => setVerManos((v) => !v)}>
          {verManos ? 'Ocultar' : 'Ver'} detalle mano por mano ({manosCerradas.length})
        </button>
        {verManos &&
          manosCerradas.map((m) => (
            <div key={m.n} className="mano-detalle">
              <div className="fila-titulo">
                <b>
                  Mano {m.n + 1} {m.tipo === 'pica' && <span className="chip chip-oro">pica-pica</span>}
                </b>
                <small className="muted">
                  Repartió {nombreCorto(jugadorPorId[partida.asientos[m.repartidor]])} · {m.puntos.A}–{m.puntos.B}
                </small>
              </div>
              {m.eventos.map((ev) => (
                <p key={ev.id} className="chico">
                  {ev.payload?.cruce != null && <span className="muted">Cruce {ev.payload.cruce + 1}: </span>}
                  {describirEvento(ev, jugadorPorId, m)}
                </p>
              ))}
              {m.mvp && (
                <p className="chico">
                  🏅 MVP de la mano: <NombreJugador id={m.mvp} link={false} />
                </p>
              )}
            </div>
          ))}
      </section>

      <section>
        <h3>💸 ¿Quién paga?</h3>
        {deudasDeEsta.map((d) => (
          <p key={d.id}>
            <Equipo ids={eq[d.equipo_deudor]} /> debe: <b>{d.detalle}</b> {d.pagada ? '✅ pagado' : '⏳'}
          </p>
        ))}
        <button className="btn" onClick={() => setDeudaModal(true)}>
          + Anotar deuda del Equipo {perdedor}
        </button>
      </section>

      <Comentarios partidaId={partida.id} />

      {esAdmin && (
        <section className="zona-admin">
          <h3>Admin</h3>
          <div className="fila-botones">
            <button className="btn" onClick={reabrir}>
              Reabrir para corregir
            </button>
            <button className="btn btn-peligro" onClick={borrar}>
              Mandar a la papelera
            </button>
          </div>
        </section>
      )}

      <p className="muted chico centrado">
        Empezó {horaLinda(partida.started_at)} · terminó {horaLinda(partida.finished_at)} · anotó <NombreJugador id={partida.anotador_id} link={false} />
        {' · '}
        {eventos.length} toques
      </p>

      {festejo && r.mvp && <FestejoMVP id={r.mvp} onCerrar={() => setFestejo(false)} />}

      {deudaModal && (
        <Modal titulo="¿Qué paga el que perdió?" onCerrar={() => setDeudaModal(false)}>
          <div className="fila-botones">
            {['Un fernet', 'El asado', 'Una vuelta', 'Las empanadas', 'Una sidra'].map((x) => (
              <button key={x} className={`btn ${detalleDeuda === x ? 'btn-primario' : ''}`} onClick={() => setDetalleDeuda(x)}>
                {x}
              </button>
            ))}
          </div>
          <input value={detalleDeuda} onChange={(e) => setDetalleDeuda(e.target.value)} placeholder="Otra cosa…" />
          <button className="btn btn-primario btn-bloque" onClick={crearDeuda}>
            Anotar deuda
          </button>
        </Modal>
      )}
    </div>
  );
}
