import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { BuscadorJugadores, Modal, NombreJugador, Tabs } from '../components/ui.jsx';
import Mesa from '../components/Mesa.jsx';
import { crucesPica } from '../lib/engine.js';
import { fechaJornada, nombreCorto } from '../lib/util.js';
import { uid } from '../lib/torneos.js';
import { getReglas } from '../lib/reglas.js';
import { Equipo } from '../components/ui.jsx';

const CANT = { '1v1': 2, '2v2': 4, '3v3': 6 };

export async function jornadaDeHoy() {
  const fecha = fechaJornada();
  await supabase.from('jornadas').upsert({ fecha }, { onConflict: 'fecha', ignoreDuplicates: true });
  const { data } = await supabase.from('jornadas').select('*').eq('fecha', fecha).single();
  return data;
}

export default function NuevaPartida() {
  const { yo, jugadores, jugadorPorId, torneos, torneoEquipos, torneoPartidos, jornadas, faltaMigracion, recargar } = useDatos();
  const nav = useNavigate();
  const loc = useLocation();
  const R = getReglas();
  const sorteoHoy = jornadas.find((j) => j.fecha === fechaJornada())?.sorteo || null;
  const [params] = useSearchParams();
  const tpId = params.get('tp');
  const tp = tpId ? torneoPartidos.find((x) => x.id === tpId) : null;
  const torneo = tp ? torneos.find((t) => t.id === tp.torneo_id) : null;

  const inicial = loc.state || {};
  const [modalidad, setModalidad] = useState(inicial.modalidad || '2v2');
  const [objetivo, setObjetivo] = useState(R.objetivos.includes(30) ? 30 : R.objetivos[R.objetivos.length - 1]);
  const [pica, setPica] = useState(R.pica_por_defecto);
  const [asientos, setAsientos] = useState(inicial.asientos || Array(4).fill(null));
  const [repartidor, setRepartidor] = useState(null);
  const [modoRepartidor, setModoRepartidor] = useState(false);
  const [eligiendo, setEligiendo] = useState(null);
  const [anotador, setAnotador] = useState(yo?.id || '');
  const [guardando, setGuardando] = useState(false);
  const [err, setErr] = useState(null);

  // Partida de torneo: equipos y reglas precargados.
  useEffect(() => {
    if (!tp || !torneo) return;
    const ea = torneoEquipos.find((e) => e.id === tp.equipo_a);
    const eb = torneoEquipos.find((e) => e.id === tp.equipo_b);
    if (!ea || !eb) return;
    setModalidad(torneo.modalidad);
    setObjetivo(torneo.puntos_objetivo);
    const s = [];
    for (let i = 0; i < ea.jugadores.length; i++) s.push(ea.jugadores[i], eb.jugadores[i]);
    setAsientos(s);
  }, [tp, torneo, torneoEquipos]);

  const cambiarModalidad = (m) => {
    setModalidad(m);
    setAsientos((prev) => {
      const n = CANT[m];
      return [...prev.slice(0, n), ...Array(Math.max(0, n - prev.length)).fill(null)].slice(0, n);
    });
    setRepartidor(null);
  };

  const completos = asientos.every(Boolean);
  const cruces = useMemo(() => (modalidad === '3v3' && completos ? crucesPica(asientos) : []), [modalidad, completos, asientos]);

  const tocar = (i) => {
    if (modoRepartidor) {
      setRepartidor(i);
      setModoRepartidor(false);
    } else setEligiendo(i);
  };

  const elegir = (id) => {
    setAsientos((prev) => prev.map((x, i) => (i === eligiendo ? id : x === id ? null : x)));
    setEligiendo(null);
  };

  const crear = async () => {
    setErr(null);
    if (!completos) return setErr('Faltan jugadores en la mesa.');
    if (repartidor == null) return setErr('Tocá "¿Quién reparte?" y elegí al que reparte primero.');
    setGuardando(true);
    try {
      const jornada = await jornadaDeHoy();
      const id = uid();
      const { error } = await supabase.from('partidas').insert({
        id,
        modalidad,
        puntos_objetivo: objetivo,
        asientos,
        repartidor_inicial: repartidor,
        anotador_id: anotador || yo.id,
        created_by: yo.id,
        jornada_id: jornada?.id || null,
        torneo_partido_id: tp?.id || null,
        // Versión 2: reglas con las que se juega y pica-pica sí/no (si ya se corrió la migración)
        ...(faltaMigracion ? {} : { reglas: getReglas(), pica: modalidad === '3v3' ? pica : true }),
      });
      if (error) throw error;
      if (tp) await supabase.from('torneo_partidos').update({ match_id: id }).eq('id', tp.id);
      await recargar();
      nav(`/partida/${id}`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="pagina">
      <h1>Nueva partida</h1>
      {torneo && <p className="chip chip-oro">🏆 {torneo.nombre}</p>}

      {!tp && (
        <>
          <Tabs
            opciones={[
              ['1v1', '1 vs 1'],
              ['2v2', 'Parejas'],
              ['3v3', 'Tríos'],
            ]}
            valor={modalidad}
            onCambio={cambiarModalidad}
          />
          <Tabs opciones={R.objetivos.map((n) => [n, `A ${n}`])} valor={objetivo} onCambio={setObjetivo} />
          {modalidad === '3v3' && (
            <label className="switch">
              <input type="checkbox" checked={pica} onChange={(e) => setPica(e.target.checked)} /> Se juega pica-pica
            </label>
          )}
          <Link to="/sorteo" className="btn btn-bloque">
            🎲 Sortear parejas de la noche
          </Link>
          {sorteoHoy?.mesas?.length > 0 && (
            <section className="tarjeta">
              <h3>Parejas de la noche</h3>
              {sorteoHoy.mesas.map((m, i) => (
                <div key={i} className="fila-mesa">
                  <span>
                    <Equipo ids={m.A} /> <span className="muted">vs</span> <Equipo ids={m.B} />
                  </span>
                  <button
                    className="btn chico"
                    onClick={() => {
                      const s2 = [];
                      for (let k = 0; k < m.A.length; k++) s2.push(m.A[k], m.B[k]);
                      setModalidad(sorteoHoy.modalidad);
                      setAsientos(s2);
                      setRepartidor(null);
                    }}
                  >
                    Sentarlos
                  </button>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      <section className="centrado">
        <p className="muted chico">
          Tocá cada lugar para sentar a un jugador. Van alternados: <b className="txt-a">Equipo A</b> y <b className="txt-b">Equipo B</b>. El
          orden es el de juego (el reparto pasa a la derecha).
        </p>
        <Mesa asientos={asientos} repartidor={repartidor} onTocar={tocar} mostrarCruces={modalidad === '3v3'} />
        <button
          className={`btn ${modoRepartidor ? 'btn-primario' : ''}`}
          onClick={() => setModoRepartidor((v) => !v)}
          disabled={!completos}
        >
          🃏 {modoRepartidor ? 'Tocá al que reparte…' : repartidor == null ? '¿Quién reparte?' : `Reparte ${nombreCorto(jugadorPorId[asientos[repartidor]])} (cambiar)`}
        </button>
      </section>

      {cruces.length > 0 && (
        <section className="tarjeta">
          <h3>Cruces del pica-pica</h3>
          {cruces.map((c, i) => (
            <p key={i}>
              <NombreJugador id={c.A} link={false} /> <span className="muted">vs</span> <NombreJugador id={c.B} link={false} />
            </p>
          ))}
          <p className="muted chico">Cada uno juega contra el rival que tiene enfrente.</p>
        </section>
      )}

      <label>
        ¿Quién anota?
        <select value={anotador} onChange={(e) => setAnotador(e.target.value)}>
          {jugadores
            .filter((j) => j.activo && j.user_id)
            .map((j) => (
              <option key={j.id} value={j.id}>
                {nombreCorto(j)}
                {j.id === yo?.id ? ' (yo)' : ''}
                {asientos.includes(j.id) ? '' : ' · mirando'}
              </option>
            ))}
        </select>
      </label>

      {err && <p className="aviso">{err}</p>}
      <button className="btn btn-primario btn-grande btn-bloque" onClick={crear} disabled={guardando}>
        {guardando ? 'Creando…' : '¡A jugar!'}
      </button>

      {eligiendo != null && (
        <Modal titulo={`Lugar ${eligiendo + 1}`} onCerrar={() => setEligiendo(null)}>
          <BuscadorJugadores excluir={[]} onElegir={elegir} />
          {asientos[eligiendo] && (
            <button
              className="btn btn-bloque"
              onClick={() => {
                setAsientos((p) => p.map((x, i) => (i === eligiendo ? null : x)));
                setEligiendo(null);
              }}
            >
              Dejar vacío
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}
