// Reglas del grupo. El admin las cambia desde la app (Más → Admin → Reglas).
// Cada partida guarda las reglas con las que se jugó.

export const REGLAS_DEFECTO = {
  // Juego
  falta_malas: 15, // Falta Envido estando en malas
  falta_pica: 6, // Falta Envido en un cruce de pica-pica
  pica_inicio: 5, // el pica-pica arranca cuando un equipo llega a…
  pica_fin: 25, // …y termina al completar una ronda con…
  pica_por_defecto: true, // en tríos, ¿se juega pica-pica?
  objetivos: [15, 30], // a cuántos se puede jugar
  // MVP asturiano
  mvp: { punto: 1, ancho: 1, falta: 2, anchoPerdido: -2, leGanoAlAncho: 2 },
  // Estadísticas
  papa_minimo: 3, // victorias mínimas para ser "papá de" alguien
  jornada_corte: 6, // hasta esta hora de la mañana cuenta como la noche anterior
  // Timba (reputación, sin plata real)
  reputacion_inicial: 1000,
  bolsa_por_jugador: 5, // % del pozo para cada jugador que gana
  tope_apuesta_pct: 25, // máximo por apuesta: % de lo que tenés
  prestamo_descuento_pct: 50, // % de lo que ganás que va a pagar deudas
  arieta_umbral: 50, // Arieta presta solo si tenés menos de esto
  arieta_monto: 100,
  arieta_devolver: 150,
};

let actuales = { ...REGLAS_DEFECTO };

export function mezclarReglas(datos) {
  const d = datos || {};
  return { ...REGLAS_DEFECTO, ...d, mvp: { ...REGLAS_DEFECTO.mvp, ...(d.mvp || {}) } };
}

export function setReglas(datos) {
  actuales = mezclarReglas(datos);
}

export const getReglas = () => actuales;

// Reglas con las que se juega una partida: las suyas si las guardó, si no las actuales.
export const reglasDePartida = (partida) => (partida?.reglas ? mezclarReglas(partida.reglas) : actuales);

// A partir de 20 puntos se juega con malas y buenas (la mitad).
export const tieneMalas = (objetivo) => objetivo >= 20;
export const mitad = (objetivo) => Math.floor(objetivo / 2);
