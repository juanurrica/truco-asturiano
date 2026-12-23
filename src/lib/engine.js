// Motor del anotador de truco.
// El estado de una partida se reconstruye siempre a partir de su lista de eventos
// (event sourcing). Así funcionan "deshacer", las correcciones y el modo sin conexión.

import { getReglas, reglasDePartida, tieneMalas, mitad } from './reglas.js';

// Valores de pica-pica por defecto (el admin los puede cambiar en Reglas)
export const PICA_INICIO = 5;
export const PICA_FIN = 25;

export const equipoDeAsiento = (asiento) => (asiento % 2 === 0 ? 'A' : 'B');
export const rival = (eq) => (eq === 'A' ? 'B' : 'A');

export function equiposDesdeAsientos(asientos) {
  return {
    A: asientos.filter((_, i) => i % 2 === 0),
    B: asientos.filter((_, i) => i % 2 === 1),
  };
}

// Cruces del pica-pica: cada uno juega contra el rival que tiene enfrente
// (el oponente que no está a su lado). En una mesa de 6: 1-4, 2-5, 3-6.
export function crucesPica(asientos) {
  if (asientos.length !== 6) return [];
  return [0, 1, 2].map((i) => {
    const s1 = i;
    const s2 = i + 3;
    const a = equipoDeAsiento(s1) === 'A' ? s1 : s2;
    const b = a === s1 ? s2 : s1;
    return { A: asientos[a], B: asientos[b], asientoA: a, asientoB: b };
  });
}

// ---------- Cálculo de puntos de los cantos ----------

const VALOR_ENVIDO = { E: 2, R: 3 };

// Falta Envido (reglas del grupo, configurables):
// - En un cruce de pica-pica vale 6.
// - Si el que va ganando está en malas, vale 15.
// - Si no, vale lo que le falta al que va ganando para llegar al total.
export function puntosFalta(puntos, objetivo, enPica = false, R = getReglas()) {
  if (enPica) return R.falta_pica;
  const lider = Math.max(puntos.A, puntos.B);
  if (tieneMalas(objetivo) && lider < mitad(objetivo)) return R.falta_malas;
  return objetivo - lider;
}

export function puntosEnvido(cadena, querido, puntos, objetivo, enPica = false, R = getReglas()) {
  if (!cadena || cadena.length === 0) return 0;
  if (!querido) {
    const previos = cadena.slice(0, -1).reduce((s, c) => s + (VALOR_ENVIDO[c] || 0), 0);
    return Math.max(1, previos);
  }
  if (cadena.includes('F')) return puntosFalta(puntos, objetivo, enPica, R);
  return cadena.reduce((s, c) => s + (VALOR_ENVIDO[c] || 0), 0);
}

// nivel: 1 truco, 2 retruco, 3 vale cuatro
export function puntosTruco(nivel, querido) {
  return querido ? nivel + 1 : nivel;
}


// ---------- Reconstrucción del estado ----------

export function ordenarEventos(eventos) {
  return [...eventos].sort((a, b) => (a.seq - b.seq) || String(a.ts || '').localeCompare(String(b.ts || '')));
}

export function eventosActivos(eventos) {
  const ordenados = ordenarEventos(eventos);
  const deshechos = new Set(ordenados.filter((e) => e.tipo === 'deshacer').map((e) => e.payload.target));
  return ordenados.filter((e) => e.tipo !== 'deshacer' && !deshechos.has(e.id));
}

function statsJugadorVacio(equipo) {
  return {
    equipo,
    puntos: 0,
    envidos: 0,
    tantos: [],
    trucos: 0,
    valeCuatro: 0,
    faltas: 0,
    faltaEnMalas: 0,
    anchos: 0,
    anchosPerdidos: 0,
    leGanoAlAncho: 0,
    impacto: 0,
    mvpManos: 0,
  };
}

function nuevaMano(n, tipo, repartidor, asientos) {
  return {
    n,
    tipo, // 'redonda' | 'pica'
    repartidor,
    puntos: { A: 0, B: 0 },
    porJugador: {},
    momentos: [],
    cruces: tipo === 'pica' ? crucesPica(asientos).map((c) => ({ ...c, puntos: { A: 0, B: 0 } })) : null,
    eventos: [],
    cerrada: false,
    mvp: null,
  };
}

/**
 * match: { modalidad: '1v1'|'2v2'|'3v3', puntos_objetivo: 15|30, asientos: [ids], repartidor_inicial }  (se juega sin flor)
 * eventos: lista de { id, seq, tipo, payload }
 */
