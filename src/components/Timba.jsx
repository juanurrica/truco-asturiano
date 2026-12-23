import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { getReglas } from '../lib/reglas.js';
import { topeApuesta, timberoYFundido, batacazos, fmtX } from '../lib/timba.js';
import { nombreCorto, fechaLinda } from '../lib/util.js';
import { Avatar, Modal, NombreJugador, Vacio } from './ui.jsx';
import { ArietaDibujo, FRASE_ARIETA } from './Arieta.jsx';
import { ModalCompartir } from './Compartir.jsx';

function PedirPrestamo({ onCerrar }) {
  const { yo, jugadores, saldo, recargar } = useDatos();
  const [a, setA] = useState('');
  const [monto, setMonto] = useState(100);
  const [msg, setMsg] = useState(null);
  const candidatos = jugadores.filter((j) => j.activo && j.user_id && j.id !== yo?.id).sort((x, y) => (saldo[y.id] || 0) - (saldo[x.id] || 0));
  const pedir = async () => {
    if (!a) return setMsg('Elegí a quién le pedís.');
    const { error } = await supabase.rpc('pedir_prestamo', { p_prestamista: a, p_monto: monto });
    if (error) return setMsg(error.message);
    recargar();
    onCerrar();
  };
  return (
    <Modal titulo="Pedir prestado" onCerrar={onCerrar}>
      <p className="muted chico">
        Le llega el pedido y elige el interés. Si acepta, de lo que vayas ganando se descuenta la mitad hasta que le devuelvas todo.
      </p>
      <label>
        ¿A quién?
        <select value={a} onChange={(e) => setA(e.target.value)}>
          <option value="">— elegir —</option>
          {candidatos.map((j) => (
            <option key={j.id} value={j.id}>
              {nombreCorto(j)} (tiene {saldo[j.id]})
            </option>
          ))}
        </select>
      </label>
      <div className="fila-botones">
        {[50, 100, 200, 300].map((m) => (
          <button key={m} className={`btn chico ${monto === m ? 'btn-primario' : ''}`} onClick={() => setMonto(m)}>
            {m}
          </button>
        ))}
      </div>
      {msg && <p className="aviso">{msg}</p>}
      <button className="btn btn-primario btn-bloque" onClick={pedir}>
        Pedir {monto}
      </button>
    </Modal>
  );
}

function ResponderPrestamo({ prestamo, onCerrar }) {
  const { recargar } = useDatos();
  const [interes, setInteres] = useState(10);
  const [msg, setMsg] = useState(null);
  const responder = async (acepta) => {
    const { error } = await supabase.rpc('responder_prestamo', { p_prestamo: prestamo.id, p_acepta: acepta, p_interes: interes });
    if (error) return setMsg(error.message);
    recargar();
    onCerrar();
  };
  const devuelve = prestamo.monto + Math.ceil((prestamo.monto * interes) / 100 / 10) * 10;
  return (
    <Modal titulo="Te piden prestado" onCerrar={onCerrar}>
      <p>
        <NombreJugador id={prestamo.deudor_id} link={false} /> te pide <b>{prestamo.monto}</b>.
      </p>
      <p className="muted chico">¿Con cuánto de interés?</p>
      <div className="fila-botones">
        {[0, 10, 20, 30, 50].map((n) => (
          <button key={n} className={`btn chico ${interes === n ? 'btn-primario' : ''}`} onClick={() => setInteres(n)}>
            {n}%
          </button>
        ))}
      </div>
      <p className="chico">Te va a devolver {devuelve}.</p>
      {msg && <p className="aviso">{msg}</p>}
      <div className="fila-botones grande">
        <button className="btn btn-si" onClick={() => responder(true)}>
          Prestar
        </button>
        <button className="btn btn-no" onClick={() => responder(false)}>
          No
        </button>
      </div>
    </Modal>
  );
}

