import assert from 'node:assert/strict';
import { calcularEstado, crucesPica, puntosEnvido, puntosFalta, resumenPartida, manoDelCruce } from '../src/lib/engine.js';
import { generarEliminacion, avanzarEnLista, generarLiga, campeonEliminacion } from '../src/lib/torneos.js';
import { tablaJugadores, companerosYRivales, cruces, resultadosJornadas, logrosDe } from '../src/lib/stats.js';

let seq = 0;
const ev = (tipo, payload) => ({ id: 'e' + (++seq), seq, tipo, payload });

// Envido
const p0 = { A: 0, B: 0 };
assert.equal(puntosEnvido(['E'], false, p0, 30, 'A'), 1);
assert.equal(puntosEnvido(['E', 'E'], false, p0, 30, 'A'), 2);
assert.equal(puntosEnvido(['E', 'E', 'R'], false, p0, 30, 'A'), 4);
assert.equal(puntosEnvido(['E', 'R'], true, p0, 30, 'A'), 5);
assert.equal(puntosFalta({ A: 10, B: 4 }, 30), 15); // en malas vale 15
assert.equal(puntosFalta({ A: 20, B: 4 }, 30), 10); // en buenas, lo que le falta al que va ganando
assert.equal(puntosFalta({ A: 20, B: 4 }, 30, true), 6); // en pica-pica vale 6
assert.equal(puntosEnvido(['E', 'F'], true, { A: 3, B: 0 }, 30), 15);
assert.equal(puntosEnvido(['E', 'F'], true, { A: 20, B: 0 }, 30, true), 6);

// Cruces: 1-4, 2-5, 3-6
const as = ['a1', 'b1', 'a2', 'b2', 'a3', 'b3'];
const c = crucesPica(as);
assert.deepEqual(c.map((x) => [x.A, x.B]), [['a1', 'b2'], ['a3', 'b1'], ['a2', 'b3']]);

// Partida 3v3 con pica-pica
const match = { modalidad: '3v3', puntos_objetivo: 30, asientos: as, repartidor_inicial: 0 };
const evs = [
  ev('envido', { cadena: ['E'], querido: true, equipo: 'A', jugador: 'a1', tantos: 33 }),
  ev('truco', { nivel: 1, querido: true, equipo: 'A', jugador: 'a2' }),
  ev('momento', { tipo: 'ancho_espada', jugador: 'a2' }),
  ev('fin_mano', {}),
];
let st = calcularEstado(match, evs);
assert.deepEqual(st.puntos, { A: 4, B: 0 });
assert.equal(st.manos.at(-1).tipo, 'redonda'); // aún no llegó a 5
assert.equal(st.repartidor, 1);
evs.push(ev('mano_simple', { equipo: 'A' }), ev('fin_mano', {}));
st = calcularEstado(match, evs);
assert.equal(st.manos.at(-1).tipo, 'pica');
// pica: cruce 1 gana B con truco -> se atribuye a b1
evs.push(ev('truco', { nivel: 1, querido: true, equipo: 'B', cruce: 1 }), ev('fin_mano', {}));
st = calcularEstado(match, evs);
assert.equal(st.jugadores.b1.puntos, 2);
// Falta Envido en un cruce de pica-pica: 6
{
  const st2 = calcularEstado(match, [...evs.slice(0, -2), ev('envido', { cadena: ['F'], querido: true, equipo: 'B', cruce: 0, tantos: 30 })]);
  assert.equal(st2.jugadores.b2.puntos, 6);
}
assert.equal(st.manos.at(-1).tipo, 'redonda');
// Undo
const undo = ev('deshacer', { target: evs.at(-1).id });
st = calcularEstado(match, [...evs, undo]);
assert.equal(st.manos.at(-1).tipo, 'pica');
// Ajuste
st = calcularEstado(match, [...evs, ev('ajuste', { equipo: 'A', delta: -1 })]);
assert.equal(st.puntos.A, 4);
// Ganar y terminar pica en 25
const evs2 = [ev('ajuste', { equipo: 'A', delta: 5 }), ev('fin_mano', {}), ev('ajuste', { equipo: 'A', delta: 20 }), ev('fin_mano', {})];
st = calcularEstado(match, evs2);
assert.equal(st.picaTerminado, true);
assert.equal(st.manos.at(-1).tipo, 'redonda');
evs2.push(ev('fin_mano', {}));
st = calcularEstado(match, evs2);
assert.equal(st.manos.at(-1).tipo, 'redonda');

