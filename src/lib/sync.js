// Cola de eventos para que el anotador funcione sin conexión.
// Cada toque se guarda primero en el celular y se sube cuando hay internet.

import { supabase } from './supabase.js';

const CLAVE_EVENTOS = 'truco:cola-eventos';
const CLAVE_PARTIDAS = 'truco:cola-partidas';
const oyentes = new Set();

function leer(clave) {
  try {
    return JSON.parse(localStorage.getItem(clave) || '[]');
  } catch {
    return [];
  }
}
function guardar(clave, v) {
  try {
    localStorage.setItem(clave, JSON.stringify(v));
  } catch {
    /* almacenamiento lleno o bloqueado */
  }
  oyentes.forEach((f) => f());
}

export const pendientes = () => leer(CLAVE_EVENTOS).length + leer(CLAVE_PARTIDAS).length;
export const eventosPendientesDe = (partidaId) => leer(CLAVE_EVENTOS).filter((e) => e.partida_id === partidaId);
export function alCambiarCola(f) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

export function encolarEvento(ev) {
  guardar(CLAVE_EVENTOS, [...leer(CLAVE_EVENTOS), ev]);
  sincronizar();
}

// Cambios a la fila de la partida (estado, resumen...). Se combinan por partida.
export function encolarCambioPartida(id, cambios) {
  const cola = leer(CLAVE_PARTIDAS);
  const i = cola.findIndex((c) => c.id === id);
  if (i >= 0) cola[i].cambios = { ...cola[i].cambios, ...cambios };
  else cola.push({ id, cambios });
  guardar(CLAVE_PARTIDAS, cola);
  sincronizar();
}

let corriendo = false;
export async function sincronizar() {
  if (corriendo || !supabase || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  corriendo = true;
  try {
    const evs = leer(CLAVE_EVENTOS);
    if (evs.length) {
      const { error } = await supabase.from('eventos').upsert(evs, { onConflict: 'id', ignoreDuplicates: true });
      if (!error) {
        const enviados = new Set(evs.map((e) => e.id));
        guardar(CLAVE_EVENTOS, leer(CLAVE_EVENTOS).filter((e) => !enviados.has(e.id)));
      } else {
        // Si otro tomó el anotador, la base rechaza lo que anotamos después: lo descartamos.
        const descartar = new Set();
        for (const ev of evs) {
          const r = await supabase.from('eventos').upsert([ev], { onConflict: 'id', ignoreDuplicates: true });
          if (!r.error) descartar.add(ev.id);
          else if (r.error.code === '42501' || /row-level security/i.test(r.error.message || '')) {
            console.warn('Evento rechazado (ya no sos el anotador):', ev.tipo);
            descartar.add(ev.id);
          }
        }
        if (descartar.size) guardar(CLAVE_EVENTOS, leer(CLAVE_EVENTOS).filter((e) => !descartar.has(e.id)));
      }
    }
    const ps = leer(CLAVE_PARTIDAS);
    for (const c of ps) {
      const { error } = await supabase.from('partidas').update(c.cambios).eq('id', c.id);
      if (!error) guardar(CLAVE_PARTIDAS, leer(CLAVE_PARTIDAS).filter((x) => x.id !== c.id));
      else console.warn('No se pudo actualizar la partida', error);
    }
  } finally {
    corriendo = false;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', sincronizar);
  setInterval(sincronizar, 15000);
}
