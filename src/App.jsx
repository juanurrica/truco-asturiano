import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { configurado, activarDemo, modoDemo } from './lib/supabase.js';
import { DatosProvider, useDatos } from './lib/store.jsx';
import { pendientes, alCambiarCola } from './lib/sync.js';
import { Escudo } from './components/ui.jsx';
import { IconoNav } from './components/Ilustraciones.jsx';
import Login from './pages/Login.jsx';
import Inicio from './pages/Inicio.jsx';
import NuevaPartida from './pages/NuevaPartida.jsx';
import Partida from './pages/Partida.jsx';
import Tablas from './pages/Tablas.jsx';
import Jugadores from './pages/Jugadores.jsx';
import Perfil from './pages/Perfil.jsx';
import MiPerfil from './pages/MiPerfil.jsx';
import Jornadas from './pages/Jornadas.jsx';
import Torneos from './pages/Torneos.jsx';
import TorneoNuevo from './pages/TorneoNuevo.jsx';
import Torneo from './pages/Torneo.jsx';
import Deudas from './pages/Deudas.jsx';
import { Navigate } from 'react-router-dom';
import Sorteo from './pages/Sorteo.jsx';
import Huevos from './pages/Huevos.jsx';
import { VigiaHuevos } from './components/Huevos.jsx';
import { navegacion } from './lib/huevos.js';
import Wrapped from './pages/Wrapped.jsx';
import Admin from './pages/Admin.jsx';
import Mas from './pages/Mas.jsx';
import Historial from './pages/Historial.jsx';

function SinConfigurar() {
  return (
    <div className="pantalla-centro">
      <Escudo size={80} />
      <h1>Truco Asturiano</h1>
      <p>Falta configurar la base de datos.</p>
      <p className="muted">
        Copiá <code>.env.example</code> como <code>.env</code> y completá <code>VITE_SUPABASE_URL</code> y{' '}
        <code>VITE_SUPABASE_ANON_KEY</code>. Los pasos están en el README.
      </p>
      <button className="btn btn-primario btn-grande" onClick={() => activarDemo(true)}>
        🃏 Probar en modo demo
      </button>
      <p className="muted chico">El modo demo guarda todo en este celular, con jugadores y partidas de ejemplo.</p>
    </div>
  );
}

function Estado() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [cola, setCola] = useState(pendientes());
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const quitar = alCambiarCola(() => setCola(pendientes()));
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      quitar();
    };
  }, []);
  if (online && !cola) return null;
  return (
    <div className="banda-estado">
      {!online ? '📴 Sin conexión: lo que anotes se guarda y se sube cuando vuelva internet.' : `⏳ Subiendo ${cola} cambios pendientes…`}
    </div>
  );
}

function VersionNueva() {
  const [hay, setHay] = useState(false);
  useEffect(() => {
    const f = () => setHay(true);
    window.addEventListener('truco:version-nueva', f);
    return () => window.removeEventListener('truco:version-nueva', f);
  }, []);
  if (!hay) return null;
  return (
    <button className="banda-estado version" onClick={() => (window.__trucoActualizar ? window.__trucoActualizar(true) : location.reload())}>
      ✨ Hay una versión nueva de la app · tocá para actualizar
    </button>
  );
}

function Interior() {
  const { sesion, cargando, error } = useDatos();
  const loc = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  if (sesion === undefined || (sesion && cargando))
    return (
      <div className="pantalla-centro">
        <Escudo size={72} />
        <p className="muted">Repartiendo las cartas</p>
      </div>
    );
  if (!sesion) return <Login />;
  const enAnotador = /^\/partida\/[^/]+$/.test(loc.pathname);
  return (
    <div className="app">
      <Estado />
      <VersionNueva />
      <VigiaHuevos />
      {modoDemo && <div className="banda-estado demo">Modo demo: los datos quedan solo en este dispositivo.</div>}
      {error && <div className="banda-estado error">⚠️ {error}</div>}
      <main className={enAnotador ? 'main main-anotador' : 'main'}>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/nueva" element={<NuevaPartida />} />
          <Route path="/partida/:id" element={<Partida />} />
          <Route path="/historial" element={<Historial />} />
          <Route path="/tablas" element={<Tablas />} />
          <Route path="/jugadores" element={<Jugadores />} />
          <Route path="/jugador/:id" element={<Perfil />} />
          <Route path="/perfil" element={<MiPerfil />} />
          <Route path="/jornadas" element={<Jornadas />} />
          <Route path="/torneos" element={<Torneos />} />
          <Route path="/torneos/nuevo" element={<TorneoNuevo />} />
          <Route path="/torneo/:id" element={<Torneo />} />
          <Route path="/deudas" element={<Deudas />} />
          <Route path="/titulos" element={<Navigate to="/tablas" replace />} />
          <Route path="/sorteo" element={<Sorteo />} />
          <Route path="/huevos" element={<Huevos />} />
          <Route path="/wrapped/:anio?" element={<Wrapped />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/mas" element={<Mas />} />
          <Route path="*" element={<Inicio />} />
        </Routes>
      </main>
      {!enAnotador && (
      <nav className="nav-inferior">
        <NavLink to="/" end onClick={() => navegacion('inicio')}>
          {IconoNav.inicio}
          Inicio
        </NavLink>
        <NavLink to="/tablas" onClick={() => navegacion('tablas')}>
          {IconoNav.tablas}
          Tablas
        </NavLink>
        <NavLink to="/nueva" className="nav-nueva" onClick={() => navegacion('nueva')}>
          <span className="nav-mas">{IconoNav.nueva}</span>
          Partida
        </NavLink>
        <NavLink to="/torneos" onClick={() => navegacion('torneos')}>
          {IconoNav.torneos}
          Torneos
        </NavLink>
        <NavLink to="/mas" onClick={() => navegacion('mas')}>
          {IconoNav.mas}
          Más
        </NavLink>
      </nav>
      )}
    </div>
  );
}

export default function App() {
  if (!configurado) return <SinConfigurar />;
  return (
    <DatosProvider>
      <Interior />
    </DatosProvider>
  );
}