export function calcularEstado(match, eventos = []) {
  const asientos = match.asientos || [];
  const n = asientos.length || 2;
  const objetivo = match.puntos_objetivo || 30;
  const R = reglasDePartida(match);
  const esTrio = match.modalidad === '3v3' && n === 6 && match.pica !== false;

  const st = {
    puntos: { A: 0, B: 0 },
    ganador: null,
    repartidor: match.repartidor_inicial ?? 0,
    picaIniciado: false,
    picaTerminado: false,
    rondasPica: 0,
    manos: [],
    jugadores: {},
    maxDesventaja: { A: 0, B: 0 },
    ultimoEvento: null,
  };
  asientos.forEach((id, i) => {
    st.jugadores[id] = statsJugadorVacio(equipoDeAsiento(i));
  });
  st.reglas = R;
  st.manos.push(nuevaMano(0, 'redonda', st.repartidor, asientos));

  const manoActual = () => st.manos[st.manos.length - 1];

  const recalcularGanador = () => {
    st.ganador = st.puntos.A >= objetivo ? 'A' : st.puntos.B >= objetivo ? 'B' : null;
  };

  const sumar = (equipo, pts, jugador, cruce) => {
    if (st.ganador) return 0;
    const real = Math.max(0, Math.min(pts, objetivo - st.puntos[equipo]));
    st.puntos[equipo] += real;
    const mano = manoActual();
    mano.puntos[equipo] += real;
    if (cruce != null && mano.cruces && mano.cruces[cruce]) mano.cruces[cruce].puntos[equipo] += real;
    if (jugador && st.jugadores[jugador]) {
      st.jugadores[jugador].puntos += real;
      mano.porJugador[jugador] = (mano.porJugador[jugador] || 0) + real;
    }
    st.maxDesventaja.A = Math.max(st.maxDesventaja.A, st.puntos.B - st.puntos.A);
    st.maxDesventaja.B = Math.max(st.maxDesventaja.B, st.puntos.A - st.puntos.B);
    recalcularGanador();
    return real;
  };

  // En pica-pica, el jugador del cruce que ganó el canto se deduce solo.
  const jugadorAtribuido = (p, equipo) => {
    const mano = manoActual();
    if (p.cruce != null && mano.cruces && mano.cruces[p.cruce]) return mano.cruces[p.cruce][equipo];
    return p.jugador || null;
  };

  for (const ev of eventosActivos(eventos)) {
    const p = ev.payload || {};
    const mano = manoActual();
    st.ultimoEvento = ev;

    switch (ev.tipo) {
      case 'envido': {
        if (st.ganador) break;
        const eq = p.equipo;
        const enMalas = tieneMalas(objetivo) && Math.max(st.puntos.A, st.puntos.B) < mitad(objetivo);
        const pts = puntosEnvido(p.cadena, p.querido, st.puntos, objetivo, p.cruce != null, R);
        const j = p.querido ? jugadorAtribuido(p, eq) : null;
        sumar(eq, pts, j, p.cruce);
        if (j && st.jugadores[j]) {
          const js = st.jugadores[j];
          js.envidos += 1;
          if (p.tantos != null) js.tantos.push(Number(p.tantos));
          if (p.cadena.includes('F')) {
            js.faltas += 1;
            if (enMalas) js.faltaEnMalas += 1;
            mano.momentos.push({ tipo: 'falta', jugador: j });
          }
        }
        mano.eventos.push(ev);
        break;
      }
      case 'truco': {
        if (st.ganador) break;
        const eq = p.equipo;
        const j = p.querido ? jugadorAtribuido(p, eq) : null;
        sumar(eq, puntosTruco(p.nivel, p.querido), j, p.cruce);
        if (j && st.jugadores[j]) {
          st.jugadores[j].trucos += 1;
          if (p.nivel === 3) st.jugadores[j].valeCuatro += 1;
        }
        mano.eventos.push(ev);
        break;
      }
      case 'mano_simple': {
        // Mano sin truco querido o ida al mazo: 1 punto, sin atribuir a nadie.
        if (st.ganador) break;
        sumar(p.equipo, 1, null, p.cruce);
        mano.eventos.push(ev);
        break;
      }
      case 'ajuste': {
        const eq = p.equipo;
        st.puntos[eq] = Math.max(0, Math.min(objetivo, st.puntos[eq] + p.delta));
        mano.puntos[eq] = Math.max(0, mano.puntos[eq] + p.delta);
        recalcularGanador();
        mano.eventos.push(ev);
        break;
      }
      case 'momento': {
        if (p.jugador && st.jugadores[p.jugador]) {
          if (p.tipo === 'ancho_espada') st.jugadores[p.jugador].anchos += 1;
          if (p.tipo === 'ancho_perdido') st.jugadores[p.jugador].anchosPerdidos += 1;
        }
        // Al que le ganó la mano al que tenía el ancho de espada.
        if (p.tipo === 'ancho_perdido' && p.ganador && st.jugadores[p.ganador]) st.jugadores[p.ganador].leGanoAlAncho += 1;
        mano.momentos.push({ tipo: p.tipo, jugador: p.jugador, ganador: p.ganador || null });
        mano.eventos.push(ev);
        break;
      }
      case 'cambiar_repartidor': {
        st.repartidor = p.asiento;
        mano.repartidor = p.asiento;
        break;
      }
      case 'fin_mano': {
        if (st.ganador) break;
        mano.cerrada = true;
        let siguiente = 'redonda';
        if (esTrio) {
          if (mano.tipo === 'pica') {
            st.rondasPica += 1;
            if (Math.max(st.puntos.A, st.puntos.B) >= R.pica_fin) st.picaTerminado = true;
          }
          if (!st.picaTerminado) {
            if (!st.picaIniciado && Math.max(st.puntos.A, st.puntos.B) >= R.pica_inicio) {
              st.picaIniciado = true;
              siguiente = 'pica';
            } else if (st.picaIniciado) {
              siguiente = mano.tipo === 'pica' ? 'redonda' : 'pica';
            }
          }
        }
        st.repartidor = (st.repartidor + 1) % n;
        st.manos.push(nuevaMano(st.manos.length, siguiente, st.repartidor, asientos));
        break;
      }
      default:
        break;
    }
  }

  calcularImpacto(st, R.mvp);
  return st;
}

