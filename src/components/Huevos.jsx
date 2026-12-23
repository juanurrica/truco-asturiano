import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { alDescubrir, huevo, revisarLogros, desbloquea, TOTAL_HUEVOS } from '../lib/huevos.js';
import { terminadas as filtrarTerminadas, equipoDe } from '../lib/stats.js';
import { Modal } from './ui.jsx';
import { TarjetaParaCompartir } from './Compartir.jsx';
import { compartirImagen } from '../lib/util.js';

// Dibujo del huevo (plano, con manchitas y el ícono adentro).
export function DibujoHuevo({ n, color = '#ffc23d', icono = '❓', size = 90, apagado = false }) {
  return (
    <svg viewBox="0 0 100 120" width={size} height={(size * 120) / 100} className={`dibujo-huevo ${apagado ? 'apagado' : ''}`} aria-hidden="true">
      <ellipse cx="50" cy="112" rx="30" ry="5" fill="#0c2621" opacity="0.35" />
      <path d="M50 6 C78 6 94 50 94 72 C94 96 74 110 50 110 C26 110 6 96 6 72 C6 50 22 6 50 6 Z" fill={apagado ? '#1d4c42' : color} />
      {!apagado && (
        <>
          <path d="M50 6 C66 6 78 22 86 40 C70 30 58 30 40 36 C30 40 18 42 12 46 C20 24 34 6 50 6 Z" fill="#ffffff" opacity="0.18" />
          <circle cx="28" cy="78" r="4" fill="#ffffff" opacity="0.25" />
          <circle cx="74" cy="84" r="3" fill="#ffffff" opacity="0.25" />
          <circle cx="68" cy="56" r="2.4" fill="#ffffff" opacity="0.25" />
        </>
      )}
      <text x="50" y="80" textAnchor="middle" fontSize={apagado ? 30 : 36} fill={apagado ? '#a9c7bb' : undefined} fontFamily="Fredoka, sans-serif" fontWeight="700">
        {apagado ? `#${n}` : icono}
      </text>
    </svg>
  );
}

// Vigila los huevos: los de códigos (tocar cosas) y los de logros (lo que pasa jugando).
export function VigiaHuevos() {
  const { yo, huevos = [], partidas, movimientos = [], prestamos = [], resultadosApuestas = [], faltaMigracion, recargar } = useDatos();
  const [mostrando, setMostrando] = useState(null);
  const cola = useRef([]);
  const enviados = useRef(new Set());
  const ref = useRef(null);
  const mios = new Set(huevos.filter((h) => h.jugador_id === yo?.id).map((h) => h.huevo));

  const descubrir = async (n) => {
    if (!yo || faltaMigracion || mios.has(n) || enviados.current.has(n)) return;
    enviados.current.add(n);
    const primero = !huevos.some((h) => h.huevo === n);
    await supabase.rpc('huevo_descubierto', { p_huevo: n });
    cola.current.push({ n, primero });
    if (!mostrando) setMostrando(cola.current.shift());
    recargar();
  };

  useEffect(() => alDescubrir(descubrir));

  // Logros: se revisan cada vez que cambian los datos
  useEffect(() => {
    if (!yo || faltaMigracion) return;
    const todas = filtrarTerminadas(partidas);
    const x = {
      yo: yo.id,
      todas,
      mias: todas.filter((p) => equipoDe(p, yo.id)),
      misApuestas: resultadosApuestas.filter((a) => a.jugador_id === yo.id),
      prestamos,
      movimientos,
    };
    for (const n of revisarLogros(x, mios)) descubrir(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yo?.id, partidas, movimientos, prestamos, huevos.length]);

  if (!mostrando) return null;
  const h = huevo(mostrando.n);
  const sig = desbloquea(mostrando.n);
  const cerrar = () => setMostrando(cola.current.shift() || null);
  return (
    <div className="festejo festejo-huevo" onClick={cerrar}>
      <div className="festejo-caja" onClick={(e) => e.stopPropagation()}>
        <h2>🥚 ¡Descubriste el easter egg #{mostrando.n} de {TOTAL_HUEVOS}!</h2>
        <div ref={ref}>
          <TarjetaParaCompartir
            icono={<DibujoHuevo n={mostrando.n} color={h?.col} icono={h?.i} size={110} />}
            titulo={h?.ti}
            ids={[yo.id]}
            texto={h?.tx}
            pie={mostrando.primero ? '🔍 ¡Sos el primero en descubrirlo!' : `Easter egg #${mostrando.n} de ${TOTAL_HUEVOS}`}
            color={h?.col}
          />
        </div>
        {sig && <p className="chico">🔓 Se desbloqueó una nueva pista del huevo #{sig}</p>}
        <div className="fila-botones">
          <button className="btn btn-primario" onClick={() => compartirImagen(ref.current, `huevo-${mostrando.n}`)}>
            📤 Compartir
          </button>
          <button className="btn" onClick={cerrar}>
            Seguir
          </button>
        </div>
      </div>
    </div>
  );
}

// Cuántos huevos descubrió un jugador (para el perfil).
export function ContadorHuevos({ jugadorId }) {
  const { huevos = [], faltaMigracion } = useDatos();
  if (faltaMigracion) return null;
  const n = new Set(huevos.filter((h) => h.jugador_id === jugadorId).map((h) => h.huevo)).size;
  return (
    <Link to="/huevos" className="tarjeta mini contador-huevos">
      🥚 Easter eggs: <b>{n}</b> de {TOTAL_HUEVOS}
    </Link>
  );
}

// Novedades de huevos en el inicio (sin decir cómo se descubrieron).
export function NovedadesHuevos() {
  const { huevos = [], jugadorPorId } = useDatos();
  const recientes = [...huevos]
    .filter((h) => Date.now() - new Date(h.created_at) < 7 * 86400000)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 3);
  if (!recientes.length) return null;
  return (
    <div className="novedades-huevos">
      {recientes.map((h) => (
        <Link key={`${h.huevo}-${h.jugador_id}`} to="/huevos" className="chip">
          🥚 {jugadorPorId[h.jugador_id]?.apodo || jugadorPorId[h.jugador_id]?.nombre} descubrió el #{h.huevo}
        </Link>
      ))}
    </div>
  );
}

export function ModalHuevo({ n, onCerrar }) {
  const h = huevo(n);
  return (
    <Modal titulo={`Easter egg #${n}`} onCerrar={onCerrar}>
      <TarjetaParaCompartir icono={<DibujoHuevo n={n} color={h?.col} icono={h?.i} size={100} />} titulo={h?.ti} texto={h?.tx} color={h?.col} />
    </Modal>
  );
}
