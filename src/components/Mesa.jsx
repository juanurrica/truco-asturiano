import { useDatos } from '../lib/store.jsx';
import { Avatar } from './ui.jsx';
import { nombreCorto } from '../lib/util.js';
import { equipoDeAsiento, asientoMano, crucesPica } from '../lib/engine.js';

// Mesa redonda. Los asientos van en el orden de juego (hacia la derecha),
// alternando Equipo A y Equipo B.
export default function Mesa({ asientos, repartidor = null, onTocar, mostrarCruces = false, chica = false }) {
  const { jugadorPorId } = useDatos();
  const n = asientos.length;
  const tam = chica ? 240 : 320;
  const c = tam / 2;
  const r = c - (chica ? 34 : 44);
  const pos = (i) => {
    const ang = ((90 - (i * 360) / n) * Math.PI) / 180;
    return { x: c + r * Math.cos(ang), y: c + r * Math.sin(ang) };
  };
  const mano = repartidor != null ? asientoMano(repartidor, n) : null;
  const cruces = mostrarCruces && n === 6 ? crucesPica(asientos) : [];

  return (
    <div className="mesa" style={{ width: tam, height: tam }}>
      <div className="mesa-pano" style={{ inset: chica ? 30 : 40 }}>
        <span className="mesa-flecha" title="El reparto pasa a la derecha">
          ↺
        </span>
      </div>
      {cruces.length > 0 && (
        <svg className="mesa-cruces" width={tam} height={tam}>
          {cruces.map((x, k) => {
            const a = pos(x.asientoA);
            const b = pos(x.asientoB);
            return <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
        </svg>
      )}
      {asientos.map((id, i) => {
        const p = pos(i);
        const j = id ? jugadorPorId[id] : null;
        const eq = equipoDeAsiento(i);
        return (
          <button
            key={i}
            type="button"
            className={`asiento eq-${eq} ${repartidor === i ? 'reparte' : ''} ${mano === i ? 'es-mano' : ''}`}
            style={{ left: p.x, top: p.y }}
            onClick={() => onTocar && onTocar(i)}
          >
            {j ? <Avatar jugador={j} size={chica ? 34 : 44} /> : <span className="asiento-vacio">+</span>}
            <span className="asiento-nombre">{j ? nombreCorto(j) : `Lugar ${i + 1}`}</span>
            {repartidor === i && <span className="chip-mesa">🃏 Reparte</span>}
            {mano === i && <span className="chip-mesa mano">✋ Mano</span>}
          </button>
        );
      })}
    </div>
  );
}
