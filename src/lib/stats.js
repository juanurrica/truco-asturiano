// Estadísticas, tablas, rankings y logros. Todo se calcula en el navegador a partir
// del "resumen" que cada partida guarda al terminar (somos ~40, los datos son pocos).

import { equiposDesdeAsientos } from './engine.js';

export const ELO_BASE = 1000;
const ELO_K = 32;

export const anioDe = (p) => new Date(p.finished_at || p.started_at).getFullYear();

export function terminadas(partidas, { anio = null, modalidad = null } = {}) {
  return partidas
    .filter((p) => p.estado === 'terminada' && p.resumen && p.resumen.ganador)
    .filter((p) => (anio ? anioDe(p) === Number(anio) : true))
    .filter((p) => (modalidad ? p.modalidad === modalidad : true))
    .sort((a, b) => new Date(a.finished_at || a.started_at) - new Date(b.finished_at || b.started_at));
}

export const equipos = (p) => equiposDesdeAsientos(p.asientos || []);

export function equipoDe(p, jugadorId) {
  const e = equipos(p);
  if (e.A.includes(jugadorId)) return 'A';
  if (e.B.includes(jugadorId)) return 'B';
  return null;
}

export const gano = (p, jugadorId) => p.resumen.ganador === equipoDe(p, jugadorId);

// ---------- ELO ----------

export function calcularElo(partidas) {
  const elo = {};
  const get = (id) => elo[id] ?? ELO_BASE;
  for (const p of partidas) {
    const e = equipos(p);
    if (!e.A.length || !e.B.length) continue;
    const rA = e.A.reduce((s, id) => s + get(id), 0) / e.A.length;
    const rB = e.B.reduce((s, id) => s + get(id), 0) / e.B.length;
    const espA = 1 / (1 + Math.pow(10, (rB - rA) / 400));
    const resA = p.resumen.ganador === 'A' ? 1 : 0;
    const delta = ELO_K * (resA - espA);
    e.A.forEach((id) => (elo[id] = get(id) + delta));
    e.B.forEach((id) => (elo[id] = get(id) - delta));
  }
  return elo;
}

// ---------- Tabla de posiciones ----------

export function tablaJugadores(partidas, jugadores) {
  const elo = calcularElo(partidas);
  const filas = {};
  const fila = (id) =>
    (filas[id] ||= { id, pj: 0, pg: 0, pp: 0, puntos: 0, mvps: 0, anchos: 0, faltas: 0, anchosPerdidos: 0, leGanoAlAncho: 0, impacto: 0 });
  for (const p of partidas) {
    for (const id of p.asientos || []) {
      const f = fila(id);
      f.pj += 1;
      if (gano(p, id)) f.pg += 1;
      else f.pp += 1;
      const r = p.resumen.jugadores?.[id];
      if (r) {
        f.puntos += r.puntos;
        f.anchos += r.anchos;
        f.faltas += r.faltas;
        f.anchosPerdidos += r.anchosPerdidos;
        f.leGanoAlAncho += r.leGanoAlAncho || 0;
        f.impacto += r.impacto;
      }
      if (p.resumen.mvp === id) f.mvps += 1;
    }
  }
  return Object.values(filas)
    .map((f) => ({
      ...f,
      jugador: jugadores.find((j) => j.id === f.id),
      pct: f.pj ? Math.round((f.pg / f.pj) * 100) : 0,
      elo: Math.round(elo[f.id] ?? ELO_BASE),
    }))
    .sort((a, b) => b.elo - a.elo || b.pct - a.pct);
}

// Parejas (2) o tríos (3): combinaciones que jugaron juntas.
export function tablaCombinaciones(partidas, tamano) {
  const mod = tamano === 2 ? '2v2' : '3v3';
  const combos = {};
  for (const p of partidas.filter((x) => x.modalidad === mod)) {
    const e = equipos(p);
    for (const eq of ['A', 'B']) {
      const ids = [...e[eq]].sort();
      const key = ids.join('|');
      const c = (combos[key] ||= { key, ids, pj: 0, pg: 0, pp: 0 });
      c.pj += 1;
      if (p.resumen.ganador === eq) c.pg += 1;
      else c.pp += 1;
    }
  }
  return Object.values(combos)
    .map((c) => ({ ...c, pct: Math.round((c.pg / c.pj) * 100) }))
    .sort((a, b) => b.pct - a.pct || b.pj - a.pj);
}

// ---------- Perfil: compañeros, rivales, pica-pica ----------