export default function Timba({ anio }) {
  const { yo, jugadores, saldo, prestamos = [], prestamosActivos = [], movimientos = [], apuestas = [], torneos, faltaMigracion, recargar } = useDatos();
  const [pidiendo, setPidiendo] = useState(false);
  const [respondiendo, setRespondiendo] = useState(null);
  const [arieta, setArieta] = useState(false);
  const [msg, setMsg] = useState(null);
  const [compartir, setCompartir] = useState(null);
  const R = getReglas();

  const filtro = (m) => !anio || new Date(m.created_at).getFullYear() === Number(anio);
  const { timbero, fundido, neto } = useMemo(() => timberoYFundido(movimientos, filtro), [movimientos, anio]); // eslint-disable-line react-hooks/exhaustive-deps
  const netoPor = Object.fromEntries(neto.map((n) => [n.id, n.neto]));
  const bat = useMemo(() => batacazos(apuestas, movimientos).filter(filtro).slice(0, 5), [apuestas, movimientos, anio]); // eslint-disable-line react-hooks/exhaustive-deps

  if (faltaMigracion)
    return <p className="aviso">La timba se activa cuando el admin corre la migración de la versión 2 en Supabase.</p>;

  const miSaldo = saldo[yo?.id] ?? R.reputacion_inicial;
  const misDeudas = prestamosActivos.filter((p) => p.deudor_id === yo?.id);
  const meDeben = prestamosActivos.filter((p) => p.prestamista_id === yo?.id);
  const pedidosAMi = prestamos.filter((p) => p.prestamista_id === yo?.id && p.estado === 'pedido');
  const debeArieta = misDeudas.some((p) => !p.prestamista_id);
  const puedeArieta = miSaldo < R.arieta_umbral && !debeArieta;
  const ranking = jugadores.filter((j) => j.activo).sort((a, b) => (saldo[b.id] ?? 0) - (saldo[a.id] ?? 0));
  const torneosAbiertos = torneos.filter((t) => t.estado === 'en_curso' && !t.apuestas_cerradas);

  const pedirArieta = async () => {
    const { error } = await supabase.rpc('pedir_arieta');
    if (error) setMsg(error.message);
    else {
      setArieta(false);
      recargar();
    }
  };

  return (
    <section>
      <div className="tarjeta mi-timba">
        <small className="muted">Tu reputación</small>
        <div className="mt-saldo">{miSaldo}</div>
        <small className="muted">
          Podés apostar hasta {topeApuesta(miSaldo, R)} por partida · {netoPor[yo?.id] > 0 ? '+' : ''}
          {netoPor[yo?.id] || 0} apostando {anio ? `en ${anio}` : 'en total'}
        </small>
        {misDeudas.map((p) => (
          <p key={p.id} className="chico">
            {p.prestamista_id ? (
              <>
                Le debés <b>{p.falta}</b> a <NombreJugador id={p.prestamista_id} link={false} />
              </>
            ) : (
              <>
                🦈 Le debés <b>{p.falta}</b> a Arieta
              </>
            )}
          </p>
        ))}
        {meDeben.map((p) => (
          <p key={p.id} className="chico">
            <NombreJugador id={p.deudor_id} link={false} /> te debe <b>{p.falta}</b>
          </p>
        ))}
        <div className="fila-botones">
          <button className="btn" onClick={() => setPidiendo(true)}>
            🤝 Pedir prestado
          </button>
          <button className="btn" onClick={() => setArieta(true)}>
            🦈 Arieta
          </button>
        </div>
      </div>

      {pedidosAMi.map((p) => (
        <button key={p.id} className="tarjeta mini aviso-pedido" onClick={() => setRespondiendo(p)}>
          💌 <NombreJugador id={p.deudor_id} link={false} /> te pide {p.monto} prestado · tocá para responder
        </button>
      ))}

      {torneosAbiertos.map((t) => (
        <Link key={t.id} to={`/torneo/${t.id}`} className="tarjeta mini">
          🏆 Apuestas abiertas al subcampeón de <b>{t.nombre}</b>
        </Link>
      ))}

      <div className="podio-jornada">
        <div className="tarjeta tarjeta-rey">
          <span className="corona">🎰</span>
          <small>El Timbero</small>
          {timbero ? <NombreJugador id={timbero.id} avatar link={false} /> : <span>—</span>}
          {timbero && <small>+{timbero.neto} apostando</small>}
          {timbero && (
            <button
              className="btn-icono chico"
              onClick={() => setCompartir({ icono: '🎰', titulo: 'El Timbero', ids: [timbero.id], texto: `Ganó ${timbero.neto} apostando`, pie: anio || 'Histórico', nombre: 'timbero' })}
            >
              📤
            </button>
          )}
        </div>
        <div className="tarjeta tarjeta-morcilla">
          <span className="corona">💸</span>
          <small>El Fundido</small>
          {fundido ? <NombreJugador id={fundido.id} avatar link={false} /> : <span>—</span>}
          {fundido && <small>{fundido.neto} apostando</small>}
          {fundido && (
            <button
              className="btn-icono chico"
              onClick={() => setCompartir({ icono: '💸', titulo: 'El Fundido', ids: [fundido.id], texto: `Perdió ${-fundido.neto} apostando`, pie: anio || 'Histórico', nombre: 'fundido' })}
            >
              📤
            </button>
          )}
        </div>
      </div>

      <h3>Ranking de reputación</h3>
      <div className="lista">
        {ranking.map((j, i) => (
          <Link key={j.id} to={`/jugador/${j.id}`} className="fila-jugador">
            <span className="pos-timba">{i + 1}</span>
            <Avatar jugador={j} size={30} />
            <span className="crece">
              <b>{nombreCorto(j)}</b>
              {prestamosActivos.some((p) => p.deudor_id === j.id && !p.prestamista_id) && ' 🦈'}
            </span>
            <span className="chico muted">{netoPor[j.id] ? `${netoPor[j.id] > 0 ? '+' : ''}${netoPor[j.id]}` : ''}</span>
            <b>{saldo[j.id] ?? R.reputacion_inicial}</b>
          </Link>
        ))}
      </div>

      <h3>🤑 Batacazos</h3>
      {!bat.length && <Vacio>Todavía nadie dio un batacazo.</Vacio>}
      {bat.map((b) => (
        <div key={b.id} className="fila-apuesta">
          <NombreJugador id={b.jugador_id} avatar size={24} />
          <span className="muted chico">
            apostó {b.monto} · cobró {b.cobro} · {fechaLinda(b.created_at)}
          </span>
          <b className="txt-ok">{fmtX(b.x)}</b>
          <button
            className="btn-icono chico"
            onClick={() => setCompartir({ icono: '🤑', titulo: '¡Batacazo!', ids: [b.jugador_id], texto: `Apostó ${b.monto} y cobró ${b.cobro} (${fmtX(b.x)})`, pie: fechaLinda(b.created_at), nombre: 'batacazo' })}
          >
            📤
          </button>
        </div>
      ))}

      {prestamosActivos.length > 0 && (
        <>
          <h3>Quién le debe a quién</h3>
          {prestamosActivos.map((p) => (
            <p key={p.id} className="chico">
              <NombreJugador id={p.deudor_id} link={false} /> le debe <b>{p.falta}</b> a {p.prestamista_id ? <NombreJugador id={p.prestamista_id} link={false} /> : '🦈 Arieta'}
            </p>
          ))}
        </>
      )}

      <p className="muted chico">
        Es reputación, no plata. Se apuesta de a 10, hasta el {R.tope_apuesta_pct}% de lo que tenés. Los que juegan no apuestan: si ganan se llevan el{' '}
        {R.bolsa_por_jugador}% del pozo cada uno.
      </p>

      {pidiendo && <PedirPrestamo onCerrar={() => setPidiendo(false)} />}
      {respondiendo && <ResponderPrestamo prestamo={respondiendo} onCerrar={() => setRespondiendo(null)} />}
      {compartir && <ModalCompartir {...compartir} onCerrar={() => setCompartir(null)} />}
      {arieta && (
        <Modal titulo="Arieta" onCerrar={() => setArieta(false)}>
          <div className="centrado arieta-modal">
            <ArietaDibujo size={150} />
            <p className="frase-arieta">“{FRASE_ARIETA}”</p>
            <p className="chico">
              Te presta {R.arieta_monto} y le devolvés {R.arieta_devolver}. Solo al que tiene menos de {R.arieta_umbral} y no le debe nada. Mientras le debés, llevás el 🦈 al lado del nombre.
            </p>
            {debeArieta ? (
              <p className="aviso">Todavía le debés. Arieta no olvida.</p>
            ) : puedeArieta ? (
              <button className="btn btn-primario btn-bloque" onClick={pedirArieta}>
                Aceptar el trato
              </button>
            ) : (
              <p className="aviso">Con {miSaldo} Arieta no te atiende: vení cuando estés en las últimas.</p>
            )}
            {msg && <p className="aviso">{msg}</p>}
          </div>
        </Modal>
      )}
    </section>
  );
}
