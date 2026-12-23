// Modo demo: un "Supabase de mentira" que guarda todo en el navegador.
// Sirve para probar la app sin crear la base de datos. No se comparte con nadie.

import { calcularEstado, resumenPartida, crucesPica } from './engine.js';
import { mezclarReglas } from './reglas.js';
import { repartirPozo, saldos, deudaRestante, topeApuesta, abajo10, arriba10 } from './timba.js';

const CLAVE = 'truco:demo-db';
const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2));

const DEFAULTS = {
  jugadores: () => ({ is_admin: false, activo: true, apodo: null, avatar_url: null, video_festejo: null, user_id: null, created_at: new Date().toISOString() }),
  jornadas: () => ({ cerrada: false, created_at: new Date().toISOString() }),
  partidas: () => ({ estado: 'en_juego', puntos_objetivo: 30, repartidor_inicial: 0, resumen: null, foto_url: null, started_at: new Date().toISOString(), finished_at: null, torneo_partido_id: null }),
  eventos: () => ({ ts: new Date().toISOString(), payload: {} }),
  torneos: () => ({ estado: 'en_curso', campeon_jugadores: [], campeon_equipo_id: null, subcampeon_equipo_id: null, foto_url: null, created_at: new Date().toISOString() }),
  torneo_partidos: () => ({ ganador_equipo: null, match_id: null, grupo: null }),
  deudas: () => ({ pagada: false, created_at: new Date().toISOString() }),
  comentarios: () => ({ created_at: new Date().toISOString() }),
  apuestas: () => ({ created_at: new Date().toISOString() }),
  movimientos: () => ({ created_at: new Date().toISOString() }),
  prestamos: () => ({ created_at: new Date().toISOString(), estado: 'pedido', a_devolver: 0 }),
  huevos: () => ({ created_at: new Date().toISOString() }),
};
const CLAVES_UNICAS = { jornadas: ['fecha'], reacciones: ['partida_id', 'jugador_id', 'emoji'] };

function leer() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) || null;
  } catch {
    return null;
  }
}
function guardar(db) {
  localStorage.setItem(CLAVE, JSON.stringify(db));
}

// ---------- Datos de ejemplo ----------
function simularPartida(modalidad, asientos, objetivo, rnd) {
  const match = { modalidad, puntos_objetivo: objetivo, asientos, repartidor_inicial: 0 };
  const evs = [];
  let seq = 0;
  const add = (tipo, payload) => evs.push({ id: nuevoId(), seq: ++seq, tipo, payload });
  const eqs = { A: asientos.filter((_, i) => i % 2 === 0), B: asientos.filter((_, i) => i % 2 === 1) };
  const fuerte = rnd() < 0.5 ? 'A' : 'B';
  for (let guard = 0; guard < 200; guard++) {
    const st = calcularEstado(match, evs);
    if (st.ganador) break;
    const mano = st.manos[st.manos.length - 1];
    const quien = () => (rnd() < 0.58 ? fuerte : fuerte === 'A' ? 'B' : 'A');
    const juegos = mano.tipo === 'pica' && mano.cruces ? mano.cruces.map((_, i) => i) : [null];
    for (const cruce of juegos) {
      const pick = (eq) => (cruce != null ? undefined : eqs[eq][Math.floor(rnd() * eqs[eq].length)]);
      if (rnd() < 0.55) {
        const eq = quien();
        const querido = rnd() < 0.6;
        const r = rnd();
        const cadena = r < 0.6 ? ['E'] : r < 0.8 ? ['E', 'E'] : r < 0.95 ? ['R'] : ['E', 'F'];
        const j = pick(eq);
        add('envido', { cadena, querido, equipo: eq, ...(cruce != null ? { cruce } : {}), ...(querido ? { jugador: j, tantos: 20 + Math.floor(rnd() * 14) } : {}) });
      }
      const eq = quien();
      if (rnd() < 0.75) {
        const nivel = rnd() < 0.7 ? 1 : rnd() < 0.8 ? 2 : 3;
        const querido = rnd() < 0.65;
        add('truco', { nivel, querido, equipo: eq, ...(cruce != null ? { cruce } : {}), ...(querido ? { jugador: pick(eq) } : {}) });
      } else add('mano_simple', { equipo: eq, ...(cruce != null ? { cruce } : {}) });
      if (rnd() < 0.12) add('momento', { tipo: 'ancho_espada', jugador: asientos[Math.floor(rnd() * asientos.length)] });
      if (rnd() < 0.06) {
        const i = Math.floor(rnd() * asientos.length);
        const rivales = asientos.filter((_, k) => k % 2 !== i % 2);
        add('momento', { tipo: 'ancho_perdido', jugador: asientos[i], ganador: rivales[Math.floor(rnd() * rivales.length)] });
      }
    }
    add('fin_mano', {});
  }
  return { evs, st: calcularEstado(match, evs) };
}

