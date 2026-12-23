import { createClient } from '@supabase/supabase-js';
import { crearClienteDemo } from './demo.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

const leerDemo = () => {
  try {
    return localStorage.getItem('truco:demo') === '1' || import.meta.env.VITE_DEMO === '1';
  } catch {
    return false;
  }
};

export const modoDemo = leerDemo();
export const configurado = Boolean(url && key) || modoDemo;

export const supabase = modoDemo
  ? crearClienteDemo()
  : url && key
    ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
    : null;

export function activarDemo(si) {
  try {
    if (si) localStorage.setItem('truco:demo', '1');
    else localStorage.removeItem('truco:demo');
  } catch {
    /* nada */
  }
  location.href = '/';
}

// Supabase pide un email: usamos el usuario con un dominio interno.
export const DOMINIO_USUARIOS = 'truco-asturiano.app';
export const emailDeUsuario = (username) => `${username.trim().toLowerCase()}@${DOMINIO_USUARIOS}`;

// Trae todas las filas de una tabla (Supabase devuelve hasta 1000 por pedido).
export async function traerTodo(tabla, construir = (q) => q) {
  const paso = 1000;
  let desde = 0;
  const out = [];
  for (;;) {
    const { data, error } = await construir(supabase.from(tabla).select('*')).range(desde, desde + paso - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < paso) break;
    desde += paso;
  }
  return out;
}

// Achica las fotos antes de subirlas (una foto de celular pesa varios MB; así queda en ~150 KB).
async function achicarImagen(archivo, max = 1200) {
  if (!archivo.type.startsWith('image/') || archivo.type === 'image/gif' || archivo.type === 'image/svg+xml') return archivo;
  try {
    const bmp = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (escala === 1 && archivo.size < 400_000) return archivo;
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * escala);
    c.height = Math.round(bmp.height * escala);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82));
    if (!blob || blob.size >= archivo.size) return archivo;
    return new File([blob], archivo.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return archivo;
  }
}

export async function subirFoto(original, carpeta) {
  const archivo = await achicarImagen(original, carpeta.startsWith('avatares') ? 500 : 1200);
  const ext = (archivo.name.split('.').pop() || 'jpg').toLowerCase();
  const ruta = `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from('fotos').upload(ruta, archivo, { upsert: false, contentType: archivo.type });
  if (error) throw error;
  return supabase.storage.from('fotos').getPublicUrl(ruta).data.publicUrl;
}