// Tenía el ancho y perdió: se le suma al que le ganó
const m11 = { modalidad: '1v1', puntos_objetivo: 15, asientos: ['x', 'y'], repartidor_inicial: 0 };
st = calcularEstado(m11, [
  ev('truco', { nivel: 1, querido: true, equipo: 'A', jugador: 'x' }),
  ev('momento', { tipo: 'ancho_perdido', jugador: 'y', ganador: 'x' }),
  ev('fin_mano', {}),
]);
assert.equal(st.jugadores.x.leGanoAlAncho, 1);
assert.equal(st.jugadores.y.anchosPerdidos, 1);
assert.equal(st.jugadores.x.impacto, 4); // 2 puntos + 2 por ganarle al ancho
assert.equal(st.manos[0].mvp, 'x');
const res = resumenPartida(st);
assert.equal(res.mvp, 'x');
assert.equal(res.jugadores.x.leGanoAlAncho, 1);

// Ganador a 15
st = calcularEstado(m11, [ev('ajuste', { equipo: 'B', delta: 14 }), ev('truco', { nivel: 2, querido: true, equipo: 'B', jugador: 'y' })]);
assert.equal(st.ganador, 'B');
assert.equal(st.puntos.B, 15);
st = calcularEstado(m11, [ev('ajuste', { equipo: 'B', delta: 15 }), ev('ajuste', { equipo: 'B', delta: -1 })]);
assert.equal(st.ganador, null);

// Torneos
const pe = generarEliminacion('t', ['e1', 'e2', 'e3', 'e4', 'e5']);
const r0 = pe.filter((p) => p.ronda === 0);
assert.equal(r0.length, 4);
const jugables = r0.filter((p) => p.equipo_a && p.equipo_b);
assert.equal(jugables.length, 1);
avanzarEnLista(pe, jugables[0].id, jugables[0].equipo_a);
for (const r of [1, 2]) for (const p of pe.filter((x) => x.ronda === r)) if (p.equipo_a && p.equipo_b) avanzarEnLista(pe, p.id, p.equipo_a);
assert.ok(campeonEliminacion(pe));
assert.equal(generarLiga('t', ['a', 'b', 'c', 'd']).length, 6);
assert.equal(generarLiga('t', ['a', 'b', 'c']).length, 3);

// Stats
const partidas = [
  { id: 'p1', estado: 'terminada', modalidad: '2v2', puntos_objetivo: 30, asientos: ['a', 'b', 'c', 'd'], finished_at: '2026-01-01', jornada_id: 'j1', resumen: { ganador: 'A', puntos: { A: 30, B: 10 }, mvp: 'a', jugadores: { a: { puntos: 10, anchos: 1, faltas: 0, anchosPerdidos: 0, impacto: 11 } }, duelos: [] } },
  { id: 'p2', estado: 'terminada', modalidad: '3v3', puntos_objetivo: 30, asientos: as, finished_at: '2026-01-02', jornada_id: 'j1', resumen: { ganador: 'B', puntos: { A: 20, B: 30 }, mvp: 'b1', jugadores: {}, duelos: [{ ronda: 0, A: 'a1', B: 'b2', puntosA: 0, puntosB: 3 }] } },
];
const t = tablaJugadores(partidas, []);
assert.equal(t.find((x) => x.id === 'a').pg, 1);
assert.equal(companerosYRivales(partidas, 'a').companeros[0].id, 'c');
assert.equal(cruces(partidas, 'b2').papaDe.length, 0); // 1 cruce ganado no alcanza (mínimo 3)
{
  // Papá de muchos a la vez: b2 le gana 3 cruces a a1 y 3 a a3
  const duelos = [];
  for (let r = 0; r < 3; r++) duelos.push({ ronda: r, A: 'a1', B: 'b2', puntosA: 0, puntosB: 2 }, { ronda: r, A: 'a3', B: 'b2', puntosA: 1, puntosB: 3 });
  const pp = [{ ...partidas[1], id: 'p3', resumen: { ...partidas[1].resumen, duelos } }];
  const c = cruces(pp, 'b2');
  assert.deepEqual(c.papaDe.map((x) => x.id).sort(), ['a1', 'a3']);
  assert.deepEqual(cruces(pp, 'a1').hijoDe.map((x) => x.id), ['b2']);
}
const rj = resultadosJornadas(partidas, [{ id: 'j1', fecha: '2026-01-01', cerrada: true }]);
assert.ok(rj[0].rey);
const lg = logrosDe('a', { partidas, cerradas: rj });
assert.ok(lg.find((l) => l.id === 'primera_victoria').obtenido);
console.log('OK: todos los tests pasan');