function semilla() {
  let s = 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const nombres = [
    ['juancruz', 'Juan Cruz', 'Juancho'],
    ['pepe', 'José', 'Pepe'],
    ['lucas', 'Lucas', null],
    ['nacho', 'Ignacio', 'Nacho'],
    ['fede', 'Federico', 'Fede'],
    ['tomi', 'Tomás', 'Tomi'],
    ['santi', 'Santiago', 'Santi'],
    ['martin', 'Martín', 'Tincho'],
    ['gonza', 'Gonzalo', 'Gonza'],
    ['facu', 'Facundo', 'Facu'],
  ];
  const demoUser = 'demo-user';
  const jugadores = nombres.map(([u, n, a], i) => ({
    ...DEFAULTS.jugadores(),
    id: nuevoId(),
    username: u,
    nombre: n,
    apodo: a,
    user_id: i === 0 ? demoUser : 'u-' + u,
    is_admin: i === 0,
  }));
  const ids = jugadores.map((j) => j.id);
  const hoy = new Date();
  const jornadas = [21, 14, 7].map((d) => {
    const f = new Date(hoy.getTime() - d * 86400000);
    return { ...DEFAULTS.jornadas(), id: nuevoId(), fecha: f.toISOString().slice(0, 10), cerrada: true };
  });
  const partidas = [];
  const eventos = [];
  jornadas.forEach((jo, k) => {
    for (let m = 0; m < 4; m++) {
      const mezcla = [...ids].sort(() => rnd() - 0.5);
      const modalidad = m % 3 === 2 ? '3v3' : m % 3 === 1 ? '1v1' : '2v2';
      const n = modalidad === '3v3' ? 6 : modalidad === '2v2' ? 4 : 2;
      const asientos = mezcla.slice(0, n);
      const objetivo = modalidad === '1v1' ? 15 : 30;
      const { evs, st } = simularPartida(modalidad, asientos, objetivo, rnd);
      const id = nuevoId();
      const t = new Date(jo.fecha + 'T21:00:00');
      t.setMinutes(t.getMinutes() + m * 50);
      const fin = new Date(t.getTime() + 40 * 60000);
      partidas.push({
        ...DEFAULTS.partidas(),
        id,
        modalidad,
        puntos_objetivo: objetivo,
        asientos,
        anotador_id: ids[0],
        created_by: ids[0],
        estado: 'terminada',
        resumen: resumenPartida(st),
        jornada_id: jo.id,
        started_at: t.toISOString(),
        finished_at: fin.toISOString(),
      });
      evs.forEach((e) => eventos.push({ ...e, partida_id: id, created_by: ids[0], ts: t.toISOString() }));
      void k;
    }
  });
  void crucesPica;
  return {
    usuario: demoUser,
    tablas: {
      jugadores,
      jornadas,
      partidas,
      eventos,
      comentarios: [],
      reacciones: [],
      deudas: [{ ...DEFAULTS.deudas(), id: nuevoId(), partida_id: partidas[0].id, equipo_deudor: partidas[0].resumen.ganador === 'A' ? 'B' : 'A', detalle: 'Un fernet' }],
      torneos: [],
      torneo_equipos: [],
      torneo_partidos: [],
    },
  };
}

