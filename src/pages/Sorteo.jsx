import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { Avatar, Equipo, NombreJugador, Tabs } from '../components/ui.jsx';
import { nombreCorto, fechaJornada } from '../lib/util.js';
import { mezclar, tamanoEquipo } from '../lib/torneos.js';
import { tablaJugadores, ELO_BASE } from '../lib/stats.js';
import { jornadaDeHoy } from './NuevaPartida.jsx';

// Arma los equipos y las mesas de la noche.
export function sortear(ids, modalidad, modo, elo = {}) {
  const tam = tamanoEquipo(modalidad);
  const cantEquipos = Math.floor(ids.length / tam);
  // Los que quedan afuera se eligen al azar
  const mezclados = mezclar(ids);
  const afuera = mezclados.slice(cantEquipos * tam);
  const juegan = mezclados.slice(0, cantEquipos * tam);
  let equipos = Array.from({ length: cantEquipos }, () => []);
  if (modo === 'equilibrado') {
    // "Serpiente": el mejor con el peor, para que los equipos queden parejos
    const orden = [...juegan].sort((a, b) => (elo[b] ?? ELO_BASE) - (elo[a] ?? ELO_BASE));
    orden.forEach((id, i) => {
      const vuelta = Math.floor(i / cantEquipos);
      const pos = i % cantEquipos;
      equipos[vuelta % 2 === 0 ? pos : cantEquipos - 1 - pos].push(id);
    });
    equipos = mezclar(equipos);
  } else {
    for (let i = 0; i < juegan.length; i++) equipos[Math.floor(i / tam)].push(juegan[i]);
  }
  const mesas = [];
  for (let i = 0; i + 1 < equipos.length; i += 2) mesas.push({ A: equipos[i], B: equipos[i + 1] });
  const esperan = equipos.length % 2 === 1 ? equipos[equipos.length - 1] : null;
  return { modalidad, modo, mesas, esperan, afuera };
}

export default function Sorteo() {
  const { jugadores, terminadas, yo, faltaMigracion, recargar } = useDatos();
  const nav = useNavigate();
  const [presentes, setPresentes] = useState([]);
  const [modalidad, setModalidad] = useState('2v2');
  const [modo, setModo] = useState('azar');
  const [q, setQ] = useState('');
  const [resultado, setResultado] = useState(null);
  const [msg, setMsg] = useState(null);

  const elo = useMemo(() => Object.fromEntries(tablaJugadores(terminadas, jugadores).map((f) => [f.id, f.elo])), [terminadas, jugadores]);
  const activos = jugadores.filter((j) => j.activo);
  const lista = activos.filter((j) => !q || [j.nombre, j.apodo, j.username].some((x) => x && x.toLowerCase().includes(q.toLowerCase())));
  const tam = tamanoEquipo(modalidad);
  const alcanza = presentes.length >= tam * 2;

  const toggle = (id) => setPresentes((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const hacer = async () => {
    setMsg(null);
    const r = sortear(presentes, modalidad, modo, elo);
    setResultado(r);
    if (faltaMigracion) return;
    try {
      const j = await jornadaDeHoy();
      const { error } = await supabase.rpc('guardar_sorteo', {
        p_jornada: j.id,
        p_sorteo: { ...r, fecha: fechaJornada(), por: yo?.id, creado: new Date().toISOString() },
      });
      if (error) throw error;
      recargar();
    } catch (e) {
      setMsg('Se sorteó, pero no se pudo guardar para el resto: ' + e.message);
    }
  };

  const jugar = (m) => {
    const asientos = [];
    for (let k = 0; k < m.A.length; k++) asientos.push(m.A[k], m.B[k]);
    nav('/nueva', { state: { modalidad: resultado.modalidad, asientos } });
  };

  return (
    <div className="pagina">
      <h1>🎲 Sorteo de la noche</h1>
      <p className="muted chico">Marcá quiénes están. Se sortea una vez y las parejas quedan firmes para toda la noche.</p>

      <Tabs
        opciones={[
          ['2v2', 'Parejas'],
          ['3v3', 'Tríos'],
          ['1v1', 'Mano a mano'],
        ]}
        valor={modalidad}
        onCambio={(m) => {
          setModalidad(m);
          setResultado(null);
        }}
      />
      <Tabs
        opciones={[
          ['azar', '🎲 Al azar'],
          ['equilibrado', '⚖️ Equilibrado'],
        ]}
        valor={modo}
        onCambio={(m) => {
          setModo(m);
          setResultado(null);
        }}
      />
      {modo === 'equilibrado' && <p className="muted chico">Arma equipos parejos según el ranking: no se juntan los dos mejores.</p>}

      {!resultado && (
        <>
          <div className="fila-titulo">
            <h3>¿Quiénes están? ({presentes.length})</h3>
            {presentes.length > 0 && (
              <button className="btn-suave btn" onClick={() => setPresentes([])}>
                Limpiar
              </button>
            )}
          </div>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" />
          <div className="chips-jugadores">
            {lista.map((j) => (
              <button key={j.id} className={`chip-jugador ${presentes.includes(j.id) ? 'sel' : ''}`} onClick={() => toggle(j.id)}>
                <Avatar jugador={j} size={22} /> {nombreCorto(j)}
              </button>
            ))}
          </div>
          <button className="btn btn-primario btn-grande btn-bloque" disabled={!alcanza} onClick={hacer}>
            {alcanza ? '🎲 Sortear' : `Faltan jugadores (mínimo ${tam * 2})`}
          </button>
        </>
      )}

      {resultado && (
        <section>
          {resultado.mesas.map((m, i) => (
            <div key={i} className="tarjeta mesa-sorteo">
              <small className="muted">Mesa {i + 1}</small>
              <div className="ms-equipo eq-A">
                <Equipo ids={m.A} />
              </div>
              <div className="ms-vs">vs</div>
              <div className="ms-equipo eq-B">
                <Equipo ids={m.B} />
              </div>
              <button className="btn btn-primario btn-bloque" onClick={() => jugar(m)}>
                Jugar esta mesa
              </button>
            </div>
          ))}
          {resultado.esperan && (
            <p className="aviso">
              Esperan para la próxima: <Equipo ids={resultado.esperan} />
            </p>
          )}
          {resultado.afuera.length > 0 && (
            <p className="aviso">
              Quedan afuera por número:{' '}
              {resultado.afuera.map((id, i) => (
                <span key={id}>
                  {i > 0 && ', '}
                  <NombreJugador id={id} link={false} />
                </span>
              ))}
            </p>
          )}
          {msg && <p className="aviso">{msg}</p>}
          <div className="fila-botones">
            <button className="btn" onClick={() => setResultado(null)}>
              ↩ Cambiar quiénes están
            </button>
            <button className="btn" onClick={hacer}>
              🎲 Volver a sortear
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
