import { useState } from 'react';
import { useDatos } from '../lib/store.jsx';
import { huevo, desbloqueadoPor, TOTAL_HUEVOS } from '../lib/huevos.js';
import { DibujoHuevo, ModalHuevo } from '../components/Huevos.jsx';
import { NombreJugador } from '../components/ui.jsx';

export default function Huevos() {
  const { yo, huevos = [], faltaMigracion } = useDatos();
  const [viendo, setViendo] = useState(null);
  if (faltaMigracion) return <div className="pagina">Los easter eggs se activan con la migración de la versión 2.</div>;

  const descubiertosGrupo = new Set(huevos.map((h) => h.huevo));
  const mios = new Set(huevos.filter((h) => h.jugador_id === yo?.id).map((h) => h.huevo));
  const primero = (n) => [...huevos].filter((h) => h.huevo === n).sort((a, b) => new Date(a.created_at) - new Date(b.created_at))[0];

  return (
    <div className="pagina">
      <h1>🥚 Easter eggs</h1>
      <div className="stats-grid dos">
        <div>
          <b>{mios.size}</b>
          <small>Descubriste</small>
        </div>
        <div>
          <b>
            {descubiertosGrupo.size}/{TOTAL_HUEVOS}
          </b>
          <small>Descubrió el grupo</small>
        </div>
      </div>
      <p className="muted chico">
        Hay {TOTAL_HUEVOS} escondidos: unos salen jugando y otros tocando cosas de la app. Cada uno tiene un acertijo. Cada huevo que descubre alguien del grupo
        desbloquea la segunda pista de otro.
      </p>
      <div className="grilla-huevos">
        {Array.from({ length: TOTAL_HUEVOS }, (_, i) => i + 1).map((n) => {
          const h = huevo(n);
          const lotengo = mios.has(n);
          const p1 = primero(n);
          const cuantos = new Set(huevos.filter((x) => x.huevo === n).map((x) => x.jugador_id)).size;
          const pista2 = descubiertosGrupo.has(desbloqueadoPor(n));
          return (
            <div key={n} className={`tarjeta huevo ${lotengo ? 'ok' : ''}`} onClick={() => lotengo && setViendo(n)}>
              <DibujoHuevo n={n} color={h?.col} icono={h?.i} size={64} apagado={!lotengo} />
              <div className="crece">
                {lotengo ? (
                  <>
                    <b>{h?.ti}</b>
                    <small className="muted">{h?.tx}</small>
                  </>
                ) : (
                  <>
                    <small className="muted">Pista</small>
                    <p className="acertijo">“{h?.p1}”</p>
                    {pista2 ? (
                      <p className="acertijo segunda">🔓 “{h?.p2}”</p>
                    ) : (
                      <small className="muted">🔒 Segunda pista: se desbloquea cuando alguien descubra el #{desbloqueadoPor(n)}</small>
                    )}
                  </>
                )}
                {p1 && (
                  <small className="muted">
                    🔍 Descubridor: <NombreJugador id={p1.jugador_id} link={false} />
                    {cuantos > 1 ? ` · lo tienen ${cuantos}` : ''}
                  </small>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {viendo && <ModalHuevo n={viendo} onCerrar={() => setViendo(null)} />}
    </div>
  );
}