// ---------- Cliente falso ----------
class Consulta {
  constructor(db, tabla) {
    this.db = db;
    this.tabla = tabla;
    this.op = 'select';
    this.filtros = [];
    this.ordenes = [];
    this.rango = null;
    this.uno = null;
  }
  select() {
    return this;
  }
  eq(c, v) {
    this.filtros.push((r) => r[c] === v);
    return this;
  }
  neq(c, v) {
    this.filtros.push((r) => r[c] !== v);
    return this;
  }
  in(c, vs) {
    this.filtros.push((r) => vs.includes(r[c]));
    return this;
  }
  match(o) {
    Object.entries(o).forEach(([c, v]) => this.eq(c, v));
    return this;
  }
  order(c, { ascending = true } = {}) {
    this.ordenes.push([c, ascending]);
    return this;
  }
  range(a, b) {
    this.rango = [a, b];
    return this;
  }
  single() {
    this.uno = 'single';
    return this;
  }
  maybeSingle() {
    this.uno = 'maybe';
    return this;
  }
  insert(filas) {
    this.op = 'insert';
    this.filas = Array.isArray(filas) ? filas : [filas];
    return this;
  }
  upsert(filas, opts = {}) {
    this.op = 'upsert';
    this.filas = Array.isArray(filas) ? filas : [filas];
    this.opts = opts;
    return this;
  }
  update(c) {
    this.op = 'update';
    this.cambios = c;
    return this;
  }
  delete() {
    this.op = 'delete';
    return this;
  }
  then(ok, mal) {
    return Promise.resolve().then(() => this.ejecutar()).then(ok, mal);
  }
  ejecutar() {
    const db = this.db.datos();
    const t = (db.tablas[this.tabla] ||= []);
    const pasa = (r) => this.filtros.every((f) => f(r));
    const completar = (f) => ({ ...(DEFAULTS[this.tabla] ? DEFAULTS[this.tabla]() : {}), id: f.id || nuevoId(), ...f });
    if (this.op === 'insert' || this.op === 'upsert') {
      const claves = this.opts?.onConflict ? this.opts.onConflict.split(',') : CLAVES_UNICAS[this.tabla] || ['id'];
      for (const f of this.filas) {
        const existente = t.find((r) => claves.every((c) => f[c] !== undefined && r[c] === f[c]));
        if (existente) {
          if (this.op === 'insert') return { data: null, error: { message: 'Ya existe' } };
          if (!this.opts?.ignoreDuplicates) Object.assign(existente, f);
        } else t.push(completar(f));
        // Igual que el trigger de la base: el primer punto cierra las apuestas
        if (this.tabla === 'eventos' && ['envido', 'truco', 'mano_simple', 'ajuste'].includes(f.tipo)) {
          const p = (db.tablas.partidas || []).find((x) => x.id === f.partida_id);
          if (p) p.apuestas_cerradas = true;
        }
      }
      this.db.escribir(db, this.tabla === 'eventos' ? 'partidas' : this.tabla);
      return { data: null, error: null };
    }
    if (this.op === 'update') {
      t.filter(pasa).forEach((r) => {
        Object.assign(r, this.cambios);
        if (this.tabla === 'torneo_partidos' && this.cambios.match_id) {
          const tor = (db.tablas.torneos || []).find((x) => x.id === r.torneo_id);
          if (tor) tor.apuestas_cerradas = true;
        }
      });
      this.db.escribir(db, this.tabla);
      return { data: null, error: null };
    }
    if (this.op === 'delete') {
      db.tablas[this.tabla] = t.filter((r) => !pasa(r));
      this.db.escribir(db);
      return { data: null, error: null };
    }
    let out = t.filter(pasa).map((r) => ({ ...r }));
    for (const [c, asc] of [...this.ordenes].reverse())
      out.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
    if (this.rango) out = out.slice(this.rango[0], this.rango[1] + 1);
    if (this.uno) {
      if (!out.length) return this.uno === 'single' ? { data: null, error: { message: 'No encontrado' } } : { data: null, error: null };
      return { data: out[0], error: null };
    }
    return { data: out, error: null };
  }
}

