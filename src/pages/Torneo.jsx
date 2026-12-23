import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase, subirFoto } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { Cruz, Equipo, Escudo, Modal } from '../components/ui.jsx';
import { avanzarEnLista, campeonEliminacion, clasificadosAEliminatoria, generarEliminacion, nombreRonda, tablaGrupo } from '../lib/torneos.js';
import { compartirImagen, MODALIDADES } from '../lib/util.js';
import { FORMATOS } from './Torneos.jsx';
import { ApuestasTorneo } from '../components/ApuestasTorneo.jsx';

export default function Torneo() {
  const { id } = useParams();
  const nav = useNavigate();
  const { torneos, torneoEquipos, torneoPartidos, partidas, esAdmin, recargar } = useDatos();
  const t = torneos.find((x) => x.id === id);
  const equipos = torneoEquipos.filter((e) => e.torneo_id === id);
  const partidos = torneoPartidos.filter((p) => p.torneo_id === id);
  const matches = useMemo(() => Object.fromEntries(partidas.map((p) => [p.id, p])), [partidas]);
  const [manual, setManual] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const ref = useRef(null);
  // Pagar las apuestas al subcampeón si quedaron sin pagar (paga una sola vez)
  const { apuestas = [], resultadosApuestas = [] } = useDatos();
  const hayApuestas = apuestas.some((a) => a.torneo_id === id);
  const pagadas = resultadosApuestas.some((a) => a.torneo_id === id && a.liquidada);
  useEffect(() => {
    if (t?.estado === 'terminado' && t.subcampeon_equipo_id && hayApuestas && !pagadas) {
      supabase.rpc('liquidar_torneo', { p_torneo: id }).then(() => recargar());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, t?.estado, t?.subcampeon_equipo_id, hayApuestas, pagadas]);

  if (!t) return <div className="pagina">Torneo no encontrado.</div>;

  const eq = (eid) => equipos.find((e) => e.id === eid);
  const grupos = [...new Set(equipos.map((e) => e.grupo).filter(Boolean))].sort();
  const elim = partidos.filter((p) => p.fase === 'eliminatoria');
  const totalRondas = elim.length ? Math.max(...elim.map((p) => p.ronda)) + 1 : 0;

  const marcarGanador = async (p, ganador) => {
    const lista = partidos.map((x) => ({ ...x }));
    const cambiados = avanzarEnLista(lista, p.id, ganador);
    for (const c of cambiados)
      await supabase.from('torneo_partidos').update({ ganador_equipo: c.ganador_equipo, equipo_a: c.equipo_a, equipo_b: c.equipo_b }).eq('id', c.id);
    const campeon = t.formato !== 'liga' ? campeonEliminacion(lista) : null;
    if (campeon) await coronar(campeon, lista);
    setManual(null);
    recargar();
  };

  const coronar = async (campeonId, lista) => {
    let sub = null;
    if (lista) {
      const final = lista.filter((x) => x.fase === 'eliminatoria').sort((a, b) => b.ronda - a.ronda)[0];
      sub = final ? (final.equipo_a === campeonId ? final.equipo_b : final.equipo_a) : null;
    }
    await supabase
      .from('torneos')
      .update({ estado: 'terminado', campeon_equipo_id: campeonId, subcampeon_equipo_id: sub, campeon_jugadores: eq(campeonId)?.jugadores || [] })
      .eq('id', t.id);
    if (sub) await supabase.rpc('liquidar_torneo', { p_torneo: t.id });
  };

  const generarEliminatoria = async () => {
    const tablas = Object.fromEntries(grupos.map((g) => [g, tablaGrupo(partidos.filter((p) => p.grupo === g), equipos.filter((e) => e.grupo === g).map((e) => e.id), matches)]));
    const nuevos = generarEliminacion(t.id, clasificadosAEliminatoria(tablas));
    const { error } = await supabase.from('torneo_partidos').insert(nuevos);
    if (error) alert(error.message);
    recargar();
  };

  const cerrarLiga = async () => {
    const tabla = tablaGrupo(partidos, equipos.map((e) => e.id), matches);
    if (!tabla[0]) return;
    await coronar(tabla[0].id);
    await supabase.from('torneos').update({ subcampeon_equipo_id: tabla[1]?.id || null }).eq('id', t.id);
    await supabase.rpc('liquidar_torneo', { p_torneo: t.id });
    recargar();
  };

  const foto = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setSubiendo(true);
    try {
      const url = await subirFoto(f, `torneos/${t.id}`);
      await supabase.from('torneos').update({ foto_url: url }).eq('id', t.id);
      recargar();
    } finally {
      setSubiendo(false);
    }
  };

  const borrar = async () => {
    if (!confirm('¿Borrar el torneo? Las partidas jugadas quedan en el historial.')) return;
    await supabase.from('torneos').delete().eq('id', t.id);
    await recargar();
    nav('/torneos');
  };

  const Partido = ({ p }) => {
    const a = eq(p.equipo_a);
    const b = eq(p.equipo_b);
    const m = p.match_id ? matches[p.match_id] : null;
    const res = m?.resumen;
    const listo = a && b && !p.ganador_equipo;
    return (
      <div className="partido-torneo">
        {[a, b].map((x, i) => (
          <div key={i} className={`pt-equipo ${x && p.ganador_equipo === x.id ? 'gano' : ''}`}>
            <span>{x ? x.nombre : <span className="muted">{p.fase === 'eliminatoria' && p.ronda === 0 ? 'Pasa libre' : 'A definir'}</span>}</span>
            {res && <b>{i === 0 ? res.puntos.A : res.puntos.B}</b>}
          </div>
        ))}
        <div className="pt-acciones">
          {m && (
            <Link to={`/partida/${m.id}`} className="link-chico">
              {m.estado === 'en_juego' ? '🔴 En vivo' : 'Ver'}
            </Link>
          )}
          {listo && !m && t.estado === 'en_curso' && (
            <Link to={`/nueva?tp=${p.id}`} className="btn btn-primario chico">
              Jugar
            </Link>
          )}
          {listo && esAdmin && t.estado === 'en_curso' && (
            <button className="btn-icono chico" onClick={() => setManual(p)} title="Cargar ganador a mano">
              ✎
            </button>
          )}
        </div>
      </div>
    );
  };

  const TablaPos = ({ ps, ids }) => {
    const tabla = tablaGrupo(ps, ids, matches);
    return (
      <table className="tabla">
        <thead>
          <tr>
            <th>Equipo</th>
            <th>PJ</th>
            <th>PG</th>
            <th>Dif</th>
          </tr>
        </thead>
        <tbody>
          {tabla.map((f, i) => (
            <tr key={f.id} className={i < 2 ? 'clasifica' : ''}>
              <td>
                <b>{eq(f.id)?.nombre}</b>
                <br />
                <small>
                  <Equipo ids={eq(f.id)?.jugadores || []} />
                </small>
              </td>
              <td>{f.pj}</td>
              <td>{f.pg}</td>
              <td>{f.dif}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  };

  const campeon = t.campeon_equipo_id ? eq(t.campeon_equipo_id) : null;
  const sub = t.subcampeon_equipo_id ? eq(t.subcampeon_equipo_id) : null;
  const gruposCompletos = partidos.filter((p) => p.fase === 'grupos').every((p) => p.ganador_equipo);

  return (
    <div className="pagina">
      <h1>🏆 {t.nombre}</h1>
      <p className="muted">
        {MODALIDADES[t.modalidad]} · {FORMATOS[t.formato]} · a {t.puntos_objetivo}
      </p>

      <ApuestasTorneo torneo={t} equipos={equipos} />

      {campeon && (
        <>
          <div ref={ref} className="campeon">
            <Escudo size={40} />
            <h2>¡Campeones!</h2>
            <div className="coronacion-icono">🏆</div>
            <h3>{campeon.nombre}</h3>
            <Equipo ids={campeon.jugadores} />
            {sub && (
              <p className="chico">
                🥈 Subcampeón: {sub.nombre} (<Equipo ids={sub.jugadores} />)
              </p>
            )}
            {t.foto_url && <img src={t.foto_url} alt="Foto del torneo" className="tc-foto" crossOrigin="anonymous" />}
            <Cruz size={28} />
          </div>
          <button className="btn btn-primario btn-bloque" onClick={() => compartirImagen(ref.current, `campeones-${t.nombre}`)}>
            📤 Compartir
          </button>
        </>
      )}
      <label className="btn">
        📷 {subiendo ? 'Subiendo…' : t.foto_url ? 'Cambiar foto del grupo' : 'Subir foto del grupo'}
        <input type="file" accept="image/*" hidden onChange={foto} />
      </label>

      {grupos.length > 0 &&
        grupos.map((g) => (
          <section key={g}>
            <h2>Grupo {g}</h2>
            <TablaPos ps={partidos.filter((p) => p.grupo === g)} ids={equipos.filter((e) => e.grupo === g).map((e) => e.id)} />
            {partidos
              .filter((p) => p.grupo === g)
              .map((p) => (
                <Partido key={p.id} p={p} />
              ))}
          </section>
        ))}
      {t.formato === 'grupos' && !elim.length && (
        <button className="btn btn-primario btn-bloque" disabled={!gruposCompletos && !esAdmin} onClick={generarEliminatoria}>
          {gruposCompletos ? 'Generar la eliminatoria (pasan los 2 primeros)' : 'Faltan partidos de grupos (un admin puede generar igual)'}
        </button>
      )}

      {t.formato === 'liga' && (
        <section>
          <h2>Tabla</h2>
          <TablaPos ps={partidos} ids={equipos.map((e) => e.id)} />
          {partidos.map((p) => (
            <Partido key={p.id} p={p} />
          ))}
          {t.estado === 'en_curso' && partidos.every((p) => p.ganador_equipo) && (
            <button className="btn btn-primario btn-bloque" onClick={cerrarLiga}>
              Cerrar torneo y coronar al primero
            </button>
          )}
        </section>
      )}

      {elim.length > 0 && (
        <section>
          <h2>Cuadro</h2>
          <div className="cuadro-elim">
            {Array.from({ length: totalRondas }, (_, r) => (
              <div key={r} className="ronda">
                <h4>{nombreRonda(r, totalRondas)}</h4>
                {elim
                  .filter((p) => p.ronda === r)
                  .map((p) => (
                    <Partido key={p.id} p={p} />
                  ))}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3>Equipos</h3>
        {equipos.map((e) => (
          <p key={e.id}>
            <b>{e.nombre}</b>: <Equipo ids={e.jugadores} />
          </p>
        ))}
      </section>

      {esAdmin && (
        <button className="btn btn-peligro" onClick={borrar}>
          Borrar torneo
        </button>
      )}

      {manual && (
        <Modal titulo="¿Quién ganó?" onCerrar={() => setManual(null)}>
          <p className="muted chico">Para partidos que se jugaron sin anotarlos en la app.</p>
          {[manual.equipo_a, manual.equipo_b].map((eid) => (
            <button key={eid} className="btn btn-bloque" onClick={() => marcarGanador(manual, eid)}>
              {eq(eid)?.nombre}
            </button>
          ))}
        </Modal>
      )}
    </div>
  );
}
