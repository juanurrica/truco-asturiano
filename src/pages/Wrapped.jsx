import { useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useDatos } from '../lib/store.jsx';
import { wrapped, wrappedJugador } from '../lib/stats.js';
import { Avatar, Equipo, Escudo, NombreJugador } from '../components/ui.jsx';
import { compartirImagen, nombreCorto } from '../lib/util.js';

function Slide({ titulo, children }) {
  return (
    <div className="wr-slide">
      <small>{titulo}</small>
      <div>{children}</div>
    </div>
  );
}

export default function Wrapped() {
  const { anio: a } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const anio = Number(a) || new Date().getFullYear();
  const jid = qs.get('j');
  const { partidas, jugadores, cerradas, jugadorPorId, yo } = useDatos();
  const ref = useRef(null);
  const g = wrapped(partidas, jugadores, anio, cerradas);
  const objetivo = jid || yo?.id;
  const w = objetivo ? wrappedJugador(partidas, objetivo, anio, cerradas) : null;
  const j = jugadorPorId[objetivo];

  return (
    <div className="pagina">
      <div className="fila-titulo">
        <h1>🎁 El año en el truco</h1>
        <select value={anio} onChange={(e) => nav(`/wrapped/${e.target.value}${jid ? `?j=${jid}` : ''}`)}>
          {[0, 1, 2, 3].map((d) => (
            <option key={d} value={new Date().getFullYear() - d}>
              {new Date().getFullYear() - d}
            </option>
          ))}
        </select>
      </div>

      {w && j && (
        <>
          <div ref={ref} className="wrapped">
            <div className="wr-cab">
              <Escudo size={36} />
              <b>Truco Asturiano · {anio}</b>
            </div>
            <div className="centrado">
              <Avatar jugador={j} size={90} />
              <h2>{nombreCorto(j)}</h2>
            </div>
            <div className="wr-grid">
              <Slide titulo="Partidas">{w.pj}</Slide>
              <Slide titulo="Ganadas">
                {w.pg} ({w.pct}%)
              </Slide>
              <Slide titulo="Puntos aportados">{w.puntos}</Slide>
              <Slide titulo="🏅 MVPs">{w.mvps}</Slide>
              <Slide titulo="⚔️ Anchos">{w.anchos}</Slide>
              <Slide titulo="💥 Faltas">{w.faltas}</Slide>
              <Slide titulo="👑 Coronas">{w.coronas}</Slide>
              <Slide titulo="🌭 Morcillas">{w.morcillas}</Slide>
            </div>
            <div className="wr-lista">
              {w.mejorCompanero && (
                <p>
                  🤝 Mejor socio: <NombreJugador id={w.mejorCompanero.id} link={false} /> ({w.mejorCompanero.pct}%)
                </p>
              )}
              {w.verdugo && (
                <p>
                  🪓 Su verdugo: <NombreJugador id={w.verdugo.id} link={false} />
                </p>
              )}
              {w.papaDe?.length > 0 && (
                <p>
                  👨‍👦 Papá de:{' '}
                  {w.papaDe.map((r, i) => (
                    <span key={r.id}>
                      {i > 0 && ', '}
                      <NombreJugador id={r.id} link={false} />
                    </span>
                  ))}
                </p>
              )}
              {w.picaPapaDe?.length > 0 && (
                <p>
                  👨‍👦 Papá en el pica-pica de:{' '}
                  {w.picaPapaDe.map((r, i) => (
                    <span key={r.id}>
                      {i > 0 && ', '}
                      <NombreJugador id={r.id} link={false} />
                    </span>
                  ))}
                </p>
              )}
              {w.picaHijoDe?.length > 0 && (
                <p>
                  👶 Hijo en el pica-pica de:{' '}
                  {w.picaHijoDe.map((r, i) => (
                    <span key={r.id}>
                      {i > 0 && ', '}
                      <NombreJugador id={r.id} link={false} />
                    </span>
                  ))}
                </p>
              )}
            </div>
          </div>
          <button className="btn btn-primario btn-bloque" onClick={() => compartirImagen(ref.current, `wrapped-${anio}-${j.username}`)}>
            📤 Compartir mi año
          </button>
        </>
      )}

      <section className="wrapped grupo">
        <h2>El grupo en {anio}</h2>
        <div className="wr-grid">
          <Slide titulo="Partidas jugadas">{g.partidas}</Slide>
          <Slide titulo="Jugadores">{g.jugadoresActivos}</Slide>
          <Slide titulo="Puntos anotados">{g.puntosTotales}</Slide>
        </div>
        <div className="wr-lista">
          {g.campeonAnual && (
            <p>
              🏆 Campeón del año (ranking): <NombreJugador id={g.campeonAnual.id} />
            </p>
          )}
          {g.masGanadas && (
            <p>
              🥇 Más ganadas: <NombreJugador id={g.masGanadas.id} /> ({g.masGanadas.pg})
            </p>
          )}
          {g.masJugadas && (
            <p>
              🃏 El que más jugó: <NombreJugador id={g.masJugadas.id} /> ({g.masJugadas.pj})
            </p>
          )}
          {g.masAnchos?.anchos > 0 && (
            <p>
              ⚔️ El bendecido: <NombreJugador id={g.masAnchos.id} /> ({g.masAnchos.anchos})
            </p>
          )}
          {g.masMvps?.mvps > 0 && (
            <p>
              🏅 Máquina de MVPs: <NombreJugador id={g.masMvps.id} /> ({g.masMvps.mvps})
            </p>
          )}
          {g.maxTantos && (
            <p>
              🎯 Envido más alto: <NombreJugador id={g.maxTantos.id} /> ({g.maxTantos.t})
            </p>
          )}
          {g.masCoronas && (
            <p>
              👑 Más coronas: <NombreJugador id={g.masCoronas[0]} /> ({g.masCoronas[1]})
            </p>
          )}
          {g.masMorcillas && (
            <p>
              🌭 Más morcillas: <NombreJugador id={g.masMorcillas[0]} /> ({g.masMorcillas[1]})
            </p>
          )}
          {g.parejaDelAnio && (
            <p>
              💞 Pareja del año: <Equipo ids={g.parejaDelAnio.ids} /> ({g.parejaDelAnio.pct}%)
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