export function crearClienteDemo() {
  let db = leer();
  if (!db) {
    db = semilla();
    guardar(db);
  }
  const oyentesAuth = new Set();
  const oyentesCambios = new Set();
  const sesion = () => (db.sesion ? { user: { id: db.sesion } } : null);
  const avisarAuth = () => oyentesAuth.forEach((f) => f('CAMBIO', sesion()));
  const api = {
    datos: () => db,
    escribir: (nuevo, tabla) => {
      db = nuevo;
      guardar(db);
      if (tabla === 'partidas') oyentesCambios.forEach((f) => f());
    },
  };
  if (db.sesion === undefined) {
    db.sesion = db.usuario;
    guardar(db);
  }
  for (const t of ['apuestas', 'movimientos', 'prestamos', 'huevos']) db.tablas[t] ||= [];
  db.tablas.reglas ||= [{ id: 1, datos: {} }];
  return {
    from: (tabla) => new Consulta(api, tabla),
    rpc: async (nombre, args = {}) => {
      try {
        const data = rpcDemo(db, nombre, args);
        api.escribir(db, 'partidas');
        return { data, error: null };
      } catch (e) {
        return { data: null, error: { message: e.message } };
      }
    },
    auth: {
      getSession: async () => ({ data: { session: sesion() } }),
      onAuthStateChange: (f) => {
        oyentesAuth.add(f);
        return { data: { subscription: { unsubscribe: () => oyentesAuth.delete(f) } } };
      },
      signInWithPassword: async ({ email }) => {
        const u = email.split('@')[0];
        const j = db.tablas.jugadores.find((x) => x.username === u);
        if (!j) return { error: { message: 'no existe' } };
        db.sesion = j.user_id || (j.user_id = 'u-' + u);
        guardar(db);
        avisarAuth();
        return { data: {}, error: null };
      },
      signUp: async ({ email, options }) => {
        const u = email.split('@')[0];
        let j = db.tablas.jugadores.find((x) => x.username === u);
        if (j?.user_id) return { error: { message: 'User already registered' } };
        const uid = 'u-' + u;
        if (j) j.user_id = uid;
        else db.tablas.jugadores.push({ ...DEFAULTS.jugadores(), id: nuevoId(), username: u, nombre: options?.data?.nombre || u, user_id: uid });
        db.sesion = uid;
        guardar(db);
        avisarAuth();
        return { data: { session: sesion() }, error: null };
      },
      signOut: async () => {
        db.sesion = null;
        guardar(db);
        avisarAuth();
        return { error: null };
      },
      updateUser: async () => ({ error: null }),
    },
    channel: () => {
      const canal = {
        on: (_t, filtro, f) => {
          if (filtro?.table === 'partidas' && !filtro.filter) oyentesCambios.add(f);
          return canal;
        },
        subscribe: () => canal,
      };
      return canal;
    },
    removeChannel: () => {},
    storage: {
      from: () => ({
        upload: async (ruta, archivo) => {
          if (archivo.type.startsWith('video/') && archivo.size > 2_500_000) {
            // Videos grandes: en el modo demo quedan solo mientras la página esté abierta.
            (db.archivos ||= {})[ruta] = URL.createObjectURL(archivo);
            return { error: null };
          }
          const url = await new Promise((res) => {
            const fr = new FileReader();
            fr.onload = () => res(fr.result);
            fr.readAsDataURL(archivo);
          });
          (db.archivos ||= {})[ruta] = url;
          guardar(db);
          return { error: null };
        },
        getPublicUrl: (ruta) => {
          // Se entrega una sola vez y se borra, para no ocupar el doble de lugar en el navegador.
          const publicUrl = db.archivos?.[ruta] || '';
          if (db.archivos) delete db.archivos[ruta];
          guardar(db);
          return { data: { publicUrl } };
        },
      }),
    },
  };
}

