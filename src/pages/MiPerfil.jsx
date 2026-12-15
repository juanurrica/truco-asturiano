import { useState } from 'react';
import { supabase, subirFoto } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { Avatar } from '../components/ui.jsx';
import { GrabadorFestejo, VideoFestejo } from '../components/Festejo.jsx';

export default function MiPerfil() {
  const { yo, recargar } = useDatos();
  const [nombre, setNombre] = useState(yo?.nombre || '');
  const [apodo, setApodo] = useState(yo?.apodo || '');
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [grabando, setGrabando] = useState(false);
  const [subiendoVideo, setSubiendoVideo] = useState(false);
  if (!yo) return <div className="pagina">Cargando…</div>;

  const guardar = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('jugadores').update({ nombre: nombre.trim(), apodo: apodo.trim() || null }).eq('id', yo.id);
    setMsg(error ? error.message : '¡Guardado!');
    recargar();
  };

  const foto = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setSubiendo(true);
    try {
      const url = await subirFoto(f, `avatares/${yo.id}`);
      await supabase.from('jugadores').update({ avatar_url: url }).eq('id', yo.id);
      recargar();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSubiendo(false);
    }
  };

  const guardarVideo = async (archivo) => {
    setSubiendoVideo(true);
    try {
      const url = await subirFoto(archivo, `festejos/${yo.id}`);
      await supabase.from('jugadores').update({ video_festejo: url }).eq('id', yo.id);
      setGrabando(false);
      setMsg('¡Festejo guardado!');
      recargar();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSubiendoVideo(false);
    }
  };

  const quitarVideo = async () => {
    await supabase.from('jugadores').update({ video_festejo: null }).eq('id', yo.id);
    recargar();
  };

  const cambiarPass = async () => {
    if (pass.length < 6) return setMsg('La contraseña tiene que tener al menos 6 caracteres.');
    const { error } = await supabase.auth.updateUser({ password: pass });
    setMsg(error ? error.message : 'Contraseña cambiada.');
    setPass('');
  };

  return (
    <div className="pagina">
      <h1>Mi perfil</h1>
      <div className="centrado">
        <Avatar jugador={yo} size={96} />
        <label className="btn">
          📷 {subiendo ? 'Subiendo…' : 'Cambiar foto'}
          <input type="file" accept="image/*" hidden onChange={foto} />
        </label>
      </div>
      <form className="form" onSubmit={guardar}>
        <label>
          Usuario
          <input value={yo.username} disabled />
        </label>
        <label>
          Nombre
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </label>
        <label>
          Apodo
          <input value={apodo} onChange={(e) => setApodo(e.target.value)} placeholder="Como te dicen en la mesa" />
        </label>
        <button className="btn btn-primario">Guardar</button>
      </form>
      <section>
        <h2>Mi festejo de MVP</h2>
        {subiendoVideo ? (
          <p className="muted">Subiendo el video…</p>
        ) : grabando ? (
          <GrabadorFestejo onListo={guardarVideo} onCancelar={() => setGrabando(false)} />
        ) : yo.video_festejo ? (
          <>
            <VideoFestejo jugador={yo} />
            <div className="fila-botones">
              <button className="btn" onClick={() => setGrabando(true)}>
                🎥 Grabar otro
              </button>
              <button className="btn btn-suave" onClick={quitarVideo}>
                Quitar
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">Todavía no grabaste tu festejo. Se muestra cuando salís MVP asturiano o te coronás Rey Pelayo.</p>
            <button className="btn btn-primario btn-bloque" onClick={() => setGrabando(true)}>
              🎥 Grabar mi festejo (5 segundos)
            </button>
          </>
        )}
      </section>

      <section className="form">
        <label>
          Nueva contraseña
          <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" />
        </label>
        <button className="btn" onClick={cambiarPass}>
          Cambiar contraseña
        </button>
      </section>
      {msg && <p className="aviso">{msg}</p>}
    </div>
  );
}