// ---------- Reglas configurables ----------
import { setReglas, getReglas, REGLAS_DEFECTO } from '../src/lib/reglas.js';
import { repartirPozo, topeApuesta, cuotas, saldos, timberoYFundido } from '../src/lib/timba.js';
import { records, recordsBatidos } from '../src/lib/stats.js';
{
  setReglas({ falta_malas: 12 });
  assert.equal(puntosFalta({ A: 3, B: 0 }, 30), 12);
  assert.equal(getReglas().falta_pica, 6);
  // La partida guarda sus reglas: manda la de la partida
  const m = { modalidad: '1v1', puntos_objetivo: 30, asientos: ['x', 'y'], repartidor_inicial: 0, reglas: { falta_malas: 15 } };
  const st = calcularEstado(m, [ev('envido', { cadena: ['F'], querido: true, equipo: 'A', jugador: 'x' })]);
  assert.equal(st.puntos.A, 15);
  setReglas({});
  // Tríos sin pica-pica
  const sinPica = { modalidad: '3v3', puntos_objetivo: 30, asientos: as, repartidor_inicial: 0, pica: false };
  const st2 = calcularEstado(sinPica, [ev('ajuste', { equipo: 'A', delta: 6 }), ev('fin_mano', {})]);
  assert.equal(st2.manos.at(-1).tipo, 'redonda');
  // A 24: malas hasta 12
  assert.equal(puntosFalta({ A: 11, B: 0 }, 24), REGLAS_DEFECTO.falta_malas);
  assert.equal(puntosFalta({ A: 14, B: 0 }, 24), 10);
}

// ---------- Timba (mismas cuentas que la base) ----------
{
  const ap = (id, j, monto, eq) => ({ id, jugador_id: j, monto, equipo: eq, created_at: id });
  // Batacazo: 100 a A, 600 a B, gana A
  const apuestas = [ap('1', 'fede', 100, 'A'), ap('2', 'tomi', 200, 'B'), ap('3', 'santi', 200, 'B'), ap('4', 'facu', 200, 'B')];
  const pagos = repartirPozo(apuestas, ['1'], ['jche', 'pepe']);
  const de = (j, t) => pagos.filter((p) => p.jugador_id === j && (!t || p.tipo === t)).reduce((s, p) => s + p.monto, 0);
  assert.equal(de('fede'), 620);
  assert.equal(de('jche', 'bolsa'), 40);
  assert.equal(pagos.reduce((s, p) => s + p.monto, 0), 700);
  // Nadie acertó: se devuelve lo que queda después de la bolsa
  const dev = repartirPozo([ap('1', 'fede', 100, 'A')], [], ['lucas', 'nacho']);
  assert.equal(dev.reduce((s, p) => s + p.monto, 0), 100);
  assert.ok(dev.every((p) => p.monto % 10 === 0));
  // Siempre múltiplos de 10 y no se pierde ni se crea reputación
  const raros = [ap('a', 'u1', 30, 'A'), ap('b', 'u2', 70, 'A'), ap('c', 'u3', 10, 'B')];
  const r = repartirPozo(raros, ['a', 'b'], ['p1', 'p2', 'p3']);
  assert.ok(r.every((p) => p.monto % 10 === 0));
  assert.equal(r.reduce((s, p) => s + p.monto, 0), 110);
  assert.equal(topeApuesta(1000), 250);
  assert.equal(topeApuesta(35), 0);
  const c = cuotas(apuestas, 2);
  assert.equal(Math.round(c.paga('A') * 10) / 10, 6.2);
  const s = saldos([{ jugador_id: 'fede', monto: -100 }, { jugador_id: 'fede', monto: 620 }], [{ id: 'fede' }, { id: 'tomi' }]);
  assert.equal(s.fede, 1520);
  assert.equal(s.tomi, 1000);
  const tf = timberoYFundido([
    { jugador_id: 'fede', tipo: 'apuesta', monto: -100 }, { jugador_id: 'fede', tipo: 'cobro', monto: 620 },
    { jugador_id: 'tomi', tipo: 'apuesta', monto: -200 }, { jugador_id: 'jche', tipo: 'bolsa', monto: 40 },
  ]);
  assert.equal(tf.timbero.id, 'fede');
  assert.equal(tf.fundido.id, 'tomi');
}

// ---------- Récords ----------
{
  const mk = (id, fecha, pA, pB, extra = {}) => ({
    id, estado: 'terminada', modalidad: '1v1', puntos_objetivo: 30, asientos: ['a', 'b'], finished_at: fecha,
    resumen: { ganador: pA > pB ? 'A' : 'B', puntos: { A: pA, B: pB }, manos: 10, maxDesventaja: { A: 0, B: 0 }, jugadores: {}, ...extra },
  });
  const ps = [mk('1', '2026-01-01', 30, 20), mk('2', '2026-01-02', 30, 0, { maxDesventaja: { A: 0, B: 0 } }), mk('3', '2026-01-03', 12, 30, { maxDesventaja: { A: 0, B: 18 } })];
  const rs = records(ps);
  assert.equal(rs.find((r) => r.id === 'paliza').valor, 30);
  assert.equal(rs.find((r) => r.id === 'remontada').valor, 18);
  assert.equal(rs.find((r) => r.id === 'racha_g').valor, 2);
  assert.deepEqual(Object.keys(recordsBatidos(ps, 1)), ['2']); // la paliza 30-0 bate a la de 30-20
}
console.log('OK: reglas, timba y récords');
