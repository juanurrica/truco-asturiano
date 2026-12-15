import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase, traerTodo } from './supabase.js';
import { terminadas, resultadosJornadas, jornadasCerradas, racha } from './stats.js';
import { sincronizar } from './sync.js';

const Ctx = createContext(null);
export const useDatos = () => useContext(Ctx);

export function DatosProvider({ children }) {
  const [sesion, setSesion] = useState(undefined); // undefined = cargando
  const [datos, setDatos] = useState({
    jugadores: [],
    partidas: [],
    jornadas: [],
    torneos: [],
    torneoEquipos: [],
    torneoPartidos: [],
    deudas: [],
  });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const recargar = useCallback(async () => {
    if (!sesion) return;
    try {
      const [jugadores, partidas, jornadas, torneos, torneoEquipos, torneoPartidos, deudas] = await Promise.all([
        traerTodo('jugadores', (q) => q.order('nombre')),
        traerTodo('partidas', (q) => q.neq('estado', 'cancelada').order('started_at')),
        traerTodo('jornadas', (q) => q.order('fecha')),
        traerTodo('torneos', (q) => q.order('created_at', { ascending: false })),
        traerTodo('torneo_equipos'),
        traerTodo('torneo_partidos', (q) => q.order('ronda').order('orden')),
        traerTodo('deudas', (q) => q.order('created_at', { ascending: false })),
      ]);
      setDatos({ jugadores, partidas, jornadas, torneos, torneoEquipos, torneoPartidos, deudas });
      setError(null);
    } catch (e) {
      console.error(e);
      setError(e.message || 'Error cargando datos');
    } finally {
      setCargando(false);
    }
  }, [sesion]);

  useEffect(() => {
    if (sesion) {
      recargar();
      sincronizar();
    } else if (sesion === null) setCargando(false);
  }, [sesion, recargar]);

  // Tiempo real: cuando cambia una partida, recargamos.
  useEffect(() => {
    if (!sesion) return;
    let t;
    const canal = supabase
      .channel('cambios-generales')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'partidas' }, () => {
        clearTimeout(t);
        t = setTimeout(recargar, 800);
      })
      .subscribe();
    return () => {
      clearTimeout(t);
      supabase.removeChannel(canal);
    };
  }, [sesion, recargar]);

  const derivados = useMemo(() => {
    const yo = sesion ? datos.jugadores.find((j) => j.user_id === sesion.user.id) || null : null;
    const fin = terminadas(datos.partidas);
    const resJ = resultadosJornadas(fin, datos.jornadas);
    const cerradas = jornadasCerradas(resJ);
    const ultima = cerradas[cerradas.length - 1] || null;
    const rachas = Object.fromEntries(datos.jugadores.map((j) => [j.id, racha(fin, j.id)]));
    const jugadorPorId = Object.fromEntries(datos.jugadores.map((j) => [j.id, j]));
    return {
      yo,
      esAdmin: Boolean(yo?.is_admin),
      terminadas: fin,
      resultadosJornadas: resJ,
      cerradas,
      reyActual: ultima?.rey || null,
      morcillaActual: ultima?.morcilla || null,
      rachas,
      jugadorPorId,
      enJuego: datos.partidas.filter((p) => p.estado === 'en_juego'),
    };
  }, [datos, sesion]);

  const valor = { sesion, cargando, error, recargar, ...datos, ...derivados };
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
