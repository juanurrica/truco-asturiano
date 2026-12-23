// 🥚 Shhh. Acá no hay nada para ver.
// (Los textos están codificados para no arruinarle la sorpresa a nadie.)

import { equipoDe, gano } from './stats.js';
import { deudaRestante } from './timba.js';

const D =
  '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';

let cache = null;
function datos() {
  if (cache) return cache;
  try {
    const b = atob(D.split('').reverse().join(''));
    const bytes = Uint8Array.from(b, (c) => c.charCodeAt(0));
    cache = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    cache = [];
  }
  return cache;
}

export const TOTAL_HUEVOS = 15;
export const huevo = (n) => datos().find((h) => h.n === n);
export const huevos = () => datos();

// Descubrir un huevo desbloquea la segunda pista de otro.
const CADENA = { 1: 6, 2: 9, 3: 12, 4: 15, 5: 3, 6: 10, 7: 13, 8: 1, 9: 4, 10: 7, 11: 14, 12: 2, 13: 5, 14: 8, 15: 11 };
export const desbloquea = (n) => CADENA[n];
export const desbloqueadoPor = (n) => Number(Object.keys(CADENA).find((k) => CADENA[k] === n));

// ---------- Los que salen jugando ----------
const local = (iso) => new Date(iso);

function cumple(c, x) {
  const mias = x.mias;
  switch (c.t) {
    case 'fecha':
      return mias.some((p) => {
        const d = local(p.finished_at || p.started_at);
        return d.getMonth() + 1 === c.m && c.d.includes(d.getDate());
      });
    case 'hora':
      return mias.some((p) => {
        const h = local(p.finished_at || p.started_at).getHours();
        return h >= c.a && h <= c.b;
      });
    case 'zapatero':
      return mias.some((p) => {
        const eq = equipoDe(p, x.yo);
        return gano(p, x.yo) && p.resumen.puntos[eq === 'A' ? 'B' : 'A'] === 0;
      });
    case 'anchosNoche': {
      const por = {};
      for (const p of mias) if (p.jornada_id) por[p.jornada_id] = (por[p.jornada_id] || 0) + (p.resumen.jugadores?.[x.yo]?.anchos || 0);
      return Object.values(por).some((v) => v >= c.v);
    }
    case 'remontada':
      return mias.some((p) => gano(p, x.yo) && (p.resumen.maxDesventaja?.[equipoDe(p, x.yo)] || 0) >= c.v);
    case 'partidaN': {
      const p = x.todas[c.v - 1];
      return Boolean(p && p.asientos.includes(x.yo));
    }
    case 'batacazo':
      return x.misApuestas.some((a) => a.liquidada && a.x >= c.v);
    case 'arieta':
      return x.prestamos.some((p) => p.deudor_id === x.yo && !p.prestamista_id && p.estado === 'activo' && p.a_devolver > 0 && deudaRestante(p, x.movimientos) === 0);
    case 'mvpSeguidos': {
      let n = 0;
      for (const p of mias) {
        n = p.resumen.mvp === x.yo ? n + 1 : 0;
        if (n >= c.v) return true;
      }
      return false;
    }
    default:
      return false;
  }
}

// Devuelve los números de huevos que el jugador ya cumplió (y todavía no tiene).
export function revisarLogros(x, yaTiene) {
  return datos()
    .filter((h) => !['codigo', 'secuencia'].includes(h.c.t) && !yaTiene.has(h.n))
    .filter((h) => {
      try {
        return cumple(h.c, x);
      } catch {
        return false;
      }
    })
    .map((h) => h.n);
}

// ---------- Los que salen tocando cosas ----------
const oyentes = new Set();
export function alDescubrir(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}
const avisar = (n) => oyentes.forEach((f) => f(n));

const toques = {};
export function toque(clave) {
  const ahora = Date.now();
  const t = (toques[clave] ||= { n: 0, ultimo: 0 });
  t.n = ahora - t.ultimo > 1500 ? 1 : t.n + 1;
  t.ultimo = ahora;
  for (const h of datos()) {
    if (h.c.t === 'codigo' && h.c.k === clave && t.n === h.c.v) {
      t.n = 0;
      avisar(h.n);
    }
  }
}

let recorrido = [];
export function navegacion(destino) {
  const ahora = Date.now();
  recorrido = [...recorrido.filter((r) => ahora - r.t < 8000), { d: destino, t: ahora }].slice(-8);
  const camino = recorrido.map((r) => r.d);
  for (const h of datos()) {
    if (h.c.t !== 'secuencia') continue;
    const s = h.c.s;
    if (camino.length >= s.length && s.every((v, i) => camino[camino.length - s.length + i] === v)) {
      recorrido = [];
      avisar(h.n);
    }
  }
}
