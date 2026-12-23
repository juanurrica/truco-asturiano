import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDatos } from '../lib/store.jsx';
import { records, terminadas } from '../lib/stats.js';
import { batacazos } from '../lib/timba.js';
import { fechaLinda } from '../lib/util.js';
import { Equipo } from './ui.jsx';
import { ModalCompartir } from './Compartir.jsx';

export default function Records({ anio }) {
  const { partidas, resultadosJornadas, apuestas = [], movimientos = [] } = useDatos();
  const [compartir, setCompartir] = useState(null);
  const lista = useMemo(() => {
    const ps = terminadas(partidas, { anio: anio || null });
    const rj = anio ? resultadosJornadas.filter((r) => new Date(r.jornada.fecha + 'T12:00:00').getFullYear() === Number(anio)) : resultadosJornadas;
    const bat = batacazos(apuestas.filter((a) => a.partida_id), movimientos).filter((b) => !anio || new Date(b.created_at).getFullYear() === Number(anio));
    return records(ps, { resultadosJ: rj, batacazosLista: bat });
  }, [partidas, resultadosJornadas, apuestas, movimientos, anio]);

  return (
    <section>
      <p className="muted chico">{anio ? `Los récords de ${anio}.` : 'Los récords de todos los tiempos.'} En los empates, el récord es del primero que lo logró.</p>
      <div className="lista-records">
        {lista.map((r) => (
          <div key={r.id} className={`tarjeta record ${r.valor ? '' : 'vacante'}`}>
            <span className="record-icono">{r.icono}</span>
            <div className="crece">
              <small className="muted">{r.titulo}</small>
              <b className="record-valor">{r.valor ? (r.id === 'batacazo' ? `x${String(r.valor).replace('.', ',')}` : r.texto) : 'Vacante'}</b>
              {r.valor > 0 && (
                <div className="chico">
                  <Equipo ids={r.ids} />
                  {r.extra && <span className="muted"> · {r.extra}</span>}
                  {r.fecha && <span className="muted"> · {fechaLinda(r.fecha)}</span>}
                </div>
              )}
            </div>
            {r.valor > 0 && (
              <div className="record-acciones">
                {r.partida_id && (
                  <Link to={`/partida/${r.partida_id}`} className="link-chico">
                    Ver
                  </Link>
                )}
                <button
                  className="btn-icono chico"
                  aria-label="Compartir"
                  onClick={() =>
                    setCompartir({
                      icono: r.icono,
                      titulo: `¡Récord! ${r.titulo}`,
                      ids: r.ids,
                      texto: r.id === 'batacazo' ? `Cobró ${String(r.valor).replace('.', ',')} veces lo apostado (${r.extra})` : r.texto,
                      pie: r.fecha ? fechaLinda(r.fecha) : '',
                      nombre: `record-${r.id}`,
                    })
                  }
                >
                  📤
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {compartir && <ModalCompartir {...compartir} onCerrar={() => setCompartir(null)} />}
    </section>
  );
}