export function companerosYRivales(partidas, jugadorId) {
  const comp = {};
  const riv = {};
  const reg = (obj, id, p, gane) => {
    const r = (obj[id] ||= { id, pj: 0, pg: 0, pp: 0, partidas: [] });
    r.pj += 1;
    if (gane) r.pg += 1;
    else r.pp += 1;
    r.partidas.push(p.id);
  };
  for (const p of partidas) {
    const mio = equipoDe(p, jugadorId);
    if (!mio) continue;
    const e = equipos(p);
    const gane = p.resumen.ganador === mio;
    e[mio].filter((id) => id !== jugadorId).forEach((id) => reg(comp, id, p, gane));
    e[mio === 'A' ? 'B' : 'A'].forEach((id) => reg(riv, id, p, gane));
  }
  const fin = (o) => Object.values(o).map((r) => ({ ...r, pct: Math.round((r.pg / r.pj) * 100) }));
  return { companeros: fin(comp), rivales: fin(riv) };
}

export function destacados({ companeros, rivales }, minimo = 2) {
  const c = companeros.filter((x) => x.pj >= minimo);
  const r = rivales.filter((x) => x.pj >= minimo);
  const by = (arr, f) => [...arr].sort(f)[0] || null;
  return {
    mejorCompanero: by(c, (a, b) => b.pct - a.pct || b.pj - a.pj),
    peorCompanero: by(c, (a, b) => a.pct - b.pct || b.pj - a.pj),
    cliente: by(r, (a, b) => b.pg - a.pg || b.pct - a.pct),
    verdugo: by(r, (a, b) => b.pp - a.pp || a.pct - b.pct),
  };
}

// Cruces de pica-pica de un jugador.
export function cruces(partidas, jugadorId) {
  const out = {};
  for (const p of partidas) {
    for (const d of p.resumen.duelos || []) {
      let yo, otro, mis, sus;
      if (d.A === jugadorId) [yo, otro, mis, sus] = ['A', d.B, d.puntosA, d.puntosB];
      else if (d.B === jugadorId) [yo, otro, mis, sus] = ['B', d.A, d.puntosB, d.puntosA];
      else continue;
      const r = (out[otro] ||= { id: otro, jugadas: 0, ganadas: 0, perdidas: 0, puntosSacados: 0, puntosRecibidos: 0 });
      r.jugadas += 1;
      if (mis > sus) r.ganadas += 1;
      else if (sus > mis) r.perdidas += 1;
      r.puntosSacados += mis;
      r.puntosRecibidos += sus;
      void yo;
    }
  }
  const lista = Object.values(out);
  return {
    lista,
    hijo: [...lista].filter((x) => x.ganadas > 0).sort((a, b) => b.ganadas - a.ganadas || b.puntosSacados - a.puntosSacados)[0] || null,
    padre: [...lista].filter((x) => x.perdidas > 0).sort((a, b) => b.perdidas - a.perdidas || b.puntosRecibidos - a.puntosRecibidos)[0] || null,
  };
}

export function rankingPica(partidas) {
  const r = {};
  for (const p of partidas) {
    for (const d of p.resumen.duelos || []) {
      for (const [yo, otro, mis, sus] of [
        [d.A, d.B, d.puntosA, d.puntosB],
        [d.B, d.A, d.puntosB, d.puntosA],
      ]) {
        void otro;
        const x = (r[yo] ||= { id: yo, jugadas: 0, ganadas: 0, perdidas: 0, puntos: 0 });
        x.jugadas += 1;
        if (mis > sus) x.ganadas += 1;
        else if (sus > mis) x.perdidas += 1;
        x.puntos += mis;
      }
    }
  }
  return Object.values(r)
    .map((x) => ({ ...x, pct: x.jugadas ? Math.round((x.ganadas / x.jugadas) * 100) : 0 }))
    .sort((a, b) => b.ganadas - a.ganadas || b.pct - a.pct);
}

export function racha(partidas, jugadorId) {
  const mias = partidas.filter((p) => equipoDe(p, jugadorId));
  let n = 0;
  let tipo = null;
  for (let i = mias.length - 1; i >= 0; i--) {
    const g = gano(mias[i], jugadorId);
    if (tipo === null) tipo = g ? 'G' : 'P';
    if ((g && tipo === 'G') || (!g && tipo === 'P')) n += 1;
    else break;
  }
  return { tipo, n };
}

export function iconoRacha(r) {
  if (!r || r.n < 3) return '';
  return r.tipo === 'G' ? '🔥' : '💀';
}

// ---------- Jornadas: Rey Pelayo y Morcilla ----------

