import { useRef } from 'react';
import { compartirImagen } from '../lib/util.js';
import { Equipo, Escudo, Modal } from './ui.jsx';

// Tarjeta lista para mandar al grupo de WhatsApp (récords, batacazos, logros, timbero, huevos…).
export function TarjetaParaCompartir({ icono, titulo, ids = [], texto, pie, color }) {
  return (
    <div className="tarjeta-logro" style={color ? { '--color-logro': color } : undefined}>
      <div className="tl-cab">
        <Escudo size={28} />
        <b>Truco Asturiano</b>
      </div>
      <div className="tl-icono">{icono}</div>
      <h2>{titulo}</h2>
      {ids.length > 0 && (
        <p className="tl-quien">
          <Equipo ids={ids} />
        </p>
      )}
      {texto && <p>{texto}</p>}
      {pie && <small>{pie}</small>}
    </div>
  );
}

export function ModalCompartir({ onCerrar, nombre = 'truco-asturiano', ...tarjeta }) {
  const ref = useRef(null);
  return (
    <Modal titulo="Compartir en el grupo" onCerrar={onCerrar}>
      <div ref={ref}>
        <TarjetaParaCompartir {...tarjeta} />
      </div>
      <button className="btn btn-primario btn-bloque" onClick={() => compartirImagen(ref.current, nombre)}>
        📤 Mandar por WhatsApp
      </button>
    </Modal>
  );
}
