// Timba: apuestas de reputación (sin plata real).
// Estas cuentas son las mismas que hace la base de datos (supabase/migracion-v2.sql).
// Acá se usan para mostrar cuotas, saldos y para el modo demo.

import { getReglas } from './reglas.js';

export const abajo10 = (n) => Math.floor(n / 10) * 10;
export const arriba10 = (n) => Math.ceil(n / 10) * 10;

export const topeApuesta = (saldo, R = getReglas()) => Math.max(0, abajo10((saldo * R.tope_apuesta_pct) / 100));

// Bolsa por jugador ganador (en múltiplos de 10, para arriba, sin pasarse del pozo).
export function bolsaPorJugador(total, nJugadores, R = getReglas()) {
  if (!nJugadores || !total) return 0;
  let b = arriba10((total * R.bolsa_por_jugador) / 100);
  if (b * nJugadores > total) b = abajo10(total / nJugadores);
  return b;
}

// Cuánto paga cada lado si gana (multiplicador aproximado, antes de redondear).
export function cuotas(apuestas, nBolsa, R = getReglas()) {
  const total = apuestas.reduce((s, a) => s + a.monto, 0);
  const porLado = {};
  for (const a of apuestas) {
    const k = a.equipo || a.torneo_equipo_id;
    porLado[k] = (porLado[k] || 0) + a.monto;
  }
  const resto = total - bolsaPorJugador(total, nBolsa, R) * nBolsa;
  const paga = (k) => (porLado[k] ? resto / porLado[k] : null);
  return { total, porLado, paga, bolsa: bolsaPorJugador(total, nBolsa, R) };
}

/**
 * Reparte un pozo. Devuelve los pagos [{ jugador_id, tipo, monto }] (sin descontar deudas).
 * apuestas: [{ id, jugador_id, monto, created_at }]
 * ganadoras: ids de las apuestas que acertaron (vacío = nadie acertó → se devuelve)
 * bolsa: ids de los jugadores que se llevan la bolsa
 */
export function repartirPozo(apuestas, ganadoras, bolsa, R = getReglas()) {
  const total = apuestas.reduce((s, a) => s + a.monto, 0);
  if (!total) return [];
  const n = bolsa.length;
  const b = bolsaPorJugador(total, n, R);
  const resto = total - b * n;
  const devolucion = !ganadoras || ganadoras.length === 0;
  const base = apuestas.filter((a) => devolucion || ganadoras.includes(a.id));
  const baseTotal = base.reduce((s, a) => s + a.monto, 0);
  const pagos = [];
  let pagado = 0;
  for (const a of base) {
    const m = abajo10((a.monto * resto) / baseTotal);
    pagado += m;
    if (m > 0) pagos.push({ jugador_id: a.jugador_id, tipo: devolucion ? 'devolucion' : 'cobro', monto: m, cobraDeudas: !devolucion });
  }
  let sobra = resto - pagado;
  if (n === 0) {
    if (sobra > 0) {
      const mayor = [...base].sort((x, y) => y.monto - x.monto || String(x.created_at).localeCompare(String(y.created_at)))[0];
      pagos.push({ jugador_id: mayor.jugador_id, tipo: 'cobro', monto: sobra, cobraDeudas: true });
    }
    return pagos;
  }
  const extra = Array(n).fill(0);
  let i = 0;
  while (sobra >= 10) {
    extra[i] += 10;
    sobra -= 10;
    i = (i + 1) % n;
  }
  bolsa.forEach((j, k) => b + extra[k] > 0 && pagos.push({ jugador_id: j, tipo: 'bolsa', monto: b + extra[k], cobraDeudas: true }));
  return pagos;
}

// ---------- Saldos, deudas y rankings ----------

export function saldos(movimientos, jugadores, R = getReglas()) {
  const s = Object.fromEntries(jugadores.map((j) => [j.id, R.reputacion_inicial]));
  for (const m of movimientos) s[m.jugador_id] = (s[m.jugador_id] ?? R.reputacion_inicial) + m.monto;
  return s;
}

export function deudaRestante(prestamo, movimientos) {
  const pagado = movimientos.filter((m) => m.prestamo_id === prestamo.id && m.tipo === 'pago_prestamo').reduce((s, m) => s - m.monto, 0);
  return Math.max(0, prestamo.a_devolver - pagado);
}

export function prestamosActivos(prestamos, movimientos) {
  return prestamos
    .filter((p) => p.estado === 'activo')
    .map((p) => ({ ...p, falta: deudaRestante(p, movimientos) }))
    .filter((p) => p.falta > 0);
}

export const debeAArieta = (jugadorId, activos) => activos.some((p) => p.deudor_id === jugadorId && !p.prestamista_id);

// Ganancia neta apostando (lo cobrado o devuelto menos lo apostado). La bolsa y los préstamos no cuentan.
export function netoApuestas(movimientos, filtro = () => true) {
  const out = {};
  for (const m of movimientos) {
    if (!['apuesta', 'cobro', 'devolucion'].includes(m.tipo) || !filtro(m)) continue;
    out[m.jugador_id] = (out[m.jugador_id] || 0) + m.monto;
  }
  return out;
}

export function timberoYFundido(movimientos, filtro) {
  const neto = Object.entries(netoApuestas(movimientos, filtro)).map(([id, n]) => ({ id, neto: n }));
  const timbero = [...neto].filter((x) => x.neto > 0).sort((a, b) => b.neto - a.neto)[0] || null;
  const fundido = [...neto].filter((x) => x.neto < 0).sort((a, b) => a.neto - b.neto)[0] || null;
  return { timbero, fundido, neto };
}

// Cada apuesta con lo que cobró (para batacazos y el historial).
export function resultadosApuestas(apuestas, movimientos) {
  return apuestas.map((a) => {
    const clave = a.partida_id ? 'partida_id' : 'torneo_id';
    const cobro = movimientos
      .filter((m) => m[clave] === a[clave] && m.jugador_id === a.jugador_id && (m.tipo === 'cobro' || m.tipo === 'devolucion'))
      .reduce((s, m) => s + m.monto, 0);
    const liquidada = movimientos.some((m) => m[clave] === a[clave] && ['cobro', 'bolsa', 'devolucion'].includes(m.tipo));
    return { ...a, cobro, liquidada, x: a.monto ? cobro / a.monto : 0 };
  });
}

export function batacazos(apuestas, movimientos) {
  return resultadosApuestas(apuestas, movimientos)
    .filter((r) => r.liquidada && r.cobro > r.monto)
    .sort((a, b) => b.x - a.x || b.cobro - a.cobro);
}

export const fmtX = (x) => (x == null ? '—' : `x${x >= 10 ? Math.round(x) : x.toFixed(1).replace('.', ',')}`);