// Quién es mano (juega primero): el de la derecha del que reparte.
export function asientoMano(repartidor, n) {
  return (repartidor + 1) % n;
}

// En un cruce de pica-pica, es mano el que viene primero después del que reparte.
export function manoDelCruce(cruce, repartidor, n) {
  const distA = (cruce.asientoA - repartidor + n) % n || n;
  const distB = (cruce.asientoB - repartidor + n) % n || n;
  return distA < distB ? cruce.A : cruce.B;
}

// ---------- MVP asturiano ----------

export const PESOS_IMPACTO = { punto: 1, ancho: 1, falta: 2, anchoPerdido: -2, leGanoAlAncho: 2 }; // por defecto

function calcularImpacto(st, PESOS = PESOS_IMPACTO) {
  for (const mano of st.manos) {
    const imp = {};
    const add = (j, v) => {
      if (!j) return;
      imp[j] = (imp[j] || 0) + v;
    };
    for (const [j, pts] of Object.entries(mano.porJugador)) add(j, pts * PESOS.punto);
    for (const m of mano.momentos) {
      if (m.tipo === 'ancho_espada') add(m.jugador, PESOS.ancho);
      if (m.tipo === 'falta') add(m.jugador, PESOS.falta);
      if (m.tipo === 'ancho_perdido') {
        add(m.jugador, PESOS.anchoPerdido);
        if (m.ganador) add(m.ganador, PESOS.leGanoAlAncho);
      }
    }
    mano.impacto = imp;
    const mejor = Object.entries(imp).sort((a, b) => b[1] - a[1])[0];
    mano.mvp = mejor && mejor[1] > 0 ? mejor[0] : null;
    if (mano.mvp && st.jugadores[mano.mvp]) st.jugadores[mano.mvp].mvpManos += 1;
  }
  for (const [j, js] of Object.entries(st.jugadores)) {
    js.impacto =
      js.puntos * PESOS.punto +
      js.anchos * PESOS.ancho +
      js.faltas * PESOS.falta +
      js.anchosPerdidos * PESOS.anchoPerdido +
      js.leGanoAlAncho * PESOS.leGanoAlAncho;
    st.jugadores[j] = js;
  }
}

export function mvpPartida(st) {
  const lista = Object.entries(st.jugadores).sort(
    (a, b) => b[1].impacto - a[1].impacto || b[1].puntos - a[1].puntos
  );
  return lista.length && lista[0][1].impacto > 0 ? lista[0][0] : null;
}

// Resumen compacto que se guarda en la partida al terminar (lo usan las tablas).
export function resumenPartida(st) {
  const duelos = [];
  st.manos
    .filter((m) => m.tipo === 'pica' && m.cerrada && m.cruces)
    .forEach((m, ronda) => {
      m.cruces.forEach((c) => duelos.push({ ronda, A: c.A, B: c.B, puntosA: c.puntos.A, puntosB: c.puntos.B }));
    });
  const jugadores = {};
  for (const [j, js] of Object.entries(st.jugadores)) {
    jugadores[j] = {
      equipo: js.equipo,
      puntos: js.puntos,
      envidos: js.envidos,
      tantos: js.tantos,
      trucos: js.trucos,
      valeCuatro: js.valeCuatro,
      faltas: js.faltas,
      faltaEnMalas: js.faltaEnMalas,
      anchos: js.anchos,
      anchosPerdidos: js.anchosPerdidos,
      leGanoAlAncho: js.leGanoAlAncho,
      impacto: js.impacto,
      mvpManos: js.mvpManos,
    };
  }
  return {
    puntos: st.puntos,
    ganador: st.ganador,
    mvp: mvpPartida(st),
    manos: st.manos.filter((m) => m.cerrada).length,
    maxDesventaja: st.maxDesventaja,
    duelos,
    jugadores,
  };
}

export function enBuenas(puntos, objetivo) {
  return tieneMalas(objetivo) && puntos >= mitad(objetivo);
}
