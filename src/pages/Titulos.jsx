import { useDatos } from '../lib/store.jsx';
import { titulos } from '../lib/stats.js';
import { timberoYFundido } from '../lib/timba.js';
import { Equipo, NombreJugador } from '../components/ui.jsx';

function Titulo({ icono, nombre, desc, children }) {
  return (
    <div className="tarjeta titulo">
      <span className="titulo-icono">{icono}</span>
      <div>
        <b>{nombre}</b>
        <small className="muted">{desc}</small>
        <div>{children || <span className="muted">Vacante</span>}</div>
      </div>
    </div>
  );
}

export default function Titulos() {
  const { terminadas } = useDatos();
  const t = titulos(terminadas);
  const mes = new Date().toLocaleDateString('es-AR', { month: 'long' });
  return (
    <div className="pagina">
      <h1>Títulos</h1>
      <p className="muted chico">Se calculan solos con lo que se juega. El del mes se renueva cada mes; el resto, cada año.</p>
      <Titulo icono="⭐" nombre={`Jugador del mes (${mes})`} desc="Más partidas ganadas este mes">
        {t.jugadorDelMes && (
          <>
            <NombreJugador id={t.jugadorDelMes.id} avatar /> <small>· {t.jugadorDelMes.pg} ganadas</small>
          </>
        )}
      </Titulo>
      <Titulo icono="🪦" nombre="La pareja maldita" desc="La pareja que más pierde junta (mínimo 3 partidas)">
        {t.parejaMaldita && (
          <>
            <Equipo ids={t.parejaMaldita.ids} /> <small>· {t.parejaMaldita.pp} derrotas</small>
          </>
        )}
      </Titulo>
      <Titulo icono="⚔️" nombre="El bendecido" desc="El que más anchos de espada recibió en el año">
        {t.bendecido && (
          <>
            <NombreJugador id={t.bendecido.id} avatar /> <small>· {t.bendecido.anchos}</small>
          </>
        )}
      </Titulo>
      <Titulo icono="💥" nombre="Asesino de la falta" desc="El que más Faltas Envido ganó en el año">
        {t.asesinoFalta && (
          <>
            <NombreJugador id={t.asesinoFalta.id} avatar /> <small>· {t.asesinoFalta.faltas}</small>
          </>
        )}
      </Titulo>
      <Titulo icono="🗑️" nombre="El que tira el ancho a la basura" desc="Tenía el ancho y perdió la mano más veces">
        {t.tiraAncho && (
          <>
            <NombreJugador id={t.tiraAncho.id} avatar /> <small>· {t.tiraAncho.anchosPerdidos}</small>
          </>
        )}
      </Titulo>
      <Titulo icono="🛡️" nombre="Matador de anchos" desc="El que más veces le ganó la mano a uno que tenía el ancho">
        {t.matadorAnchos && (
          <>
            <NombreJugador id={t.matadorAnchos.id} avatar /> <small>· {t.matadorAnchos.leGanoAlAncho}</small>
          </>
        )}
      </Titulo>
      <Titulo icono="🏅" nombre="Máquina de MVPs" desc="Más veces MVP asturiano en el año">
        {t.maquinaMvp && (
          <>
            <NombreJugador id={t.maquinaMvp.id} avatar /> <small>· {t.maquinaMvp.mvps}</small>
          </>
        )}
      </Titulo>
    </div>
  );
}

// Tira compacta con los títulos de este momento (va arriba de las tablas).
export function TitulosDelMomento() {
  const { terminadas, movimientos = [] } = useDatos();
  const t = titulos(terminadas);
  const anio = new Date().getFullYear();
  const { timbero, fundido } = timberoYFundido(movimientos, (m) => new Date(m.created_at).getFullYear() === anio);
  const items = [
    ['⭐', 'Jugador del mes', t.jugadorDelMes && [t.jugadorDelMes.id]],
    ['🎰', 'El Timbero', timbero && [timbero.id]],
    ['💸', 'El Fundido', fundido && [fundido.id]],
    ['🪦', 'Pareja maldita', t.parejaMaldita && t.parejaMaldita.ids],
    ['⚔️', 'El bendecido', t.bendecido && [t.bendecido.id]],
    ['💥', 'Asesino de la falta', t.asesinoFalta && [t.asesinoFalta.id]],
    ['🛡️', 'Matador de anchos', t.matadorAnchos && [t.matadorAnchos.id]],
    ['🏅', 'Máquina de MVPs', t.maquinaMvp && [t.maquinaMvp.id]],
    ['🗑️', 'Tira el ancho', t.tiraAncho && [t.tiraAncho.id]],
  ].filter((x) => x[2]);
  if (!items.length) return null;
  return (
    <div className="titulos-tira">
      {items.map(([ic, nombre, ids]) => (
        <div key={nombre} className="titulo-chip">
          <span className="tc-icono">{ic}</span>
          <small>{nombre}</small>
          <Equipo ids={ids} />
        </div>
      ))}
    </div>
  );
}
