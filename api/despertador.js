// "Despertador": Vercel lo llama una vez por día (ver vercel.json → crons).
// Hace una consulta mínima a Supabase para que el proyecto gratis no se ponga en pausa
// por inactividad, y de paso vacía la papelera de partidas de más de 30 días.
export default async function handler(req, res) {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return res.status(500).json({ ok: false, error: 'Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY en Vercel' });
  try {
    const r = await fetch(`${url}/rest/v1/rpc/despertador`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    const texto = await r.text();
    res.status(r.ok ? 200 : 502).json({ ok: r.ok, supabase: texto.slice(0, 200), hora: new Date().toISOString() });
  } catch (e) {
    res.status(502).json({ ok: false, error: String(e) });
  }
}
