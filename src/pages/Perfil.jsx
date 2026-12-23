import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDatos } from '../lib/store.jsx';
import { terminadas, tablaJugadores, companerosYRivales, destacados, cruces, logrosDe, racha, equipoDe, gano } from '../lib/stats.js';
import { Avatar, Insignias, NombreJugador, Tabs, Vacio } from '../components/ui.jsx';
import { SelectorPeriodo } from './Tablas.jsx';
import { fechaLinda, MODALIDADES, nombreCorto } from '../lib/util.js';
import { VideoFestejo } from '../components/Festejo.jsx';
import { ContadorHuevos } from '../components/Huevos.jsx';
import { ModalCompartir } from '../components/Compartir.jsx';
import { netoApuestas, batacazos, fmtX } from '../lib/timba.js';
import { getReglas } from '../lib/reglas.js';

function ListaRelacion({ filas, partidas, tipo }) {
  const [orden, setOrden] = useState('pj');
  const [abierto, setAbierto] = useState(null);
  const ordenadas = [...filas].sort((a, b) => (orden === 'pj' ? b.pj - a.pj || b.pct - a.pct : b.pct - a.pct || b.pj - a.pj));
  if (!filas.length) return <Vacio>{tipo === 'comp' ? 'Todavía no jugó en pareja ni en trío.' : 'Todavía no tiene rivales.'}</Vacio>;
  return (
    <>
      <Tabs
        opciones={[
          ['pj', tipo === 'comp' ? 'Más partidas juntos' : 'Más enfrentados'],
          ['pct', 'Mejor %'],
        ]}
        valor={orden}
        onCambio={setOrden}
      />
      {ordenadas.map((r) => (
        <div key={r.id} className="relacion">
          <button className="fila-jugador" onClick={() => setAbierto(abierto === r.id ? null : r.id)}>
            <NombreJugador id={r.id} avatar link={false} />
            <span className="crece" />
            <span className="chico">
              {r.pj} PJ · <b className="txt-ok">{r.pg}G</b> · <b className="txt-mal">{r.pp}P</b> · {r.pct}%
            </span>
          </button>
          {abierto === r.id && (
            <div className="sub-lista">
              {r.partidas.map((pid) => {
                const p = partidas.find((x) => x.id === pid);
                if (!p) return null;
                return (
                  <Link key={pid} to={`/partida/${pid}`} className="chico">
                    {fechaLinda(p.finished_at)} · {MODALIDADES[p.modalidad]} · {p.resumen.puntos.A}–{p.resumen.puntos.B}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </>
  );
}

function Destacado({ icono, titulo, r, detalle }) {
  return (
    <div className="destacado">
      <span className="dest-icono">{icono}</span>
      <small>{titulo}</small>
      {r ? (
        <>
          <NombreJugador id={r.id} avatar size={32} />
          <small className="muted">{detalle(r)}</small>
        </>
      ) : (
        <span className="muted">—</span>
      )}
    </div>
  );
}

// Destacado con varios jugadores (ej: "Papá de" puede ser de muchos a la vez).
function DestacadoVarios({ icono, titulo, lista, detalle, vacio }) {
  return (
    <div className="destacado destacado-varios">
      <span className="dest-icono">{icono}</span>
      <small>{titulo}</small>
      {lista.length ? (
        <div className="dest-lista">
          {lista.map((r) => (
            <span key={r.id} className="dest-item">
              <NombreJugador id={r.id} avatar size={26} />
              <small className="muted">{detalle(r)}</small>
            </span>
          ))}
        </div>
      ) : (
        <span className="muted chico">{vacio}</span>
      )}
    </div>
  );
}

export default function Perfil() {
  const { id } = useParams();
  const { jugadorPorId, jugadores, partidas, cerradas, torneos, yo } = useDatos();
  const j = jugadorPorId[id];
  const [anio, setAnio] = useState('');
  const [tab, setTab] = useState('companeros');
  const [compartir, setCompartir] = useState(null);
  const { saldo = {}, movimientos = [], apuestas = [], prestamosActivos = [], faltaMigracion } = useDatos();

  const ps = useMemo(() => terminadas(partidas, { anio: anio || null }), [partidas, anio]);
  const todas = useMemo(() => terminadas(partidas), [partidas]);
  const fila = useMemo(() => tablaJugadores(ps, jugadores).find((f) => f.id === id), [ps, jugadores, id]);
  const cr = useMemo(() => companerosYRivales(ps, id), [ps, id]);
  const dest = destacados(cr);
  const pica = useMemo(() => cruces(ps, id), [ps, id]);
  const logros = useMemo(() => logrosDe(id, { partidas: todas, cerradas, torneos }), [todas, cerradas, torneos, id]);
  const rch = racha(todas, id);
  const coronas = cerradas.filter((x) => x.rey === id).length;
  const morcillas = cerradas.filter((x) => x.morcilla === id).length;
  const ultimas = todas.filter((p) => equipoDe(p, id)).slice(-8).reverse();

  if (!j) return <div className="pagina">Jugador no encontrado.</div>;

  return (
    <div className="pagina">
      <header className="perfil-cab">
        <Avatar jugador={j} size={84} />
        <div>
          <h1>
            {nombreCorto(j)}
            <Insignias id={id} />
          </h1>
          <p className="muted">
            {j.apodo ? `${j.nombre} · ` : ''}@{j.username}
          </p>
          {rch.n >= 2 && (
            <p className="chico">
              {rch.tipo === 'G' ? '🔥' : '💀'} Racha de {rch.n} {rch.tipo === 'G' ? 'victorias' : 'derrotas'}
            </p>
          )}
          {yo?.id === id && (
            <Link to="/perfil" className="link-chico">
              Editar mi perfil
            </Link>
          )}
        </div>
      </header>

      {j.video_festejo && (
        <section className="mvp-video">
          <VideoFestejo jugador={j} />
          <div>
            <small className="muted">Así festeja cuando sale MVP</small>
          </div>
        </section>
      )}

      {!faltaMigracion && (
        <div className="fila-chips">
          <Link to="/tablas?ver=timba" className="tarjeta mini">
            🎰 Reputación: <b>{saldo[id] ?? getReglas().reputacion_inicial}</b>
            {(() => {
              const n = netoApuestas(movimientos, (m) => m.jugador_id === id)[id] || 0;
              const mejor = batacazos(apuestas.filter((a) => a.jugador_id === id), movimientos)[0];
              return (
                <small className="muted">
                  {' '}
                  · {n > 0 ? '+' : ''}
                  {n} apostando{mejor ? ` · mejor batacazo ${fmtX(mejor.x)}` : ''}
                  {prestamosActivos.some((p) => p.deudor_id === id && !p.prestamista_id) ? ' · 🦈 le debe a Arieta' : ''}
                </small>
              );
            })()}
          </Link>
          <ContadorHuevos jugadorId={id} />
        </div>
      )}

      <SelectorPeriodo valor={anio} onCambio={setAnio} partidas={todas} />

      <div className="stats-grid">
        <div>
          <b>{fila?.pj || 0}</b>
          <small>Jugadas</small>
        </div>
        <div>
          <b>{fila?.pg || 0}</b>
          <small>Ganadas</small>
        </div>
        <div>
          <b>{fila?.pct || 0}%</b>
          <small>Victorias</small>
        </div>
        <div>
          <b>{fila?.elo || 1000}</b>
          <small>Ranking</small>
        </div>
        <div>
          <b>{fila?.mvps || 0}</b>
          <small>🏅 MVPs</small>
        </div>
        <div>
          <b>{fila?.anchos || 0}</b>
          <small>⚔️ Anchos</small>
        </div>
        <div>
          <b>{coronas}</b>
          <small>👑 Coronas</small>
        </div>
        <div>
          <b>{morcillas}</b>
          <small>🌭 Morcillas</small>
        </div>
      </div>

      <div className="destacados">
        <Destacado icono="🤝" titulo="Mejor compañero" r={dest.mejorCompanero} detalle={(r) => `${r.pct}% en ${r.pj}`} />
        <Destacado icono="🙈" titulo="Peor compañero" r={dest.peorCompanero} detalle={(r) => `${r.pct}% en ${r.pj}`} />
        <Destacado icono="🪓" titulo="Su verdugo" r={dest.verdugo} detalle={(r) => `le ganó ${r.pp}`} />
        <DestacadoVarios
          icono="👨‍👦"
          titulo="Papá de"
          lista={dest.papaDe}
          detalle={(r) => `${r.pg}-${r.pp}`}
          vacio="Todavía no es papá de nadie"
        />
      </div>

      <div className="tabs-scroll">
      <Tabs
        opciones={[
          ['companeros', 'Con quién jugó'],
          ['rivales', 'A quiénes les jugó'],
          ['pica', 'Pica-pica'],
          ['logros', 'Logros'],
        ]}
        valor={tab}
        onCambio={setTab}
      />
      </div>

      {tab === 'companeros' && <ListaRelacion filas={cr.companeros} partidas={ps} tipo="comp" />}
      {tab === 'rivales' && <ListaRelacion filas={cr.rivales} partidas={ps} tipo="riv" />}

      {tab === 'pica' && (
        <>
          <div className="destacados">
            <DestacadoVarios
              icono="👨‍👦"
              titulo="Papá de (pica-pica)"
              lista={pica.papaDe}
              detalle={(r) => `${r.ganadas}-${r.perdidas} en cruces`}
              vacio="Todavía no es papá de nadie"
            />
            <DestacadoVarios
              icono="👶"
              titulo="Hijo de (pica-pica)"
              lista={pica.hijoDe}
              detalle={(r) => `${r.perdidas}-${r.ganadas} en cruces`}
              vacio="No es hijo de nadie"
            />
          </div>
          {pica.lista.length ? (
            pica.lista
              .sort((a, b) => b.jugadas - a.jugadas)
              .map((c) => (
                <div key={c.id} className="fila-jugador">
                  <NombreJugador id={c.id} avatar />
                  <span className="crece" />
                  <span className="chico">
                    {c.jugadas} cruces · <b className="txt-ok">{c.ganadas}G</b> · <b className="txt-mal">{c.perdidas}P</b> · {c.puntosSacados}–{c.puntosRecibidos} pts
                  </span>
                </div>
              ))
          ) : (
            <Vacio>Todavía no jugó pica-pica.</Vacio>
          )}
        </>
      )}

      {tab === 'logros' && (
        <div className="grilla-logros">
          {logros.map((l) => (
            <div
              key={l.id}
              className={`logro ${l.obtenido ? 'ok' : ''}`}
              title={l.desc}
              onClick={() => l.obtenido && setCompartir({ icono: l.icono, titulo: l.nombre, ids: [id], texto: l.desc, pie: 'Logro desbloqueado', nombre: `logro-${l.id}` })}
            >
              <span className="logro-icono">{l.icono}</span>
              <b>{l.nombre}</b>
              <small>{l.desc}</small>
            </div>
          ))}
        </div>
      )}

      <section>
        <div className="fila-titulo">
          <h3>Últimas partidas</h3>
          <Link to={`/wrapped/${new Date().getFullYear()}?j=${id}`} className="link-chico">
            🎁 Su año en el truco
          </Link>
        </div>
        {ultimas.map((p) => (
          <Link key={p.id} to={`/partida/${p.id}`} className="fila-partida">
            <span className={gano(p, id) ? 'txt-ok' : 'txt-mal'}>{gano(p, id) ? 'G' : 'P'}</span>
            <span>{MODALIDADES[p.modalidad]}</span>
            <span>
              {p.resumen.puntos.A}–{p.resumen.puntos.B}
            </span>
            <small className="muted">{fechaLinda(p.finished_at)}</small>
          </Link>
        ))}
        {!ultimas.length && <Vacio>Sin partidas todavía.</Vacio>}
      </section>
      {compartir && <ModalCompartir {...compartir} onCerrar={() => setCompartir(null)} />}
    </div>
  );
}
