import { supabase } from './supabase.js';
import { encolarCambioPartida, encolarEvento, sincronizar } from './sync.js';
import { resumenPartida } from './engine.js';
import { avanzarEnLista, campeonEliminacion, uid } from './torneos.js';
import { nombreCorto } from './util.js';

export function nuevoEvento(partida, eventos, yo, tipo, payload = {}) {
  const seq = eventos.reduce((m, e) => Math.max(m, e.seq || 0), 0) + 1;
  const ev = {
    id: uid(),
    partida_id: partida.id,
    seq,
    tipo,
    payload,
    created_by: yo?.id || null,
    ts: new Date().toISOString(),
  };
  encolarEvento(ev);
  return ev;
}

// Cierra la partida: guarda el resumen y, si es de torneo, avanza el cuadro.
export async function cerrarPartida(partida, estado, { torneoPartidos = [], torneoEquipos = [], torneos = [] } = {}) {
  const resumen = resumenPartida(estado);
  const cambios = { estado: 'terminada', resumen, finished_at: new Date().toISOString() };
  encolarCambioPartida(partida.id, cambios);
  // Pagar las apuestas (si no hay internet, se paga cuando alguien abra el resumen).
  try {
    await sincronizar();
    await supabase.rpc('liquidar_partida', { p_partida: partida.id });
  } catch {
    /* se reintenta desde el resumen */
  }

  if (partida.torneo_partido_id && estado.ganador) {
    try {
      const tp = torneoPartidos.find((x) => x.id === partida.torneo_partido_id);
      if (tp && !tp.ganador_equipo) {
        const jugGanador = partida.asientos[estado.ganador === 'A' ? 0 : 1];
        const eqA = torneoEquipos.find((e) => e.id === tp.equipo_a);
        const ganadorEquipo = eqA && eqA.jugadores.includes(jugGanador) ? tp.equipo_a : tp.equipo_b;
        const lista = torneoPartidos.filter((x) => x.torneo_id === tp.torneo_id).map((x) => ({ ...x }));
        const cambiados = avanzarEnLista(lista, tp.id, ganadorEquipo);
        for (const c of cambiados) {
          await supabase
            .from('torneo_partidos')
            .update({ ganador_equipo: c.ganador_equipo, equipo_a: c.equipo_a, equipo_b: c.equipo_b })
            .eq('id', c.id);
        }
        const torneo = torneos.find((t) => t.id === tp.torneo_id);
        if (torneo && torneo.formato !== 'liga') {
          const campeon = campeonEliminacion(lista);
          if (campeon) {
            const final = lista.filter((x) => x.fase === 'eliminatoria').sort((a, b) => b.ronda - a.ronda)[0];
            const sub = final.equipo_a === campeon ? final.equipo_b : final.equipo_a;
            const eq = torneoEquipos.find((e) => e.id === campeon);
            await supabase
              .from('torneos')
              .update({ estado: 'terminado', campeon_equipo_id: campeon, subcampeon_equipo_id: sub, campeon_jugadores: eq?.jugadores || [] })
              .eq('id', torneo.id);
            await supabase.rpc('liquidar_torneo', { p_torneo: torneo.id });
          }
        }
      }
    } catch (e) {
      console.warn('No se pudo actualizar el torneo', e);
    }
  }
  return cambios;
}

// Descripción legible de un evento para el detalle mano por mano.
const NIVEL = { 1: 'Truco', 2: 'Retruco', 3: 'Vale Cuatro' };
const CANTO = { E: 'Envido', R: 'Real Envido', F: 'Falta Envido' };

export function describirEvento(ev, jugadorPorId, mano) {
  const p = ev.payload || {};
  const quien = (id) => nombreCorto(jugadorPorId[id]);
  const cruceJug = p.cruce != null && mano?.cruces?.[p.cruce] ? mano.cruces[p.cruce][p.equipo] : null;
  const jug = p.jugador || cruceJug;
  const eq = p.equipo ? `Equipo ${p.equipo}` : '';
  switch (ev.tipo) {
    case 'envido':
      return `${(p.cadena || []).map((c) => CANTO[c]).join(' + ')} ${p.querido ? 'querido' : 'no querido'} → ${eq}${
        p.querido && jug ? ` (${quien(jug)}${p.tantos != null ? `, ${p.tantos}` : ''})` : ''
      }`;
    case 'truco':
      return `${NIVEL[p.nivel]} ${p.querido ? 'querido' : 'no querido'} → ${eq}${p.querido && jug ? ` (${quien(jug)})` : ''}`;
    case 'mano_simple':
      return `Mano sin truco / al mazo → ${eq} (1)`;
    case 'ajuste':
      return `Ajuste manual: ${p.delta > 0 ? '+' : ''}${p.delta} a ${eq} (lo hizo ${quien(ev.created_by)})`;
    case 'momento':
      if (p.tipo === 'ancho_espada') return `⚔️ A ${quien(p.jugador)} le salió el ancho de espada`;
      return `🗑️ ${quien(p.jugador)} tenía el ancho y perdió la mano${p.ganador ? `: le ganó ${quien(p.ganador)} 🛡️` : ''}`;
    default:
      return ev.tipo;
  }
}
