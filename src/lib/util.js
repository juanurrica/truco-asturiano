import { toPng } from 'html-to-image';
import { getReglas } from './reglas.js';

export const nombreCorto = (j) => (j ? j.apodo || j.nombre || j.username : '¿?');

// Una jornada es "la noche": lo jugado hasta las 6 de la mañana (regla jornada_corte) cuenta para el día anterior.
export function fechaJornada(d = new Date()) {
  const x = new Date(d.getTime() - (getReglas().jornada_corte ?? 6) * 3600 * 1000);
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const dd = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function fechaLinda(iso) {
  if (!iso) return '';
  const d = iso.length === 10 ? new Date(iso + 'T12:00:00') : new Date(iso);
  return d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

export function horaLinda(iso) {
  return iso ? new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : '';
}

export const MODALIDADES = { '1v1': '1 vs 1', '2v2': 'Parejas', '3v3': 'Tríos' };

// Genera una imagen PNG de un elemento y la comparte (WhatsApp) o la descarga.
export async function compartirImagen(nodo, nombre = 'truco-asturiano') {
  if (!nodo) return;
  const dataUrl = await toPng(nodo, { pixelRatio: 2, cacheBust: true, backgroundColor: '#0f2e29' });
  const blob = await (await fetch(dataUrl)).blob();
  const archivo = new File([blob], `${nombre}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo], title: 'Truco Asturiano' });
      return;
    } catch {
      /* el usuario canceló: descargamos */
    }
  }
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `${nombre}.png`;
  a.click();
}

// Fanfarria corta para la Falta Envido (Web Audio, sin archivos).
export function sonidoFestejo() {
  try {
    if (localStorage.getItem('truco:sonido') === 'off') return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notas = [523.25, 659.25, 783.99, 1046.5];
    notas.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      const t = ctx.currentTime + i * 0.12;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
  } catch {
    /* sin audio */
  }
}

export const vibrar = (ms = 15) => {
  try {
    navigator.vibrate && navigator.vibrate(ms);
  } catch {
    /* nada */
  }
};
