// Lógica de torneos: sorteo de equipos, fixture de liga, cuadro de eliminación y grupos.

export const uid = () =>
  (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now());

export function mezclar(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const tamanoEquipo = (modalidad) => (modalidad === '1v1' ? 1 : modalidad === '2v2' ? 2 : 3);

export function sortearEquipos(jugadorIds, tamano) {
  const m = mezclar(jugadorIds);
  const out = [];
  for (let i = 0; i + tamano <= m.length; i += tamano) out.push(m.slice(i, i + tamano));
  return { equipos: out, sobrantes: m.slice(out.length * tamano) };
}

// Todos contra todos (método del círculo).
export function generarLiga(torneoId, equipoIds, { fase = 'liga', grupo = null } = {}) {
  const ids = [...equipoIds];
  if (ids.length % 2 === 1) ids.push(null);
  const n = ids.length;
  const partidos = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = ids[i];
      const b = ids[n - 1 - i];
      if (a && b) partidos.push({ id: uid(), torneo_id: torneoId, fase, grupo, ronda: r, orden: i, equipo_a: a, equipo_b: b, match_id: null, ganador_equipo: null });
    }
    ids.splice(1, 0, ids.pop());
  }
  return partidos;
}

export function nombreRonda(ronda, totalRondas) {
  const desdeFinal = totalRondas - 1 - ronda;
  return ['Final', 'Semifinal', 'Cuartos de final', 'Octavos de final', '16avos de final'][desdeFinal] || `Ronda ${ronda + 1}`;
}

// Cuadro de eliminación directa. Los primeros sembrados pasan libres si no son potencia de 2.
export function generarEliminacion(torneoId, equipoIds) {
  const n = equipoIds.length;
  let size = 1;
  while (size < n) size *= 2;
  const lista = [...equipoIds, ...Array(size - n).fill(null)];
  const rondas = Math.log2(size);
  const partidos = [];
  for (let r = 0; r < rondas; r++) {
    const cant = size / Math.pow(2, r + 1);
    for (let i = 0; i < cant; i++) {
      partidos.push({ id: uid(), torneo_id: torneoId, fase: 'eliminatoria', grupo: null, ronda: r, orden: i, equipo_a: null, equipo_b: null, match_id: null, ganador_equipo: null });
    }
  }
  const p0 = partidos.filter((p) => p.ronda === 0);
  for (let i = 0; i < size / 2; i++) {
    p0[i].equipo_a = lista[i];
    p0[i].equipo_b = lista[size - 1 - i];
  }
  // Pases libres
  for (const p of p0) {
    if (p.equipo_a && !p.equipo_b) avanzarEnLista(partidos, p.id, p.equipo_a);
    else if (!p.equipo_a && p.equipo_b) avanzarEnLista(partidos, p.id, p.equipo_b);
  }
  return partidos;
}

// Marca el ganador y lo pasa al siguiente cruce. Devuelve los partidos modificados.
export function avanzarEnLista(partidos, partidoId, ganador) {
  const cambiados = [];
  const p = partidos.find((x) => x.id === partidoId);
  if (!p) return cambiados;
  p.ganador_equipo = ganador;
  cambiados.push(p);
  if (p.fase !== 'eliminatoria') return cambiados;
  const sig = partidos.find((x) => x.fase === 'eliminatoria' && x.ronda === p.ronda + 1 && x.orden === Math.floor(p.orden / 2));
  if (sig) {
    if (p.orden % 2 === 0) sig.equipo_a = ganador;
    else sig.equipo_b = ganador;
    cambiados.push(sig);
  }
  return cambiados;
}

export function repartirGrupos(equipoIds, porGrupo = 4) {
  const cant = Math.max(1, Math.ceil(equipoIds.length / porGrupo));
  const letras = 'ABCDEFGH';
  const m = mezclar(equipoIds);
  const grupos = {};
  m.forEach((id, i) => {
    const g = letras[i % cant];
    (grupos[g] ||= []).push(id);
  });
  return grupos;
}

// Tabla de un grupo o liga: 1 punto por partido ganado.
export function tablaGrupo(partidos, equipoIds, matches = {}) {
  const t = Object.fromEntries(equipoIds.map((id) => [id, { id, pj: 0, pg: 0, pp: 0, dif: 0 }]));
  for (const p of partidos) {
    if (!p.ganador_equipo) continue;
    const perdedor = p.ganador_equipo === p.equipo_a ? p.equipo_b : p.equipo_a;
    if (t[p.ganador_equipo]) {
      t[p.ganador_equipo].pj += 1;
      t[p.ganador_equipo].pg += 1;
    }
    if (t[perdedor]) {
      t[perdedor].pj += 1;
      t[perdedor].pp += 1;
    }
    const m = matches[p.match_id];
    if (m?.resumen) {
      const d = Math.abs(m.resumen.puntos.A - m.resumen.puntos.B);
      if (t[p.ganador_equipo]) t[p.ganador_equipo].dif += d;
      if (t[perdedor]) t[perdedor].dif -= d;
    }
  }
  return Object.values(t).sort((a, b) => b.pg - a.pg || b.dif - a.dif);
}

// Cruza 1º de un grupo contra 2º del otro.
export function clasificadosAEliminatoria(tablasPorGrupo) {
  const letras = Object.keys(tablasPorGrupo).sort();
  const primeros = letras.map((g) => tablasPorGrupo[g][0]?.id).filter(Boolean);
  const segundos = letras.map((g) => tablasPorGrupo[g][1]?.id).filter(Boolean);
  const orden = [];
  primeros.forEach((p, i) => {
    orden.push(p);
    const s = segundos[(i + 1) % segundos.length];
    if (s && !orden.includes(s)) orden.push(s);
  });
  segundos.forEach((s) => !orden.includes(s) && orden.push(s));
  // Reordenar para que generarEliminacion (1 vs último) cruce 1º vs 2º de otro grupo.
  const mitad = Math.ceil(orden.length / 2);
  const a = orden.filter((_, i) => i % 2 === 0);
  const b = orden.filter((_, i) => i % 2 === 1).reverse();
  return [...a, ...b].slice(0, Math.max(mitad * 2, orden.length));
}

export function campeonEliminacion(partidos) {
  const elim = partidos.filter((p) => p.fase === 'eliminatoria');
  if (!elim.length) return null;
  const ultima = Math.max(...elim.map((p) => p.ronda));
  const final = elim.find((p) => p.ronda === ultima);
  return final?.ganador_equipo || null;
}