export function resultadosJornadas(partidas, jornadas) {
  const out = [];
  const ordenadas = [...jornadas].sort((a, b) => a.fecha.localeCompare(b.fecha));
  for (const j of ordenadas) {
    const ps = partidas.filter((p) => p.jornada_id === j.id);
    if (!ps.length) continue;
    const st = {};
    for (const p of ps) {
      for (const id of p.asientos) {
        const eq = equipoDe(p, id);
        const s = (st[id] ||= { id, pj: 0, pg: 0, pp: 0, dif: 0, momentos: 0, anchosPerdidos: 0 });
        s.pj += 1;
        if (p.resumen.ganador === eq) s.pg += 1;
        else s.pp += 1;
        const otro = eq === 'A' ? 'B' : 'A';
        s.dif += p.resumen.puntos[eq] - p.resumen.puntos[otro];
        const r = p.resumen.jugadores?.[id];
        if (r) {
          s.momentos += r.anchos + r.faltas;
          s.anchosPerdidos += r.anchosPerdidos;
        }
      }
    }
    const lista = Object.values(st).map((s) => ({ ...s, pct: s.pg / s.pj }));
    const rey = [...lista].sort((a, b) => b.pg - a.pg || b.pct - a.pct || b.dif - a.dif || b.momentos - a.momentos)[0];
    const morcilla = [...lista].sort((a, b) => b.pp - a.pp || a.pct - b.pct || a.dif - b.dif || b.anchosPerdidos - a.anchosPerdidos)[0];
    out.push({ jornada: j, partidas: ps.length, rey: rey?.pg > 0 ? rey.id : null, morcilla: morcilla?.pp > 0 ? morcilla.id : null, stats: lista });
  }
  return out;
}

// Una jornada cuenta como cerrada si un admin la cerró o si ya hay una jornada posterior.
export function jornadasCerradas(resultados) {
  return resultados.filter((r, i) => r.jornada.cerrada || i < resultados.length - 1);
}

export function contarTitulosJornada(cerradas, anio = null) {
  const reyes = {};
  const morcillas = {};
  for (const r of cerradas) {
    if (anio && new Date(r.jornada.fecha).getFullYear() !== Number(anio)) continue;
    if (r.rey) reyes[r.rey] = (reyes[r.rey] || 0) + 1;
    if (r.morcilla) morcillas[r.morcilla] = (morcillas[r.morcilla] || 0) + 1;
  }
  return { reyes, morcillas };
}

function maxConsecutivos(cerradas, campo, id) {
  let max = 0;
  let cur = 0;
  for (const r of cerradas) {
    if (r[campo] === id) {
      cur += 1;
      max = Math.max(max, cur);
    } else cur = 0;
  }
  return max;
}

// ---------- Títulos automáticos ----------

export function titulos(partidas, ahora = new Date()) {
  const delMes = partidas.filter((p) => {
    const d = new Date(p.finished_at || p.started_at);
    return d.getMonth() === ahora.getMonth() && d.getFullYear() === ahora.getFullYear();
  });
  const delAnio = partidas.filter((p) => anioDe(p) === ahora.getFullYear());
  const tMes = tablaJugadores(delMes, []);
  const tAnio = tablaJugadores(delAnio, []);
  const top = (arr, f, min = 1) => [...arr].filter((x) => f(x) >= min).sort((a, b) => f(b) - f(a))[0] || null;
  const parejas = tablaCombinaciones(delAnio, 2).filter((c) => c.pj >= 3);
  const maldita = [...parejas].sort((a, b) => b.pp - a.pp || a.pct - b.pct)[0] || null;
  return {
    jugadorDelMes: top(tMes, (x) => x.pg),
    parejaMaldita: maldita && maldita.pp > 0 ? maldita : null,
    bendecido: top(tAnio, (x) => x.anchos),
    asesinoFalta: top(tAnio, (x) => x.faltas),
    tiraAncho: top(tAnio, (x) => x.anchosPerdidos),
    matadorAnchos: top(tAnio, (x) => x.leGanoAlAncho),
    maquinaMvp: top(tAnio, (x) => x.mvps),
  };
}

// ---------- Logros ----------

