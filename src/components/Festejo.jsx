import { useEffect, useRef, useState } from 'react';
import { useDatos } from '../lib/store.jsx';
import { NombreJugador } from './ui.jsx';

export const SEGUNDOS_FESTEJO = 5;

const esImagen = (url) => /\.(gif|webp|png|jpe?g)(\?|$)/i.test(url || '') || /^data:image\//.test(url || '');

// Video (o GIF) de festejo de un jugador. Arranca sin sonido (los celulares
// no dejan reproducir con sonido solo); con un toque se activa el sonido.
export function VideoFestejo({ jugador, grande = false, conSonido = false }) {
  const ref = useRef(null);
  const [mudo, setMudo] = useState(!conSonido);
  const url = jugador?.video_festejo;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = mudo;
    v.play().catch(() => {
      // Si el navegador no deja con sonido, lo reproducimos mudo.
      if (!mudo) {
        setMudo(true);
        v.muted = true;
        v.play().catch(() => {});
      }
    });
  }, [url, mudo]);

  if (!url) return null;
  if (esImagen(url)) return <img className={`video-festejo ${grande ? 'grande' : ''}`} src={url} alt={`Festejo de ${jugador.nombre}`} />;
  return (
    <div className={`video-festejo ${grande ? 'grande' : ''}`}>
      <video ref={ref} src={url} loop playsInline muted={mudo} autoPlay preload="auto" />
      <button
        type="button"
        className="btn-sonido"
        onClick={(e) => {
          e.stopPropagation();
          setMudo((m) => !m);
        }}
        aria-label={mudo ? 'Activar sonido' : 'Silenciar'}
      >
        {mudo ? '🔇' : '🔊'}
      </button>
    </div>
  );
}

// Pantalla completa con el festejo del MVP (o del Rey Pelayo).
export function FestejoMVP({ id, titulo = 'MVP asturiano', onCerrar }) {
  const { jugadorPorId } = useDatos();
  const j = jugadorPorId[id];
  return (
    <div className="festejo festejo-mvp" onClick={onCerrar}>
      <div className="festejo-caja">
        <h2>{titulo}</h2>
        {j?.video_festejo ? <VideoFestejo jugador={j} grande conSonido /> : <div className="festejo-icono">🏅</div>}
        <NombreJugador id={id} avatar link={false} size={44} />
        <p className="muted chico">Tocá para seguir</p>
      </div>
    </div>
  );
}

function elegirFormato() {
  if (typeof MediaRecorder === 'undefined') return null;
  const opciones = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return opciones.find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
}

// Duración de un archivo de video (para avisar si es largo).
function duracion(archivo) {
  return new Promise((res) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      res(v.duration);
      URL.revokeObjectURL(v.src);
    };
    v.onerror = () => res(null);
    v.src = URL.createObjectURL(archivo);
  });
}

/**
 * Grabador de 5 segundos con la cámara frontal.
 * onListo(archivo) recibe el video grabado (o elegido de la galería).
 */
