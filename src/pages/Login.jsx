import { useState } from 'react';
import { supabase, emailDeUsuario } from '../lib/supabase.js';
import { Escudo, Tabs } from '../components/ui.jsx';

export default function Login() {
  const [modo, setModo] = useState('entrar');
  const [username, setUsername] = useState('');
  const [nombre, setNombre] = useState('');
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState(null);
  const [cargando, setCargando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setMsg(null);
    const u = username.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,24}$/.test(u)) {
      setMsg('El usuario tiene que tener entre 3 y 24 letras, números, punto o guion bajo (sin espacios).');
      return;
    }
    setCargando(true);
    try {
      if (modo === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email: emailDeUsuario(u), password: pass });
        if (error) throw new Error('Usuario o contraseña incorrectos.');
      } else {
        if (pass.length < 6) throw new Error('La contraseña tiene que tener al menos 6 caracteres.');
        const { data, error } = await supabase.auth.signUp({
          email: emailDeUsuario(u),
          password: pass,
          options: { data: { username: u, nombre: nombre.trim() || u } },
        });
        if (error) throw new Error(error.message.includes('registered') ? 'Ese usuario ya existe.' : error.message);
        if (!data.session)
          setMsg('Cuenta creada. Si no entra sola, el admin tiene que desactivar la confirmación por email en Supabase (ver README).');
      }
    } catch (err) {
      setMsg(err.message);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="pantalla-centro login">
      <Escudo size={96} />
      <h1 className="titulo-club">Truco Asturiano</h1>
      <p className="muted">Centro Asturiano · Vicente López</p>
      <Tabs
        opciones={[
          ['entrar', 'Entrar'],
          ['registro', 'Crear cuenta'],
        ]}
        valor={modo}
        onCambio={setModo}
      />
      <form onSubmit={enviar} className="form">
        <label>
          Usuario
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" autoComplete="username" required />
        </label>
        {modo === 'registro' && (
          <label>
            Nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Como te conocen en la mesa" />
          </label>
        )}
        <label>
          Contraseña
          <input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
            required
          />
        </label>
        {msg && <p className="aviso">{msg}</p>}
        <button className="btn btn-primario btn-grande" disabled={cargando}>
          {cargando ? '…' : modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}
        </button>
        {modo === 'registro' && (
          <p className="muted chico">
            Si el admin ya te cargó como jugador, registrate con ese mismo usuario y vas a ver todo tu historial.
          </p>
        )}
      </form>
    </div>
  );
}