export function reiniciarDemo() {
  localStorage.removeItem(CLAVE);
}

// ---------- Funciones de la base, imitadas para el modo demo ----------
function rpcDemo(db, nombre, a) {
  const T = db.tablas;
  const R = mezclarReglas(T.reglas?.[0]?.datos);
  const yo = T.jugadores.find((j) => j.user_id === db.sesion)?.id;
  const saldo = (id) => saldos(T.movimientos, T.jugadores, R)[id] ?? R.reputacion_inicial;
  const mov = (m) => T.movimientos.push({ id: nuevoId(), created_at: new Date().toISOString(), partida_id: null, torneo_id: null, prestamo_id: null, ...m });
  const esAdmin = () => Boolean(T.jugadores.find((j) => j.id === yo)?.is_admin);
  const acreditar = (jugador, monto, tipo, partida, torneo, cobra = true) => {
    if (monto <= 0) return;
    mov({ jugador_id: jugador, tipo, monto, partida_id: partida, torneo_id: torneo });
    if (!cobra) return;
    let resto = abajo10((monto * R.prestamo_descuento_pct) / 100);
    for (const p of T.prestamos.filter((x) => x.deudor_id === jugador && x.estado === 'activo')) {
      if (resto <= 0) break;
      const falta = deudaRestante(p, T.movimientos);
      if (falta <= 0) continue;
      const pago = Math.min(falta, resto);
      mov({ jugador_id: jugador, tipo: 'pago_prestamo', monto: -pago, partida_id: partida, torneo_id: torneo, prestamo_id: p.id });
      if (p.prestamista_id) mov({ jugador_id: p.prestamista_id, tipo: 'cobro_prestamo', monto: pago, partida_id: partida, torneo_id: torneo, prestamo_id: p.id });
      resto -= pago;
    }
  };
  const pagar = (apuestas, ganadoras, bolsa, partida, torneo) => {
    for (const pago of repartirPozo(apuestas, ganadoras, bolsa, R)) acreditar(pago.jugador_id, pago.monto, pago.tipo, partida, torneo, pago.cobraDeudas);
  };
  const validarMonto = (m) => {
    if (!m || m <= 0 || m % 10) throw new Error('Se apuesta de a 10.');
    const tope = topeApuesta(saldo(yo), R);
    if (m > tope) throw new Error(`Tu tope para esta apuesta es ${tope}.`);
  };
  switch (nombre) {
    case 'apostar': {
      const p = T.partidas.find((x) => x.id === a.p_partida);
      if (!p || p.estado !== 'en_juego' || p.borrada_at) throw new Error('Esta partida no acepta apuestas.');
      if (p.apuestas_cerradas) throw new Error('Las apuestas ya cerraron: se anotó el primer punto.');
      if (p.asientos.includes(yo)) throw new Error('Los que juegan no apuestan: si ganan se llevan su bolsa.');
      validarMonto(a.p_monto);
      if (T.apuestas.some((x) => x.partida_id === p.id && x.jugador_id === yo)) throw new Error('Ya apostaste en esta partida.');
      T.apuestas.push({ id: nuevoId(), partida_id: p.id, torneo_id: null, jugador_id: yo, equipo: a.p_equipo, monto: a.p_monto, created_at: new Date().toISOString() });
      mov({ jugador_id: yo, tipo: 'apuesta', monto: -a.p_monto, partida_id: p.id });
      return null;
    }
    case 'apostar_torneo': {
      const t = T.torneos.find((x) => x.id === a.p_torneo);
      if (!t || t.estado !== 'en_curso' || t.apuestas_cerradas || T.torneo_partidos.some((x) => x.torneo_id === t.id && x.match_id))
        throw new Error('Las apuestas de este torneo están cerradas.');
      const eq = T.torneo_equipos.find((x) => x.id === a.p_equipo);
      if (!eq) throw new Error('Equipo inválido.');
      if (eq.jugadores.includes(yo)) throw new Error('No podés apostar a tu propio equipo.');
      validarMonto(a.p_monto);
      if (T.apuestas.some((x) => x.torneo_id === t.id && x.jugador_id === yo)) throw new Error('Ya apostaste en este torneo.');
      T.apuestas.push({ id: nuevoId(), partida_id: null, torneo_id: t.id, jugador_id: yo, torneo_equipo_id: eq.id, monto: a.p_monto, created_at: new Date().toISOString() });
      mov({ jugador_id: yo, tipo: 'apuesta', monto: -a.p_monto, torneo_id: t.id });
      return null;
    }
    case 'liquidar_partida': {
      const p = T.partidas.find((x) => x.id === a.p_partida);
      if (!p || p.estado !== 'terminada' || p.borrada_at || !['A', 'B'].includes(p.resumen?.ganador)) return null;
      if (T.movimientos.some((m) => m.partida_id === p.id && ['cobro', 'bolsa', 'devolucion'].includes(m.tipo))) return null;
      const aps = T.apuestas.filter((x) => x.partida_id === p.id);
      if (!aps.length) return null;
      const g = p.resumen.ganador;
      const bolsa = p.asientos.filter((_, i) => (i % 2 === 0) === (g === 'A'));
      pagar(aps, aps.filter((x) => x.equipo === g).map((x) => x.id), bolsa, p.id, null);
      return null;
    }
    case 'liquidar_torneo': {
      const t = T.torneos.find((x) => x.id === a.p_torneo);
      if (!t || t.estado !== 'terminado' || !t.subcampeon_equipo_id) return null;
      if (T.movimientos.some((m) => m.torneo_id === t.id && ['cobro', 'bolsa', 'devolucion'].includes(m.tipo))) return null;
      const aps = T.apuestas.filter((x) => x.torneo_id === t.id);
      if (!aps.length) return null;
      pagar(aps, aps.filter((x) => x.torneo_equipo_id === t.subcampeon_equipo_id).map((x) => x.id), t.campeon_jugadores || [], null, t.id);
      return null;
    }
    case 'revertir_partida':
      if (!esAdmin()) throw new Error('Solo el admin.');
      T.movimientos = T.movimientos.filter((m) => !(m.partida_id === a.p_partida && ['cobro', 'bolsa', 'devolucion', 'pago_prestamo', 'cobro_prestamo'].includes(m.tipo)));
      return null;
    case 'devolver_partida': {
      const p = T.partidas.find((x) => x.id === a.p_partida);
      if (!p || !(p.estado === 'cancelada' || p.borrada_at)) return null;
      if (T.movimientos.some((m) => m.partida_id === p.id && ['cobro', 'bolsa', 'devolucion'].includes(m.tipo))) return null;
      for (const ap of T.apuestas.filter((x) => x.partida_id === p.id)) acreditar(ap.jugador_id, ap.monto, 'devolucion', p.id, null, false);
      return null;
    }
    case 'pedir_prestamo':
      if (!a.p_prestamista || a.p_prestamista === yo) throw new Error('Préstamo inválido.');
      if (!a.p_monto || a.p_monto % 10) throw new Error('Se presta de a 10.');
      if (T.prestamos.some((p) => p.deudor_id === yo && p.prestamista_id === a.p_prestamista && p.estado === 'pedido')) throw new Error('Ya le pediste a esa persona: esperá que conteste.');
      T.prestamos.push({ id: nuevoId(), prestamista_id: a.p_prestamista, deudor_id: yo, monto: a.p_monto, a_devolver: 0, estado: 'pedido', created_at: new Date().toISOString() });
      return null;
    case 'responder_prestamo': {
      const p = T.prestamos.find((x) => x.id === a.p_prestamo);
      if (!p || p.prestamista_id !== yo || p.estado !== 'pedido') throw new Error('Ese pedido ya no está disponible.');
      if (!a.p_acepta) {
        p.estado = 'rechazado';
        return null;
      }
      if (saldo(yo) < p.monto) throw new Error('No te alcanza para prestar eso.');
      p.estado = 'activo';
      p.a_devolver = p.monto + arriba10((p.monto * Math.max(0, a.p_interes || 0)) / 100);
      mov({ jugador_id: yo, tipo: 'prestamo_dado', monto: -p.monto, prestamo_id: p.id });
      mov({ jugador_id: p.deudor_id, tipo: 'prestamo_recibido', monto: p.monto, prestamo_id: p.id });
      return null;
    }
    case 'pedir_arieta': {
      if (saldo(yo) >= R.arieta_umbral) throw new Error(`Arieta solo le presta al que tiene menos de ${R.arieta_umbral}.`);
      if (T.prestamos.some((p) => p.deudor_id === yo && !p.prestamista_id && p.estado === 'activo' && deudaRestante(p, T.movimientos) > 0))
        throw new Error('Todavía le debés a Arieta.');
      const id = nuevoId();
      T.prestamos.push({ id, prestamista_id: null, deudor_id: yo, monto: R.arieta_monto, a_devolver: R.arieta_devolver, estado: 'activo', created_at: new Date().toISOString() });
      mov({ jugador_id: yo, tipo: 'prestamo_recibido', monto: R.arieta_monto, prestamo_id: id });
      return null;
    }
    case 'tomar_anotador': {
      const p = T.partidas.find((x) => x.id === a.p_partida && x.estado === 'en_juego');
      if (p) p.anotador_id = yo;
      return null;
    }
    case 'guardar_sorteo': {
      const j = T.jornadas.find((x) => x.id === a.p_jornada);
      if (j) j.sorteo = a.p_sorteo;
      return null;
    }
    case 'huevo_descubierto':
      if (yo && !T.huevos.some((h) => h.huevo === a.p_huevo && h.jugador_id === yo))
        T.huevos.push({ huevo: a.p_huevo, jugador_id: yo, created_at: new Date().toISOString() });
      return null;
    case 'admin_cambiar_clave':
      if (!esAdmin()) throw new Error('Solo el admin.');
      if (!a.p_clave || a.p_clave.length < 6) throw new Error('La contraseña tiene que tener al menos 6 caracteres.');
      return null;
    case 'admin_fusionar': {
      if (!esAdmin()) throw new Error('Solo el admin.');
      const { p_origen: o, p_destino: d } = a;
      if (o === d) throw new Error('Elegí dos jugadores distintos.');
      const jo = T.jugadores.find((j) => j.id === o);
      const jd = T.jugadores.find((j) => j.id === d);
      if (jo?.user_id && jo.user_id === db.sesion) throw new Error('No podés fusionar tu propia cuenta como origen: elegila como destino.');
      T.jugadores = T.jugadores.filter((j) => j.id !== o);
      const texto = JSON.stringify(T).split(o).join(d);
      Object.assign(T, JSON.parse(texto));
      const dest = T.jugadores.find((j) => j.id === d);
      if (dest && !dest.user_id && jo?.user_id) dest.user_id = jo.user_id;
      if (dest && jo) dest.apodo ||= jo.apodo;
      void jd;
      return null;
    }
    case 'despertador':
      return { ok: true };
    default:
      throw new Error('Función desconocida: ' + nombre);
  }
}