export const LOGROS = [
  { id: 'primera_victoria', icono: '🥇', nombre: 'Primera victoria', desc: 'Ganó su primera partida.' },
  { id: 'remontada', icono: '🧗', nombre: 'Remontada épica', desc: 'Ganó estando 10 o más puntos abajo.' },
  { id: 'en_malas', icono: '🧊', nombre: 'Los dejó en malas', desc: 'Ganó a 30 sin que el rival pasara a buenas.' },
  { id: 'vale_cuatro', icono: '4️⃣', nombre: 'Vale Cuatro', desc: 'Ganó un Vale Cuatro querido.' },
  { id: 'racha_10', icono: '🔥', nombre: '10 seguidas', desc: 'Ganó 10 partidas seguidas.' },
  { id: 'campeon', icono: '🏆', nombre: 'Campeón de torneo', desc: 'Ganó un torneo.' },
  { id: 'primer_ancho', icono: '⚔️', nombre: 'Primer ancho de espada', desc: 'Le salió el ancho de espada.' },
  { id: 'diez_anchos', icono: '🗡️', nombre: '10 anchos de espada', desc: 'Le salió el ancho de espada 10 veces.' },
  { id: 'desperdicio', icono: '🗑️', nombre: 'Desperdició el ancho', desc: 'Tenía el ancho de espada y perdió la mano.' },
  { id: 'le_gano_al_ancho', icono: '🛡️', nombre: 'Le ganó al ancho', desc: 'Ganó la mano aunque el rival tenía el ancho de espada.' },
  { id: 'domador', icono: '🐉', nombre: 'Domador de anchos', desc: 'Le ganó 5 veces a un rival que tenía el ancho de espada.' },
  { id: 'falta_malas', icono: '💥', nombre: 'Falta en malas', desc: 'Ganó una Falta Envido estando en malas.' },
  { id: 'treinta_y_tres', icono: '🎯', nombre: 'El 33', desc: 'Ganó un envido con 33.' },
  { id: 'primer_mvp', icono: '🏅', nombre: 'Primer MVP', desc: 'Fue MVP asturiano de una partida.' },
  { id: 'mvp_perdiendo', icono: '🫡', nombre: 'MVP perdiendo', desc: 'Fue el mejor de un equipo que perdió.' },
  { id: 'barrio_pica', icono: '🧹', nombre: 'Barrió el pica-pica', desc: 'Ganó todos sus cruces de pica-pica en una partida (mínimo 2).' },
  { id: 'paternidad', icono: '👨‍👦', nombre: 'Paternidad confirmada', desc: 'Le ganó 10 cruces de pica-pica al mismo rival.' },
  { id: 'primera_corona', icono: '👑', nombre: 'Primera corona', desc: 'Fue Rey Pelayo de una jornada.' },
  { id: 'bicampeon', icono: '👑👑', nombre: 'Bicampeón', desc: 'Rey Pelayo dos jornadas seguidas.' },
  { id: 'covadonga', icono: '⛰️', nombre: 'Leyenda de Covadonga', desc: '10 coronas de Rey Pelayo.' },
  { id: 'primera_morcilla', icono: '🌭', nombre: 'Primera morcilla', desc: 'Se comió toda la morcilla asturiana.' },
  { id: 'doble_porcion', icono: '🌭🌭', nombre: 'Doble porción', desc: 'Morcilla dos jornadas seguidas.' },
  { id: 'fabada', icono: '🍲', nombre: 'Fabada completa', desc: '10 morcillas.' },
];

