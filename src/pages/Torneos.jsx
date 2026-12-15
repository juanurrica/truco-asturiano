import { Link } from 'react-router-dom';
import { useDatos } from '../lib/store.jsx';
import { Equipo, Vacio } from '../components/ui.jsx';
import { fechaLinda, MODALIDADES } from '../lib/util.js';

export const FORMATOS = { eliminacion: 'Eliminación directa', grupos: 'Grupos + eliminación', liga: 'Todos contra todos' };

export default function Torneos() {
  const { torneos, torneoEquipos } = useDatos();
  const enCurso = torneos.filter((t) => t.estado === 'en_curso');
  const terminados = torneos.filter((t) => t.estado === 'terminado');
  const eq = (id) => torneoEquipos.find((e) => e.id === id);

  return (
    <div className="pagina">
      <div className="fila-titulo">
        <h1>Torneos</h1>
        <Link to="/torneos/nuevo" className="btn btn-primario">
          + Nuevo
        </Link>
      </div>

      <h2>En curso</h2>
      {!enCurso.length && <Vacio>No hay torneos en curso.</Vacio>}
      {enCurso.map((t) => (
        <Link key={t.id} to={`/torneo/${t.id}`} className="tarjeta">
          <b>🏆 {t.nombre}</b>
          <small className="muted">
            {MODALIDADES[t.modalidad]} · {FORMATOS[t.formato]} · a {t.puntos_objetivo}
          </small>
        </Link>
      ))}

      <h2>🏛️ Salón de la fama</h2>
      {!terminados.length && <Vacio>Todavía no hay campeones.</Vacio>}
      {terminados.map((t) => (
        <Link key={t.id} to={`/torneo/${t.id}`} className="tarjeta salon">
          {t.foto_url && <img src={t.foto_url} alt="" className="salon-foto" />}
          <div>
            <b>{t.nombre}</b>
            <small className="muted">{fechaLinda(t.created_at)}</small>
            <p>
              🥇 {eq(t.campeon_equipo_id)?.nombre}: <Equipo ids={t.campeon_jugadores || []} />
            </p>
            {t.subcampeon_equipo_id && eq(t.subcampeon_equipo_id) && (
              <p className="chico">
                🥈 {eq(t.subcampeon_equipo_id).nombre}: <Equipo ids={eq(t.subcampeon_equipo_id).jugadores} />
              </p>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
