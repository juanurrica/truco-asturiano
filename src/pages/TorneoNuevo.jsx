import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { Avatar, Tabs } from '../components/ui.jsx';
import { nombreCorto } from '../lib/util.js';
import { sortearEquipos, tamanoEquipo, generarEliminacion, generarLiga, repartirGrupos, uid } from '../lib/torneos.js';
import { FORMATOS } from './Torneos.jsx';

const NOMBRES = [
  'Los de Covadonga', 'Fabada Power', 'Los Cuélebres', 'Sidra y Envido', 'Picos de Europa', 'Los del Naranco',
  'Cachopo Team', 'Las Xanas', 'Los Vaqueiros', 'El Llagar', 'Los Mineros', 'Gaita y Truco', 'Los Pelayos',
  'Bollu Preñáu', 'Los de la Cruz', 'Escanciadores',
];

export default function TorneoNuevo() {
  const { jugadores, yo, recargar } = useDatos();
  const nav = useNavigate();
  const [nombre, setNombre] = useState('');
  const [modalidad, setModalidad] = useState('2v2');
  const [formato, setFormato] = useState('eliminacion');
  const [objetivo, setObjetivo] = useState(30);
  const [elegidos, setElegidos] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [sobrantes, setSobrantes] = useState([]);
  const [msg, setMsg] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const tam = tamanoEquipo(modalidad);

  const toggle = (id) => setElegidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]));

  const sortear = () => {
    const r = sortearEquipos(elegidos, tam);
    const nombres = [...NOMBRES].sort(() => Math.random() - 0.5);
    setEquipos(r.equipos.map((js, i) => ({ id: uid(), nombre: nombres[i % nombres.length], jugadores: js })));
    setSobrantes(r.sobrantes);
  };

  const armarAMano = () => {
    const cant = Math.floor(elegidos.length / tam);
    setEquipos(Array.from({ length: cant }, (_, i) => ({ id: uid(), nombre: NOMBRES[i % NOMBRES.length], jugadores: Array(tam).fill('') })));
    setSobrantes([]);
  };

  const cambiarJugador = (ei, ji, id) => {
    setEquipos((eqs) =>
      eqs.map((e, i) => {
        const js = e.jugadores.map((x) => (x === id ? '' : x));
        if (i === ei) js[ji] = id;
        return { ...e, jugadores: js };
      })
    );
  };

  const crear = async () => {
    setMsg(null);
    if (!nombre.trim()) return setMsg('Ponele nombre al torneo.');
    if (equipos.length < 2) return setMsg('Hacen falta al menos 2 equipos.');
    if (equipos.some((e) => e.jugadores.some((x) => !x))) return setMsg('Hay equipos incompletos.');
    setGuardando(true);
    try {
      const torneoId = uid();
      const { error } = await supabase.from('torneos').insert({
        id: torneoId,
        nombre: nombre.trim(),
        modalidad,
        formato,
        puntos_objetivo: objetivo,
        created_by: yo.id,
      });
      if (error) throw error;
      let filasEq = equipos.map((e) => ({ id: e.id, torneo_id: torneoId, nombre: e.nombre, jugadores: e.jugadores, grupo: null }));
      let partidos = [];
      if (formato === 'eliminacion') partidos = generarEliminacion(torneoId, filasEq.map((e) => e.id));
      else if (formato === 'liga') partidos = generarLiga(torneoId, filasEq.map((e) => e.id));
      else {
        const grupos = repartirGrupos(filasEq.map((e) => e.id));
        filasEq = filasEq.map((e) => ({ ...e, grupo: Object.keys(grupos).find((g) => grupos[g].includes(e.id)) }));
        partidos = Object.entries(grupos).flatMap(([g, ids]) => generarLiga(torneoId, ids, { fase: 'grupos', grupo: g }));
      }
      const r1 = await supabase.from('torneo_equipos').insert(filasEq);
      if (r1.error) throw r1.error;
      if (partidos.length) {
        const r2 = await supabase.from('torneo_partidos').insert(partidos);
        if (r2.error) throw r2.error;
      }
      await recargar();
      nav(`/torneo/${torneoId}`);
    } catch (e) {
      setMsg(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const usados = new Set(equipos.flatMap((e) => e.jugadores));

  return (
    <div className="pagina">
      <h1>Nuevo torneo</h1>
      <label>
        Nombre
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Copa Don Pelayo 2027" />
      </label>
      <Tabs
        opciones={[
          ['1v1', 'Individual'],
          ['2v2', 'Parejas'],
          ['3v3', 'Tríos'],
        ]}
        valor={modalidad}
        onCambio={(m) => {
          setModalidad(m);
          setEquipos([]);
        }}
      />
      <div className="tabs-scroll">
        <Tabs opciones={Object.entries(FORMATOS)} valor={formato} onCambio={setFormato} />
      </div>
      <Tabs
        opciones={[
          [15, 'A 15'],
          [30, 'A 30'],
        ]}
        valor={objetivo}
        onCambio={setObjetivo}
      />

      <h3>¿Quiénes juegan? ({elegidos.length})</h3>
      <div className="chips-jugadores">
        {jugadores
          .filter((j) => j.activo)
          .map((j) => (
            <button key={j.id} className={`chip-jugador ${elegidos.includes(j.id) ? 'sel' : ''}`} onClick={() => toggle(j.id)}>
              <Avatar jugador={j} size={22} /> {nombreCorto(j)}
            </button>
          ))}
      </div>

      <div className="fila-botones">
        <button className="btn btn-primario" disabled={elegidos.length < tam * 2} onClick={sortear}>
          🎲 Sortear {tam > 1 ? 'equipos' : 'cruces'}
        </button>
        <button className="btn" disabled={elegidos.length < tam * 2} onClick={armarAMano}>
          ✋ Armar a mano
        </button>
      </div>
      {sobrantes.length > 0 && <p className="aviso">Quedaron afuera por número: {sobrantes.map((id) => nombreCorto(jugadores.find((j) => j.id === id))).join(', ')}</p>}

      {equipos.map((e, ei) => (
        <div key={e.id} className="tarjeta">
          <input value={e.nombre} onChange={(ev) => setEquipos((eqs) => eqs.map((x, i) => (i === ei ? { ...x, nombre: ev.target.value } : x)))} />
          {e.jugadores.map((jid, ji) => (
            <select key={ji} value={jid} onChange={(ev) => cambiarJugador(ei, ji, ev.target.value)}>
              <option value="">— elegir —</option>
              {elegidos
                .filter((id) => id === jid || !usados.has(id))
                .map((id) => (
                  <option key={id} value={id}>
                    {nombreCorto(jugadores.find((j) => j.id === id))}
                  </option>
                ))}
            </select>
          ))}
        </div>
      ))}

      {msg && <p className="aviso">{msg}</p>}
      {equipos.length > 0 && (
        <button className="btn btn-primario btn-grande btn-bloque" onClick={crear} disabled={guardando}>
          {guardando ? 'Creando…' : '🏆 Crear torneo'}
        </button>
      )}
    </div>
  );
}
