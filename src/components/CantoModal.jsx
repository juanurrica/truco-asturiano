import { useState } from 'react';
import { Modal, NombreJugador, Equipo } from './ui.jsx';
import { equiposDesdeAsientos, puntosEnvido, puntosTruco } from '../lib/engine.js';

const TITULOS = {
  envido: 'Envido',
  truco: 'Truco',
  simple: 'Mano sin truco / al mazo',
  ancho_espada: '⚔️ ¡Le salió el ancho de espada!',
  ancho_perdido: '🛡️ Le ganaron al ancho de espada',
};

function BotonEquipo({ eq, ids, onClick }) {
  return (
    <button className={`btn btn-equipo eq-${eq}`} onClick={onClick}>
      <small>Equipo {eq}</small>
      <Equipo ids={ids} />
    </button>
  );
}

function ElegirJugador({ ids, titulo, onElegir, onSaltar }) {
  return (
    <div>
      <p className="paso">{titulo}</p>
      <div className="grilla-jugadores">
        {ids.map((id) => (
          <button key={id} className="btn btn-jugador" onClick={() => onElegir(id)}>
            <NombreJugador id={id} avatar link={false} size={40} />
          </button>
        ))}
      </div>
      {onSaltar && (
        <button className="btn btn-bloque btn-suave" onClick={onSaltar}>
          No sé / saltear
        </button>
      )}
    </div>
  );
}

function Tantos({ onElegir }) {
  const [otro, setOtro] = useState('');
  const rapidos = [33, 32, 31, 30, 29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 7, 6, 5, 4, 3, 2, 1, 0];
  return (
    <div>
      <p className="paso">¿Con cuántos tantos ganó?</p>
      <div className="grilla-numeros">
        {rapidos.map((n) => (
          <button key={n} className="btn btn-num" onClick={() => onElegir(n)}>
            {n}
          </button>
        ))}
      </div>
      <div className="fila">
        <input inputMode="numeric" value={otro} onChange={(e) => setOtro(e.target.value.replace(/\D/g, ''))} placeholder="Otro" />
        <button className="btn" onClick={() => otro !== '' && onElegir(Number(otro))}>
          OK
        </button>
        <button className="btn btn-suave" onClick={() => onElegir(null)}>
          Saltear
        </button>
      </div>
    </div>
  );
}

/**
 * Asistente de pocos toques para registrar un canto.
 * Reglas: si no se quiere, solo se suman los puntos al equipo. Si se quiere,
 * se marca qué jugador ganó (en pica-pica se deduce solo por el cruce).
 */
