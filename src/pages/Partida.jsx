import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { eventosPendientesDe } from '../lib/sync.js';
import { calcularEstado } from '../lib/engine.js';
import Anotador from '../components/Anotador.jsx';
import Resumen from '../components/Resumen.jsx';

// Carga una partida y sus eventos. Decide si mostrar el anotador,
// la vista en vivo (solo lectura) o el resumen final.
export default function Partida() {
  const { id } = useParams();
  const { partidas, yo } = useDatos();
  const [partida, setPartida] = useState(() => partidas.find((p) => p.id === id) || null);
  const [remotos, setRemotos] = useState([]);
  // Eventos anotados desde este celular: quedan acá aunque ya se hayan subido,
  // y se combinan (sin duplicar) con los que llegan de la base.
  const [locales, setLocales] = useState(() => eventosPendientesDe(id));
  const [cargado, setCargado] = useState(false);

  // La partida del store se actualiza en tiempo real.
  useEffect(() => {
    const p = partidas.find((x) => x.id === id);
    if (p) setPartida(p);
  }, [partidas, id]);

  const cargar = useCallback(async () => {
    const [{ data: p }, { data: evs }] = await Promise.all([
      supabase.from('partidas').select('*').eq('id', id).maybeSingle(),
      supabase.from('eventos').select('*').eq('partida_id', id).order('seq'),
    ]);
    if (p) setPartida(p);
    if (evs) setRemotos(evs);
    setCargado(true);
  }, [id]);

  useEffect(() => {
    cargar();
    const canal = supabase
      .channel(`partida-${id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'eventos', filter: `partida_id=eq.${id}` }, (msg) => {
        setRemotos((prev) => (prev.some((e) => e.id === msg.new.id) ? prev : [...prev, msg.new]));
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'partidas', filter: `id=eq.${id}` }, (msg) => {
        setPartida((prev) => ({ ...prev, ...msg.new }));
      })
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [id, cargar]);

  const eventos = useMemo(() => {
    const vistos = new Set(remotos.map((e) => e.id));
    return [...remotos, ...locales.filter((e) => !vistos.has(e.id))];
  }, [remotos, locales]);

  const estado = useMemo(() => (partida ? calcularEstado(partida, eventos) : null), [partida, eventos]);

  if (!partida) return <div className="pagina">{cargado ? <p>No encontramos esta partida.</p> : <p className="muted">Cargando…</p>}</div>;

  // Anota uno solo a la vez: el que tiene el anotador. Cualquiera lo puede tomar.
  const puedoAnotar = partida.anotador_id === yo?.id;
  const agregarLocal = (ev) => setLocales((prev) => [...prev, ev]);

  if (partida.estado === 'en_juego')
    return (
      <Anotador
        partida={partida}
        eventos={eventos}
        estado={estado}
        soloLectura={!puedoAnotar}
        onEvento={agregarLocal}
        onCambioPartida={(c) => setPartida((p) => ({ ...p, ...c }))}
      />
    );

  return <Resumen partida={partida} eventos={eventos} estado={estado} onRecargar={cargar} />;
}
