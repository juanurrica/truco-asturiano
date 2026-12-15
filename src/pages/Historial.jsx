import { useState } from 'react';
import { useDatos } from '../lib/store.jsx';
import Feed from '../components/Feed.jsx';
import { Tabs } from '../components/ui.jsx';

export default function Historial() {
  const { jugadores } = useDatos();
  const [mod, setMod] = useState('');
  const [jug, setJug] = useState('');
  return (
    <div className="pagina">
      <h1>Historial de partidas</h1>
      <Tabs
        opciones={[
          ['', 'Todas'],
          ['1v1', '1 vs 1'],
          ['2v2', 'Parejas'],
          ['3v3', 'Tríos'],
        ]}
        valor={mod}
        onCambio={setMod}
      />
      <select value={jug} onChange={(e) => setJug(e.target.value)}>
        <option value="">Todos los jugadores</option>
        {jugadores.map((j) => (
          <option key={j.id} value={j.id}>
            {j.apodo || j.nombre}
          </option>
        ))}
      </select>
      <Feed limite={500} filtro={(p) => (!mod || p.modalidad === mod) && (!jug || p.asientos.includes(jug))} />
    </div>
  );
}
