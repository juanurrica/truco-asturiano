import { useState } from 'react';
import { supabase, traerTodo } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { REGLAS_DEFECTO, getReglas, mezclarReglas } from '../lib/reglas.js';
import { calcularEstado, resumenPartida } from '../lib/engine.js';

const CAMPOS = [
  ['Juego', [
    ['falta_malas', 'Falta Envido en malas vale'],
    ['falta_pica', 'Falta Envido en un cruce de pica-pica vale'],
    ['pica_inicio', 'El pica-pica arranca cuando un equipo llega a'],
    ['pica_fin', 'El pica-pica termina al completar una ronda con'],
  ]],
  ['MVP asturiano (cuánto suma cada cosa)', [
    ['mvp.punto', 'Cada punto aportado'],
    ['mvp.ancho', 'Le salió el ancho de espada'],
    ['mvp.falta', 'Ganó una Falta Envido'],
    ['mvp.leGanoAlAncho', 'Le ganó al que tenía el ancho'],
    ['mvp.anchoPerdido', 'Tenía el ancho y perdió (resta)'],
  ]],
  ['Estadísticas', [
    ['papa_minimo', 'Victorias mínimas para ser "papá de" alguien'],
    ['jornada_corte', 'La jornada cuenta hasta las (hora de la mañana)'],
  ]],
  ['Timba', [
    ['reputacion_inicial', 'Reputación con la que arranca cada uno'],
    ['bolsa_por_jugador', 'Bolsa para cada jugador que gana (% del pozo)'],
    ['tope_apuesta_pct', 'Tope por apuesta (% de lo que tenés)'],
    ['prestamo_descuento_pct', 'De lo que gana un deudor, va a pagar la deuda (%)'],
    ['arieta_umbral', 'Arieta presta si tenés menos de'],
    ['arieta_monto', 'Arieta presta'],
    ['arieta_devolver', 'A Arieta se le devuelve'],
  ]],
];

const leer = (r, k) => (k.startsWith('mvp.') ? r.mvp[k.slice(4)] : r[k]);
const defecto = (k) => leer(REGLAS_DEFECTO, k);

export default function Reglas() {
  const { yo, reglas, terminadas, faltaMigracion, recargar } = useDatos();
  const [r, setR] = useState(() => mezclarReglas(reglas));
  const [objetivos, setObjetivos] = useState(() => mezclarReglas(reglas).objetivos.join(', '));
  const [msg, setMsg] = useState(null);
  const [modoRecalc, setModoRecalc] = useState('propias');
  const [progreso, setProgreso] = useState(null);

  if (faltaMigracion) return <p className="aviso">Las reglas se pueden cambiar cuando se corra la migración de la versión 2.</p>;

  const setCampo = (k, v) => {
    const n = v === '' ? '' : Number(v);
    if (k.startsWith('mvp.')) setR({ ...r, mvp: { ...r.mvp, [k.slice(4)]: n } });
    else setR({ ...r, [k]: n });
  };

  const guardar = async () => {
    setMsg(null);
    const objs = objetivos
      .split(/[,\s]+/)
      .map(Number)
      .filter((n) => n >= 5 && n % 5 === 0);
    if (!objs.length) return setMsg('Poné al menos un puntaje (múltiplo de 5), por ejemplo: 15, 30.');
    const datos = { ...r, objetivos: [...new Set(objs)].sort((a, b) => a - b) };
    for (const [, campos] of CAMPOS) for (const [k] of campos) if (leer(datos, k) === '' || Number.isNaN(leer(datos, k))) return setMsg('Hay un número vacío.');
    const { error } = await supabase.from('reglas').update({ datos, updated_at: new Date().toISOString(), updated_by: yo.id }).eq('id', 1);
    if (error) return setMsg(error.message);
    setMsg('¡Guardado! Vale para las partidas nuevas.');
    recargar();
  };

  const recalcular = async () => {
    const texto =
      modoRecalc === 'actuales'
        ? 'Se van a recalcular TODAS las partidas con las reglas de ahora (cambia resultados viejos si cambiaste reglas de juego). ¿Seguir?'
        : 'Se recalculan las estadísticas de todas las partidas, cada una con las reglas con que se jugó. ¿Seguir?';
    if (!confirm(texto)) return;
    setProgreso('Bajando lo anotado…');
    const eventos = await traerTodo('eventos');
    const porPartida = {};
    for (const e of eventos) (porPartida[e.partida_id] ||= []).push(e);
    let n = 0;
    for (const p of terminadas) {
      n += 1;
      const evs = porPartida[p.id];
      if (!evs?.length) continue;
      const base = modoRecalc === 'actuales' ? { ...p, reglas: getReglas() } : p;
      const resumen = resumenPartida(calcularEstado(base, evs));
      const cambios = { resumen };
      if (modoRecalc === 'actuales') cambios.reglas = getReglas();
      await supabase.from('partidas').update(cambios).eq('id', p.id);
      if (n % 5 === 0) setProgreso(`Recalculando… ${n} de ${terminadas.length}`);
    }
    setProgreso(`Listo: ${terminadas.length} partidas recalculadas.`);
    recargar();
  };

  return (
    <section>
      <p className="muted chico">Solo vos (admin) ves esto. Los cambios valen para las partidas nuevas; las viejas quedan como se jugaron.</p>
      <div className="tarjeta form">
        <h3>Puntajes</h3>
        <label>
          A cuántos se puede jugar (separados por coma, múltiplos de 5)
          <input value={objetivos} onChange={(e) => setObjetivos(e.target.value)} />
        </label>
        <label className="switch">
          <input type="checkbox" checked={r.pica_por_defecto} onChange={(e) => setR({ ...r, pica_por_defecto: e.target.checked })} /> En tríos, se juega
          pica-pica de entrada
        </label>
      </div>
      {CAMPOS.map(([titulo, campos]) => (
        <div key={titulo} className="tarjeta form">
          <h3>{titulo}</h3>
          {campos.map(([k, label]) => (
            <label key={k} className="regla">
              <span>
                {label}
                {leer(r, k) !== defecto(k) && <small className="muted"> (antes {defecto(k)})</small>}
              </span>
              <input inputMode="numeric" value={leer(r, k)} onChange={(e) => setCampo(k, e.target.value.replace(/[^\d-]/g, ''))} />
            </label>
          ))}
        </div>
      ))}
      {msg && <p className="aviso">{msg}</p>}
      <div className="fila-botones">
        <button className="btn btn-primario" onClick={guardar}>
          Guardar reglas
        </button>
        <button
          className="btn btn-suave"
          onClick={() => {
            setR(mezclarReglas({}));
            setObjetivos(REGLAS_DEFECTO.objetivos.join(', '));
          }}
        >
          Volver a las de siempre
        </button>
      </div>

      <div className="tarjeta form">
        <h3>🔄 Recalcular estadísticas</h3>
        <p className="muted chico">Rearma las tablas, el MVP y los récords desde lo anotado. Sirve si cambiaste las reglas del MVP o algo se ve raro.</p>
        <label className="switch">
          <input type="radio" checked={modoRecalc === 'propias'} onChange={() => setModoRecalc('propias')} /> Cada partida con sus reglas
        </label>
        <label className="switch">
          <input type="radio" checked={modoRecalc === 'actuales'} onChange={() => setModoRecalc('actuales')} /> Todas con las reglas de ahora
        </label>
        <button className="btn" onClick={recalcular} disabled={progreso?.startsWith('Recalc') || progreso?.startsWith('Bajando')}>
          Recalcular
        </button>
        {progreso && <p className="aviso">{progreso}</p>}
      </div>
    </section>
  );
}
