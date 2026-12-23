import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Records from '../components/Records.jsx';
import Timba from '../components/Timba.jsx';
import { TitulosDelMomento } from './Titulos.jsx';
import { useDatos } from '../lib/store.jsx';
import { terminadas, tablaJugadores, tablaCombinaciones, rankingPica, contarTitulosJornada, anioDe, tablaCompleta } from '../lib/stats.js';
import TablaPosiciones from '../components/TablaPosiciones.jsx';
import { Equipo, NombreJugador, Tabs, Vacio } from '../components/ui.jsx';

export function SelectorPeriodo({ valor, onCambio, partidas }) {
  const anios = [...new Set(partidas.map(anioDe))].sort((a, b) => b - a);
  const actual = new Date().getFullYear();
  if (!anios.includes(actual)) anios.unshift(actual);
  return (
    <select value={valor} onChange={(e) => onCambio(e.target.value)} className="select-periodo">
      {anios.map((a) => (
        <option key={a} value={a}>
          Tabla anual {a}
        </option>
      ))}
      <option value="">Tabla histórica (total)</option>
    </select>
  );
}

function Ranking({ filas, columnas, vacio = 'Todavía no hay datos.' }) {
  if (!filas.length) return <Vacio>{vacio}</Vacio>;
  return (
    <div className="tabla-scroll">
      <table className="tabla">
        <thead>
          <tr>
            <th>#</th>
            {columnas.map((c) => (
              <th key={c.t} title={c.title}>
                {c.t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={f.key || f.id || i} className={i < 3 ? `podio-${i + 1}` : ''}>
              <td>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</td>
              {columnas.map((c) => (
                <td key={c.t}>{c.v(f)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Tablas() {
  const { partidas, jugadores, cerradas } = useDatos();
  const [qs, setQs] = useSearchParams();
  const seccion = qs.get('ver') || 'posiciones';
  const [anio, setAnio] = useState(String(new Date().getFullYear()));
  const [tab, setTab] = useState('jugadores');
  const [mod, setMod] = useState('');

  const base = useMemo(() => terminadas(partidas, { anio: anio || null }), [partidas, anio]);
  const conMod = useMemo(() => (mod ? base.filter((p) => p.modalidad === mod) : base), [base, mod]);
  const tabla = useMemo(() => tablaJugadores(conMod, jugadores), [conMod, jugadores]);
  const { reyes, morcillas } = useMemo(() => contarTitulosJornada(cerradas, anio || null), [cerradas, anio]);
  const cerradasPeriodo = useMemo(
    () => (anio ? cerradas.filter((r) => new Date(r.jornada.fecha + 'T12:00:00').getFullYear() === Number(anio)) : cerradas),
    [cerradas, anio]
  );
  const completa = useMemo(() => tablaCompleta(conMod, jugadores, cerradasPeriodo), [conMod, jugadores, cerradasPeriodo]);

  const jug = (f) => <NombreJugador id={f.id} avatar size={24} />;

  return (
    <div className="pagina">
      <h1>Tablas</h1>
      <div className="tabs secciones">
        {[
          ['posiciones', '📊 Posiciones'],
          ['records', '🏅 Récords'],
          ['timba', '🎰 Timba'],
        ].map(([v, l]) => (
          <button key={v} className={seccion === v ? 'activo' : ''} onClick={() => setQs(v === 'posiciones' ? {} : { ver: v }, { replace: true })}>
            {l}
          </button>
        ))}
      </div>
      <SelectorPeriodo valor={anio} onCambio={setAnio} partidas={partidas.filter((p) => p.estado === 'terminada')} />
      {seccion === 'records' && <Records anio={anio} />}
      {seccion === 'timba' && <Timba anio={anio} />}
      {seccion === 'posiciones' && (
      <>
      <TitulosDelMomento />
      <div className="tabs-scroll">
        <Tabs
          opciones={[
            ['jugadores', 'Posiciones'],
            ['parejas', 'Parejas'],
            ['trios', 'Tríos'],
            ['pica', 'Pica-pica'],
            ['mvp', 'MVP'],
            ['pelayo', '👑 / 🌭'],
            ['momentos', 'Momentos'],
          ]}
          valor={tab}
          onCambio={setTab}
        />
      </div>

      {tab === 'jugadores' && (
        <>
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
          <TablaPosiciones filas={completa} />
        </>
      )}

      {tab === 'parejas' && (
        <Ranking
          filas={tablaCombinaciones(base, 2)}
          columnas={[
            { t: 'Pareja', v: (f) => <Equipo ids={f.ids} /> },
            { t: 'PJ', v: (f) => f.pj },
            { t: 'PG', v: (f) => f.pg },
            { t: '%', v: (f) => `${f.pct}%` },
          ]}
        />
      )}

      {tab === 'trios' && (
        <Ranking
          filas={tablaCombinaciones(base, 3)}
          columnas={[
            { t: 'Trío', v: (f) => <Equipo ids={f.ids} sep=", " /> },
            { t: 'PJ', v: (f) => f.pj },
            { t: 'PG', v: (f) => f.pg },
            { t: '%', v: (f) => `${f.pct}%` },
          ]}
        />
      )}

      {tab === 'pica' && (
        <Ranking
          filas={rankingPica(base)}
          vacio="Todavía no se jugó pica-pica."
          columnas={[
            { t: 'Jugador', v: jug },
            { t: 'Cruces', v: (f) => f.jugadas },
            { t: 'Ganados', v: (f) => f.ganadas },
            { t: '%', v: (f) => `${f.pct}%` },
            { t: 'Pts', v: (f) => f.puntos, title: 'Puntos sacados en pica-pica' },
          ]}
        />
      )}

      {tab === 'mvp' && (
        <>
          <h3>🏅 MVPs asturianos</h3>
          <Ranking
            filas={[...tabla].filter((f) => f.mvps > 0).sort((a, b) => b.mvps - a.mvps)}
            columnas={[
              { t: 'Jugador', v: jug },
              { t: 'MVPs', v: (f) => <b>{f.mvps}</b> },
              { t: 'PJ', v: (f) => f.pj },
            ]}
          />
          <h3>💪 Puntos aportados</h3>
          <Ranking
            filas={[...tabla].sort((a, b) => b.puntos - a.puntos)}
            columnas={[
              { t: 'Jugador', v: jug },
              { t: 'Puntos', v: (f) => <b>{f.puntos}</b> },
              { t: 'Por partida', v: (f) => (f.pj ? (f.puntos / f.pj).toFixed(1) : 0) },
            ]}
          />
        </>
      )}

      {tab === 'pelayo' && (
        <>
          <h3>👑 Reyes Pelayo</h3>
          <Ranking
            filas={Object.entries(reyes)
              .map(([id, n]) => ({ id, n }))
              .sort((a, b) => b.n - a.n)}
            vacio="Todavía no hay coronas."
            columnas={[
              { t: 'Jugador', v: jug },
              { t: 'Coronas', v: (f) => <b>{f.n}</b> },
            ]}
          />
          <h3>🌭 Morcillas</h3>
          <Ranking
            filas={Object.entries(morcillas)
              .map(([id, n]) => ({ id, n }))
              .sort((a, b) => b.n - a.n)}
            vacio="Nadie se comió la morcilla todavía."
            columnas={[
              { t: 'Jugador', v: jug },
              { t: 'Morcillas', v: (f) => <b>{f.n}</b> },
            ]}
          />
        </>
      )}

      {tab === 'momentos' && (
        <>
          <h3>⚔️ El bendecido (anchos de espada)</h3>
          <Ranking
            filas={[...tabla].filter((f) => f.anchos).sort((a, b) => b.anchos - a.anchos)}
            columnas={[
              { t: 'Jugador', v: jug },
              { t: 'Anchos', v: (f) => <b>{f.anchos}</b> },
            ]}
          />
          <h3>💥 Asesino de la falta</h3>
          <Ranking
            filas={[...tabla].filter((f) => f.faltas).sort((a, b) => b.faltas - a.faltas)}
            columnas={[
              { t: 'Jugador', v: jug },
              { t: 'Faltas ganadas', v: (f) => <b>{f.faltas}</b> },
            ]}
          />
          <h3>🛡️ Matador de anchos (le ganó la mano al que tenía el ancho)</h3>
          <Ranking
            filas={[...tabla].filter((f) => f.leGanoAlAncho).sort((a, b) => b.leGanoAlAncho - a.leGanoAlAncho)}
            columnas={[
              { t: 'Jugador', v: jug },
              { t: 'Veces', v: (f) => <b>{f.leGanoAlAncho}</b> },
            ]}
          />
          <h3>🗑️ El que tira el ancho a la basura</h3>
          <Ranking
            filas={[...tabla].filter((f) => f.anchosPerdidos).sort((a, b) => b.anchosPerdidos - a.anchosPerdidos)}
            columnas={[
              { t: 'Jugador', v: jug },
              { t: 'Desperdiciados', v: (f) => <b>{f.anchosPerdidos}</b> },
            ]}
          />
        </>
      )}
      </>
      )}
    </div>
  );
}