export function GrabadorFestejo({ onListo, onCancelar }) {
  const vivo = useRef(null);
  const stream = useRef(null);
  const [fase, setFase] = useState('inicio'); // inicio | camara | cuenta | grabando | revisar
  const [cuenta, setCuenta] = useState(3);
  const [resto, setResto] = useState(SEGUNDOS_FESTEJO);
  const [archivo, setArchivo] = useState(null);
  const [previa, setPrevia] = useState(null);
  const [error, setError] = useState(null);
  const puedeGrabar = typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && elegirFormato() !== null;

  const apagar = () => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  };
  useEffect(() => apagar, []);
  useEffect(() => () => previa && URL.revokeObjectURL(previa), [previa]);

  const abrirCamara = async () => {
    setError(null);
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: true,
      });
      setFase('camara');
      setTimeout(() => {
        if (vivo.current) {
          vivo.current.srcObject = stream.current;
          vivo.current.play().catch(() => {});
        }
      }, 0);
    } catch {
      setError('No pudimos abrir la cámara. Revisá el permiso del navegador, o elegí un video de la galería.');
    }
  };

  const grabar = () => {
    setFase('cuenta');
    let c = 3;
    setCuenta(c);
    const t = setInterval(() => {
      c -= 1;
      setCuenta(c);
      if (c === 0) {
        clearInterval(t);
        empezar();
      }
    }, 1000);
  };

  const empezar = () => {
    const tipo = elegirFormato();
    const rec = new MediaRecorder(stream.current, tipo ? { mimeType: tipo, videoBitsPerSecond: 1_500_000 } : undefined);
    const partes = [];
    rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
    rec.onstop = () => {
      const mime = rec.mimeType || tipo || 'video/webm';
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(partes, { type: mime.split(';')[0] });
      const f = new File([blob], `festejo.${ext}`, { type: blob.type });
      apagar();
      setArchivo(f);
      setPrevia(URL.createObjectURL(f));
      setFase('revisar');
    };
    rec.start();
    setFase('grabando');
    let r = SEGUNDOS_FESTEJO;
    setResto(r);
    const t = setInterval(() => {
      r -= 1;
      setResto(r);
      if (r <= 0) {
        clearInterval(t);
        rec.stop();
      }
    }, 1000);
  };

  const desdeGaleria = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) return setError('Ese archivo es muy pesado (máximo 25 MB). Probá con uno más corto.');
    if (f.type.startsWith('video/')) {
      const d = await duracion(f);
      if (d && d > SEGUNDOS_FESTEJO + 3) setError(`Ojo: dura ${Math.round(d)} segundos. Se va a ver entero, pero la idea son ${SEGUNDOS_FESTEJO}.`);
    }
    apagar();
    setArchivo(f);
    setPrevia(URL.createObjectURL(f));
    setFase('revisar');
  };

  return (
    <div className="grabador">
      {fase === 'inicio' && (
        <>
          <p>
            Grabá un video de {SEGUNDOS_FESTEJO} segundos festejando. Se va a ver cada vez que salgas MVP asturiano o te corones Rey
            Pelayo.
          </p>
          {puedeGrabar && (
            <button className="btn btn-primario btn-grande btn-bloque" onClick={abrirCamara}>
              🎥 Abrir la cámara
            </button>
          )}
          <label className="btn btn-bloque">
            📁 Elegir un video o GIF del celu
            <input type="file" accept="video/*,image/gif" capture={puedeGrabar ? undefined : 'user'} hidden onChange={desdeGaleria} />
          </label>
        </>
      )}

      {(fase === 'camara' || fase === 'cuenta' || fase === 'grabando') && (
        <div className="camara">
          <video ref={vivo} muted playsInline className="espejo" />
          {fase === 'cuenta' && <div className="camara-cuenta">{cuenta}</div>}
          {fase === 'grabando' && (
            <div className="camara-rec">
              <span className="punto-rec" /> {resto}
              <div className="barra-rec" style={{ '--p': `${((SEGUNDOS_FESTEJO - resto) / SEGUNDOS_FESTEJO) * 100}%` }} />
            </div>
          )}
          {fase === 'camara' && (
            <button className="btn btn-peligro btn-grande btn-bloque" onClick={grabar}>
              ⏺ Grabar {SEGUNDOS_FESTEJO} segundos
            </button>
          )}
        </div>
      )}

      {fase === 'revisar' && previa && (
        <>
          {archivo?.type.startsWith('image/') ? (
            <img src={previa} alt="Tu festejo" className="previa-festejo" />
          ) : (
            <video src={previa} className="previa-festejo espejo-si-camara" autoPlay loop playsInline controls />
          )}
          <div className="fila-botones">
            <button className="btn btn-primario" onClick={() => onListo(archivo)}>
              ✅ Usar este
            </button>
            <button
              className="btn"
              onClick={() => {
                setArchivo(null);
                setPrevia(null);
                setFase('inicio');
              }}
            >
              🔁 Grabar otro
            </button>
          </div>
        </>
      )}

      {error && <p className="aviso">{error}</p>}
      {onCancelar && (
        <button
          className="btn btn-suave btn-bloque"
          onClick={() => {
            apagar();
            onCancelar();
          }}
        >
          Cancelar
        </button>
      )}
    </div>
  );
}
