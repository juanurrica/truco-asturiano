import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { equiposDesdeAsientos } from '../lib/engine.js';
import { fechaLinda, horaLinda, MODALIDADES, nombreCorto } from '../lib/util.js';
import { Equipo, NombreJugador } from './ui.jsx';
import { recordsBatidos } from '../lib/stats.js';
import { fmtX } from '../lib/timba.js';

export const EMOJIS = ['👏', '😂', '🔥', '😭', '🧉', '🍷'];

export function Reacciones({ partidaId, reacciones, onCambio }) {
  const { yo } = useDatos();
  const mias = new Set(reacciones.filter((r) => r.jugador_id === yo?.id).map((r) => r.emoji));
  const toggle = async (emoji) => {
    if (!yo) return;
    if (mias.has(emoji))
      await supabase.from('reacciones').delete().match({ partida_id: partidaId, jugador_id: yo.id, emoji });
    else await supabase.from('reacciones').insert({ partida_id: partidaId, jugador_id: yo.id, emoji });
    onCambio && onCambio();
  };
  return (
    <div className="reacciones">
      {EMOJIS.map((e) => {
        const n = reacciones.filter((r) => r.emoji === e).length;
        return (
          <button key={e} className={mias.has(e) ? 'mia' : ''} onClick={() => toggle(e)}>
            {e}
            {n > 0 && <small>{n}</small>}
          </button>
        );
      })}
    </div>
  );
}

// Frases del feed a partir del resumen de la partida.
export function frasesMomentos(p, jugadorPorId) {
  const out = [];
  for (const [id, r] of Object.entries(p.resumen?.jugadores || {})) {
    const n = nombreCorto(jugadorPorId[id]);
    if (r.anchos) out.push(`⚔️ ¡A ${n} le salió el ancho de espada${r.anchos > 1 ? ` ${r.anchos} veces` : ''}!`);
    if (r.faltas) out.push(`💥 ${n} ganó ${r.faltas > 1 ? `${r.faltas} Faltas Envido` : 'una Falta Envido'}`);
    if (r.anchosPerdidos) out.push(`🗑️ ${n} tenía el ancho y perdió la mano`);
    if (r.leGanoAlAncho) out.push(`🛡️ ${n} le ganó la mano a uno que tenía el ancho${r.leGanoAlAncho > 1 ? ` (${r.leGanoAlAncho} veces)` : ''}`);
    if ((r.tantos || []).includes(33)) out.push(`🎯 ${n} ganó un envido con 33`);
  }
  return out;
}

export function TarjetaPartida({ p, reacciones = [], onCambio, extras = [] }) {
  const { jugadorPorId } = useDatos();
  const e = equiposDesdeAsientos(p.asientos);
  const r = p.resumen;
  const g = r?.ganador;
  return (
    <article className="tarjeta tarjeta-partida">
      <Link to={`/partida/${p.id}`} className="tp-link">
        <div className="tp-cab">
          <span className="chip">{MODALIDADES[p.modalidad]}</span>
          {p.torneo_partido_id && <span className="chip chip-oro">🏆 Torneo</span>}
          <span className="muted chico">
            {fechaLinda(p.finished_at || p.started_at)} · {horaLinda(p.finished_at || p.started_at)}
          </span>
        </div>
        <div className={`tp-equipo ${g === 'A' ? 'gano' : ''}`}>
          <Equipo ids={e.A} />
          <b>{r?.puntos.A ?? 0}</b>
        </div>
        <div className={`tp-equipo ${g === 'B' ? 'gano' : ''}`}>
          <Equipo ids={e.B} />
          <b>{r?.puntos.B ?? 0}</b>
        </div>
        {r?.mvp && (
          <p className="tp-mvp">
            🏅 MVP asturiano: <NombreJugador id={r.mvp} link={false} />
          </p>
        )}
        {extras.map((f) => (
          <p key={f} className="tp-momento tp-record">
            {f}
          </p>
        ))}
        {frasesMomentos(p, jugadorPorId).map((f) => (
          <p key={f} className="tp-momento">
            {f}
          </p>
        ))}
      </Link>
      <Reacciones partidaId={p.id} reacciones={reacciones} onCambio={onCambio} />
    </article>
  );
}

export default function Feed({ limite = 25, filtro = () => true }) {
  const { terminadas, resultadosApuestas = [], jugadorPorId } = useDatos();
  // Solo lo excepcional: récords batidos y batacazos (x3 o más)
  const batidos = useMemo(() => recordsBatidos(terminadas), [terminadas]);
  const extrasDe = (p) => [
    ...(batidos[p.id] || []).map((t) => `🚨 ¡Récord! ${t}`),
    ...resultadosApuestas
      .filter((a) => a.partida_id === p.id && a.liquidada && a.x >= 3)
      .map((a) => `🤑 ${nombreCorto(jugadorPorId[a.jugador_id])} apostó ${a.monto} y cobró ${a.cobro} (${fmtX(a.x)})`),
  ];
  const lista = [...terminadas].filter(filtro).reverse().slice(0, limite);
  const [reacciones, setReacciones] = useState([]);
  const ids = lista.map((p) => p.id).join(',');
  const cargar = async () => {
    if (!ids) return;
    const { data } = await supabase.from('reacciones').select('*').in('partida_id', ids.split(','));
    setReacciones(data || []);
  };
  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  if (!lista.length) return <p className="vacio">Todavía no hay partidas terminadas. ¡A repartir!</p>;
  return (
    <div className="feed">
      {lista.map((p) => (
        <TarjetaPartida key={p.id} p={p} reacciones={reacciones.filter((r) => r.partida_id === p.id)} onCambio={cargar} extras={extrasDe(p)} />
      ))}
    </div>
  );
}
