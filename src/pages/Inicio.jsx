import { Link } from 'react-router-dom';
import { useDatos } from '../lib/store.jsx';
import { Escudo, Equipo, NombreJugador } from '../components/ui.jsx';
import { MesaIlustrada } from '../components/Ilustraciones.jsx';
import { toque } from '../lib/huevos.js';
import { NovedadesHuevos } from '../components/Huevos.jsx';
import Feed from '../components/Feed.jsx';
import { equiposDesdeAsientos } from '../lib/engine.js';
import { fechaLinda, MODALIDADES, nombreCorto } from '../lib/util.js';
import { titulos } from '../lib/stats.js';

export default function Inicio() {
  const { yo, enJuego, cerradas, terminadas, deudas } = useDatos();
  const ultima = cerradas[cerradas.length - 1];
  const t = titulos(terminadas);
  const deudasPend = deudas.filter((d) => !d.pagada).length;

  return (
    <div className="pagina">
      <header className="hero">
        <div className="hero-texto">
          <span className="escudo-toque" onClick={() => toque('cruz')}>
            <Escudo size={40} />
          </span>
          <div>
            <h1 className="titulo-club">Truco Asturiano</h1>
            <p>Hola, {nombreCorto(yo)}. ¿Se arma una?</p>
          </div>
        </div>
        <MesaIlustrada />
        <Link to="/nueva" className="btn btn-primario btn-grande btn-bloque">
          Nueva partida
        </Link>
      </header>

      {enJuego.length > 0 && (
        <section>
          <h2>🔴 En juego ahora</h2>
          {enJuego.map((p) => {
            const e = equiposDesdeAsientos(p.asientos);
            return (
              <Link key={p.id} to={`/partida/${p.id}`} className="tarjeta tarjeta-vivo">
                <span className="chip chip-vivo">En vivo</span> <span className="chip">{MODALIDADES[p.modalidad]}</span>
                {!p.apuestas_cerradas && p.apuestas_cerradas !== undefined && <span className="chip chip-oro">🎰 apuestas abiertas</span>}
                <div>
                  <Equipo ids={e.A} /> <span className="muted">vs</span> <Equipo ids={e.B} />
                </div>
                <small className="muted">
                  Anota: <NombreJugador id={p.anotador_id} link={false} />
                </small>
              </Link>
            );
          })}
        </section>
      )}

      {ultima && (
        <section className="podio-jornada">
          <Link to="/jornadas" className="tarjeta tarjeta-rey">
            <span className="corona">👑</span>
            <small>Rey Pelayo · {fechaLinda(ultima.jornada.fecha)}</small>
            {ultima.rey ? <NombreJugador id={ultima.rey} avatar link={false} size={40} /> : <span className="muted">—</span>}
          </Link>
          <Link to="/jornadas" className="tarjeta tarjeta-morcilla">
            <span className="corona">🌭</span>
            <small>Se comió toda la morcilla</small>
            {ultima.morcilla ? <NombreJugador id={ultima.morcilla} avatar link={false} size={40} /> : <span className="muted">—</span>}
          </Link>
        </section>
      )}

      {(t.jugadorDelMes || deudasPend > 0) && (
        <section className="fila-chips">
          {t.jugadorDelMes && (
            <Link to="/tablas" className="tarjeta mini">
              ⭐ Jugador del mes: <NombreJugador id={t.jugadorDelMes.id} link={false} />
            </Link>
          )}
          {deudasPend > 0 && (
            <Link to="/deudas" className="tarjeta mini">
              💸 {deudasPend} deuda{deudasPend > 1 ? 's' : ''} pendiente{deudasPend > 1 ? 's' : ''}
            </Link>
          )}
        </section>
      )}

      <section>
        <div className="fila-titulo">
          <h2>Últimas partidas</h2>
          <Link to="/historial" className="link-chico">
            Ver todas
          </Link>
        </div>
        <NovedadesHuevos />
        <Feed limite={15} />
      </section>
    </div>
  );
}
