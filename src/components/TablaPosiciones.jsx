import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, Insignias } from './ui.jsx';
import { nombreCorto } from '../lib/util.js';

// Tabla de posiciones estilo fútbol (tipo Promiedos): todos los jugadores,
// columnas compactas, se ordena tocando el encabezado.
const COLUMNAS = [
  { k: 'elo', t: 'Rk', titulo: 'Ranking (tipo ELO): ganarle a uno de arriba suma más', fuerte: true },
  { k: 'pj', t: 'PJ', titulo: 'Partidos jugados' },
  { k: 'pg', t: 'PG', titulo: 'Partidos ganados' },
  { k: 'pp', t: 'PP', titulo: 'Partidos perdidos' },
  { k: 'pct', t: '%', titulo: 'Porcentaje de partidos ganados' },
  { k: 'picaG', t: 'PicG', titulo: 'Cruces de pica-pica ganados', grupo: 'pica' },
  { k: 'picaP', t: 'PicP', titulo: 'Cruces de pica-pica perdidos', grupo: 'pica' },
  { k: 'puntos', t: 'Pts', titulo: 'Puntos aportados a su equipo' },
  { k: 'anchos', t: '⚔️', titulo: 'Anchos de espada que le salieron' },
  { k: 'leGanoAlAncho', t: '🛡️', titulo: 'Veces que le ganó la mano a uno que tenía el ancho' },
  { k: 'faltas', t: '💥', titulo: 'Faltas Envido ganadas' },
  { k: 'mvps', t: '🏅', titulo: 'Veces MVP asturiano' },
  { k: 'coronas', t: '👑', titulo: 'Veces Rey Pelayo' },
  { k: 'morcillas', t: '🌭', titulo: 'Veces que se comió la morcilla' },
];

export default function TablaPosiciones({ filas }) {
  const [orden, setOrden] = useState({ k: 'elo', asc: false });

  const ordenadas = useMemo(() => {
    const conPJ = filas.filter((f) => f.pj > 0);
    const sinPJ = filas.filter((f) => f.pj === 0);
    const { k, asc } = orden;
    const cmp = (a, b) => (asc ? a[k] - b[k] : b[k] - a[k]) || b.elo - a.elo || b.pg - a.pg;
    return [...[...conPJ].sort(cmp), ...sinPJ.sort((a, b) => nombreCorto(a.jugador).localeCompare(nombreCorto(b.jugador)))];
  }, [filas, orden]);

  const conPJ = ordenadas.filter((f) => f.pj > 0).length;
  const porRanking = orden.k === 'elo' && !orden.asc;
  const zona = (i, f) => {
    if (!porRanking || f.pj === 0) return '';
    if (i === 0) return 'zona-rey';
    if (i <= 2) return 'zona-podio';
    if (conPJ >= 6 && i >= conPJ - 3) return 'zona-morcilla';
    return '';
  };

  const tocar = (k) => setOrden((o) => (o.k === k ? { k, asc: !o.asc } : { k, asc: false }));

  return (
    <>
      <div className="tabla-futbol-marco">
        <table className="tabla-futbol">
          <thead>
            <tr>
              <th className="fija col-pos">#</th>
              <th className="fija col-nombre">Jugador</th>
              {COLUMNAS.map((c) => (
                <th
                  key={c.k}
                  title={c.titulo}
                  className={`${orden.k === c.k ? 'activa' : ''} ${c.grupo ? 'g-' + c.grupo : ''}`}
                  onClick={() => tocar(c.k)}
                  aria-sort={orden.k === c.k ? (orden.asc ? 'ascending' : 'descending') : 'none'}
                >
                  {c.t}
                  {orden.k === c.k && <span className="flechita">{orden.asc ? '▲' : '▼'}</span>}
                </th>
              ))}
              <th title="Últimos 5 partidos (el más reciente a la derecha)">Últimos 5</th>
            </tr>
          </thead>
          <tbody>
            {ordenadas.map((f, i) => (
              <tr key={f.id} className={`${zona(i, f)} ${f.pj === 0 ? 'sin-jugar' : ''}`}>
                <td className="fija col-pos">
                  <span className="pos">{f.pj === 0 ? '–' : i + 1}</span>
                </td>
                <td className="fija col-nombre">
                  <Link to={`/jugador/${f.id}`} className="tf-jugador">
                    <Avatar jugador={f.jugador} size={26} />
                    <span className="tf-nombre">
                      {nombreCorto(f.jugador)}
                      <Insignias id={f.id} />
                    </span>
                  </Link>
                </td>
                {COLUMNAS.map((c) => (
                  <td key={c.k} className={`${c.fuerte ? 'fuerte' : ''} ${orden.k === c.k ? 'activa' : ''} ${c.grupo ? 'g-' + c.grupo : ''}`}>
                    {f[c.k] || (c.k === 'elo' ? f.elo : 0)}
                  </td>
                ))}
                <td>
                  <span className="forma">
                    {f.forma.map((r, k) => (
                      <i key={k} className={r === 'G' ? 'g' : 'p'} title={r === 'G' ? 'Ganó' : 'Perdió'}>
                        {r}
                      </i>
                    ))}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="leyenda-tabla">
        <span>
          <i className="ley zona-rey" /> Puntero
        </span>
        <span>
          <i className="ley zona-podio" /> Podio
        </span>
        {conPJ >= 6 && (
          <span>
            <i className="ley zona-morcilla" /> Zona morcilla
          </span>
        )}
        <span className="muted">Tocá una columna para ordenar · deslizá para ver más</span>
      </div>
      <p className="muted chico">
        Rk: ranking tipo ELO (todos arrancan en 1000) · PJ/PG/PP: partidos jugados, ganados y perdidos · PicG/PicP: cruces de pica-pica ganados y
        perdidos · Pts: puntos aportados · ⚔️ anchos de espada · 🛡️ le ganó al ancho · 💥 Faltas Envido ganadas · 🏅 MVPs · 👑 Rey Pelayo · 🌭
        morcillas.
      </p>
    </>
  );
}