export function logrosDe(jugadorId, { partidas, cerradas = [], torneos = [] }) {
  const mias = partidas.filter((p) => equipoDe(p, jugadorId));
  const ganadas = mias.filter((p) => gano(p, jugadorId));
  const r = (p) => p.resumen.jugadores?.[jugadorId] || {};
  const suma = (f) => mias.reduce((s, p) => s + (r(p)[f] || 0), 0);
  const ok = new Set();

  if (ganadas.length) ok.add('primera_victoria');
  if (ganadas.some((p) => (p.resumen.maxDesventaja?.[equipoDe(p, jugadorId)] || 0) >= 10)) ok.add('remontada');
  if (
    ganadas.some((p) => {
      const eq = equipoDe(p, jugadorId);
      return p.puntos_objetivo === 30 && p.resumen.puntos[eq === 'A' ? 'B' : 'A'] < 15;
    })
  )
    ok.add('en_malas');
  if (suma('valeCuatro') > 0) ok.add('vale_cuatro');
  let run = 0;
  let maxRun = 0;
  for (const p of mias) {
    run = gano(p, jugadorId) ? run + 1 : 0;
    maxRun = Math.max(maxRun, run);
  }
  if (maxRun >= 10) ok.add('racha_10');
  if (torneos.some((t) => (t.campeon_jugadores || []).includes(jugadorId))) ok.add('campeon');
  const anchos = suma('anchos');
  if (anchos >= 1) ok.add('primer_ancho');
  if (anchos >= 10) ok.add('diez_anchos');
  if (suma('anchosPerdidos') > 0) ok.add('desperdicio');
  if (suma('leGanoAlAncho') >= 1) ok.add('le_gano_al_ancho');
  if (suma('leGanoAlAncho') >= 5) ok.add('domador');
  if (suma('faltaEnMalas') > 0) ok.add('falta_malas');
  if (mias.some((p) => (r(p).tantos || []).includes(33))) ok.add('treinta_y_tres');
  const mvps = mias.filter((p) => p.resumen.mvp === jugadorId);
  if (mvps.length) ok.add('primer_mvp');
  if (mvps.some((p) => !gano(p, jugadorId))) ok.add('mvp_perdiendo');
  if (
    mias.some((p) => {
      const ds = (p.resumen.duelos || []).filter((d) => d.A === jugadorId || d.B === jugadorId);
      return ds.length >= 2 && ds.every((d) => (d.A === jugadorId ? d.puntosA > d.puntosB : d.puntosB > d.puntosA));
    })
  )
    ok.add('barrio_pica');
  if (cruces(partidas, jugadorId).lista.some((c) => c.ganadas >= 10)) ok.add('paternidad');

  const coronas = cerradas.filter((x) => x.rey === jugadorId).length;
  const morcillas = cerradas.filter((x) => x.morcilla === jugadorId).length;
  if (coronas >= 1) ok.add('primera_corona');
  if (maxConsecutivos(cerradas, 'rey', jugadorId) >= 2) ok.add('bicampeon');
  if (coronas >= 10) ok.add('covadonga');
  if (morcillas >= 1) ok.add('primera_morcilla');
  if (maxConsecutivos(cerradas, 'morcilla', jugadorId) >= 2) ok.add('doble_porcion');
  if (morcillas >= 10) ok.add('fabada');

  return LOGROS.map((l) => ({ ...l, obtenido: ok.has(l.id) }));
}

// ---------- Wrapped de fin de año ----------

export function wrapped(partidas, jugadores, anio, cerradas = []) {
  const ps = terminadas(partidas, { anio });
  const tabla = tablaJugadores(ps, jugadores);
  const { reyes, morcillas } = contarTitulosJornada(cerradas, anio);
  const tantos = ps.flatMap((p) => Object.entries(p.resumen.jugadores || {}).flatMap(([id, r]) => (r.tantos || []).map((t) => ({ id, t }))));
  const maxTantos = tantos.sort((a, b) => b.t - a.t)[0] || null;
  const topBy = (f) => [...tabla].sort((a, b) => f(b) - f(a))[0] || null;
  return {
    anio,
    partidas: ps.length,
    jugadoresActivos: tabla.length,
    puntosTotales: ps.reduce((s, p) => s + p.resumen.puntos.A + p.resumen.puntos.B, 0),
    campeonAnual: tabla[0] || null,
    masGanadas: topBy((x) => x.pg),
    masJugadas: topBy((x) => x.pj),
    masAnchos: topBy((x) => x.anchos),
    masMvps: topBy((x) => x.mvps),
    maxTantos,
    masCoronas: Object.entries(reyes).sort((a, b) => b[1] - a[1])[0] || null,
    masMorcillas: Object.entries(morcillas).sort((a, b) => b[1] - a[1])[0] || null,
    parejaDelAnio: tablaCombinaciones(ps, 2).filter((c) => c.pj >= 3)[0] || null,
    tabla,
  };
}

export function wrappedJugador(partidas, jugadorId, anio, cerradas = []) {
  const ps = terminadas(partidas, { anio }).filter((p) => equipoDe(p, jugadorId));
  const pg = ps.filter((p) => gano(p, jugadorId)).length;
  const cr = companerosYRivales(ps, jugadorId);
  const d = destacados(cr, 1);
  const pica = cruces(ps, jugadorId);
  const r = (f) => ps.reduce((s, p) => s + (p.resumen.jugadores?.[jugadorId]?.[f] || 0), 0);
  const { reyes, morcillas } = contarTitulosJornada(cerradas, anio);
  return {
    pj: ps.length,
    pg,
    pct: ps.length ? Math.round((pg / ps.length) * 100) : 0,
    puntos: r('puntos'),
    anchos: r('anchos'),
    faltas: r('faltas'),
    mvps: ps.filter((p) => p.resumen.mvp === jugadorId).length,
    coronas: reyes[jugadorId] || 0,
    morcillas: morcillas[jugadorId] || 0,
    ...d,
    hijo: pica.hijo,
    padre: pica.padre,
  };
}