export default function CantoModal({ tipo, cruce, mano, partida, estado, onConfirmar, onCerrar }) {
  const equipos = equiposDesdeAsientos(partida.asientos);
  const cruceInfo = cruce != null && mano?.cruces ? mano.cruces[cruce] : null;
  const idsEq = (eq) => (cruceInfo ? [cruceInfo[eq]] : equipos[eq]);
  const participantes = cruceInfo ? [cruceInfo.A, cruceInfo.B] : partida.asientos;
  const rivalesDe = (id) => {
    const eq = equipos.A.includes(id) ? 'B' : 'A';
    return cruceInfo ? [cruceInfo[eq]] : equipos[eq];
  };

  const [cadena, setCadena] = useState([]);
  const [nivel, setNivel] = useState(1);
  const [querido, setQuerido] = useState(null);
  const [equipo, setEquipo] = useState(null);
  const [jugador, setJugador] = useState(null);
  const [paso, setPaso] = useState(tipo === 'simple' ? 'equipo' : tipo.startsWith('ancho') ? 'jugador_momento' : 'canto');

  const base = { ...(cruce != null ? { cruce } : {}) };
  const fin = (payload) => onConfirmar({ ...base, ...payload });

  const elegirEquipo = (eq) => {
    setEquipo(eq);
    if (tipo === 'simple') return fin({ equipo: eq });
    if (!querido) {
      if (tipo === 'envido') return fin({ cadena, querido: false, equipo: eq });
      if (tipo === 'truco') return fin({ nivel, querido: false, equipo: eq });
    }
    if (cruceInfo) {
      if (tipo === 'envido') return setPaso('tantos');
      if (tipo === 'truco') return fin({ nivel, querido: true, equipo: eq });
    }
    setPaso('jugador');
  };

  const elegirJugador = (id) => {
    setJugador(id);
    if (tipo === 'envido') return setPaso('tantos');
    if (tipo === 'truco') return fin({ nivel, querido: true, equipo, jugador: id });
  };

  const puntosPrevia = (eq) => {
    if (tipo === 'envido') return puntosEnvido(cadena, querido, estado.puntos, partida.puntos_objetivo, cruce != null);
    if (tipo === 'truco') return puntosTruco(nivel, querido);
    return 1;
  };

  const puedeE = cadena.length === 0 || (cadena.length === 1 && cadena[0] === 'E');
  const puedeR = !cadena.includes('R') && !cadena.includes('F');
  const puedeF = !cadena.includes('F');
  const NOMBRE = { E: 'Envido', R: 'Real Envido', F: 'Falta Envido' };

  return (
    <Modal titulo={`${TITULOS[tipo]}${cruceInfo ? ` · Cruce ${cruce + 1}` : ''}`} onCerrar={onCerrar}>
      {paso === 'canto' && tipo === 'envido' && (
        <div>
          <p className="paso">¿Qué se cantó? (en orden)</p>
          <div className="cadena">{cadena.length ? cadena.map((c, i) => <span key={i} className="chip">{NOMBRE[c]}</span>) : <span className="muted">—</span>}</div>
          <div className="fila-botones">
            <button className="btn" disabled={!puedeE} onClick={() => setCadena([...cadena, 'E'])}>
              + Envido
            </button>
            <button className="btn" disabled={!puedeR} onClick={() => setCadena([...cadena, 'R'])}>
              + Real
            </button>
            <button className="btn" disabled={!puedeF} onClick={() => setCadena([...cadena, 'F'])}>
              + Falta
            </button>
            {cadena.length > 0 && (
              <button className="btn btn-suave" onClick={() => setCadena(cadena.slice(0, -1))}>
                ↩
              </button>
            )}
          </div>
          <div className="fila-botones grande">
            <button className="btn btn-si" disabled={!cadena.length} onClick={() => { setQuerido(true); setPaso('equipo'); }}>
              Quisieron
            </button>
            <button className="btn btn-no" disabled={!cadena.length} onClick={() => { setQuerido(false); setPaso('equipo'); }}>
              No quisieron
            </button>
          </div>
        </div>
      )}

      {paso === 'canto' && tipo === 'truco' && (
        <div>
          <p className="paso">¿Hasta dónde llegó?</p>
          <div className="fila-botones">
            {[
              [1, 'Truco'],
              [2, 'Retruco'],
              [3, 'Vale Cuatro'],
            ].map(([n, l]) => (
              <button key={n} className={`btn ${nivel === n ? 'btn-primario' : ''}`} onClick={() => setNivel(n)}>
                {l}
              </button>
            ))}
          </div>
          <div className="fila-botones grande">
            <button className="btn btn-si" onClick={() => { setQuerido(true); setPaso('equipo'); }}>
              Quisieron
            </button>
            <button className="btn btn-no" onClick={() => { setQuerido(false); setPaso('equipo'); }}>
              No quisieron
            </button>
          </div>
        </div>
      )}

      {paso === 'equipo' && (
        <div>
          <p className="paso">¿Para quién son los puntos?</p>
          <div className="fila-botones grande">
            {['A', 'B'].map((eq) => (
              <div key={eq} className="col">
                <BotonEquipo eq={eq} ids={idsEq(eq)} onClick={() => elegirEquipo(eq)} />
                <small className="muted">+{puntosPrevia(eq)}</small>
              </div>
            ))}
          </div>
        </div>
      )}

      {paso === 'jugador' && (
        <ElegirJugador
          ids={idsEq(equipo)}
          titulo={tipo === 'truco' ? '¿Quién tiró la carta que ganó la mano?' : '¿Quién ganó el envido?'}
          onElegir={elegirJugador}
          onSaltar={() => {
            if (tipo === 'envido') return setPaso('tantos');
            return fin({ nivel, querido: true, equipo });
          }}
        />
      )}

      {paso === 'tantos' && <Tantos onElegir={(t) => fin({ cadena, querido: true, equipo, jugador, tantos: t })} />}

      {paso === 'jugador_momento' && (
        <ElegirJugador
          ids={participantes}
          titulo={tipo === 'ancho_espada' ? '¿A quién le salió?' : '¿Quién tenía el ancho de espada?'}
          onElegir={(id) => {
            if (tipo === 'ancho_espada') return onConfirmar({ tipo, jugador: id });
            setJugador(id);
            setPaso('ganador_ancho');
          }}
        />
      )}

      {paso === 'ganador_ancho' && (
        <ElegirJugador
          ids={rivalesDe(jugador)}
          titulo="¿Quién le ganó la mano?"
          onElegir={(id) => onConfirmar({ tipo, jugador, ganador: id })}
          onSaltar={() => onConfirmar({ tipo, jugador })}
        />
      )}
    </Modal>
  );
}
