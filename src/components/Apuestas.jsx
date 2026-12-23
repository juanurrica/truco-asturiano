import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { equiposDesdeAsientos } from '../lib/engine.js';
import { cuotas, topeApuesta, fmtX, bolsaPorJugador } from '../lib/timba.js';
import { getReglas } from '../lib/reglas.js';
import { Equipo, NombreJugador } from './ui.jsx';

// Panel de apuestas de una partida en juego. Abiertas hasta el primer punto.
export function PanelApuestas({ partida, hayPuntos }) {
  const { yo, apuestas, saldo, recargar, faltaMigracion } = useDatos();
  const [equipo, setEquipo] = useState(null);
  const [monto, setMonto] = useState(0);
  const [msg, setMsg] = useState(null);
  const [enviando, setEnviando] = useState(false);
  if (faltaMigracion) return null;

  const R = getReglas();
  const eq = equiposDesdeAsientos(partida.asientos);
  const mias = apuestas.filter((a) => a.partida_id === partida.id);
  const c = cuotas(mias, eq.A.length, R);
  const miApuesta = mias.find((a) => a.jugador_id === yo?.id);
  const juego = partida.asientos.includes(yo?.id);
  const cerradas = partida.apuestas_cerradas || hayPuntos;
  const miSaldo = saldo[yo?.id] ?? R.reputacion_inicial;
  const tope = topeApuesta(miSaldo, R);
  const montos = [10, 50, 100, 200].filter((m) => m <= tope);

  const apostar = async () => {
    setMsg(null);
    if (!equipo) return setMsg('Elegí a quién le apostás.');
    if (!monto || monto % 10) return setMsg('Se apuesta de a 10.');
    setEnviando(true);
    const { error } = await supabase.rpc('apostar', { p_partida: partida.id, p_equipo: equipo, p_monto: monto });
    setEnviando(false);
    if (error) return setMsg(error.message);
    setEquipo(null);
    setMonto(0);
    recargar();
  };

  if (!mias.length && cerradas) return null;

  return (
    <section className="panel-apuestas">
      <div className="fila-titulo">
        <h3>🎰 {cerradas ? 'Apuestas cerradas' : 'Apuestas abiertas'}</h3>
        <span className="chip">Pozo {c.total}</span>
      </div>
      <div className="lados-apuesta">
        {['A', 'B'].map((k) => (
          <button
            key={k}
            type="button"
            className={`lado eq-${k} ${equipo === k ? 'sel' : ''}`}
            disabled={cerradas || juego || Boolean(miApuesta)}
            onClick={() => setEquipo(k)}
          >
            <Equipo ids={eq[k]} />
            <b>{c.porLado[k] || 0}</b>
            <small>{c.porLado[k] ? `paga ${fmtX(c.paga(k))}` : 'nadie todavía'}</small>
          </button>
        ))}
      </div>

      {miApuesta && (
        <p className="aviso">
          Le pusiste <b>{miApuesta.monto}</b> a <Equipo ids={eq[miApuesta.equipo]} />.
          {c.paga(miApuesta.equipo) && ` Si ganan cobrás unos ${Math.floor((miApuesta.monto * c.paga(miApuesta.equipo)) / 10) * 10}.`}
        </p>
      )}
      {juego && !cerradas && (
        <p className="muted chico">
          Los que juegan no apuestan. Si ganan, cada uno se lleva el {R.bolsa_por_jugador}% del pozo (ahora serían {bolsaPorJugador(c.total, eq.A.length, R)}).
        </p>
      )}
      {!juego && !miApuesta && !cerradas && (
        <>
          <p className="muted chico">
            Tenés {miSaldo} · podés apostar hasta {tope}. Cierran con el primer punto.{' '}
            <Link to="/tablas?ver=timba" className="link-chico">
              Ver la timba
            </Link>
          </p>
          {tope >= 10 ? (
            <>
              <div className="fila-botones">
                {montos.map((m) => (
                  <button key={m} className={`btn chico ${monto === m ? 'btn-primario' : ''}`} onClick={() => setMonto(m)}>
                    {m}
                  </button>
                ))}
                {tope > 0 && (
                  <button className={`btn chico ${monto === tope ? 'btn-primario' : ''}`} onClick={() => setMonto(tope)}>
                    Tope {tope}
                  </button>
                )}
              </div>
              <div className="fila">
                <input
                  inputMode="numeric"
                  value={monto || ''}
                  onChange={(e) => setMonto(Number(e.target.value.replace(/\D/g, '')))}
                  placeholder="Otro (de a 10)"
                />
                <button className="btn btn-primario" onClick={apostar} disabled={enviando}>
                  Apostar
                </button>
              </div>
            </>
          ) : (
            <p className="aviso">
              No te alcanza para apostar. Pedile prestado a un amigo o a Arieta en la{' '}
              <Link to="/tablas?ver=timba">Timba</Link>.
            </p>
          )}
          {msg && <p className="aviso">{msg}</p>}
        </>
      )}

      {mias.length > 0 && (
        <div className="lista-apuestas">
          {mias.map((a) => (
            <span key={a.id} className="chip">
              <NombreJugador id={a.jugador_id} link={false} /> {a.monto} → {a.equipo}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

// Resultado de las apuestas en el resumen de una partida terminada.
export function ResultadoApuestas({ partida, ganador }) {
  const { apuestas, movimientos, resultadosApuestas } = useDatos();
  const mias = resultadosApuestas.filter((a) => a.partida_id === partida.id);
  if (!mias.length) return null;
  const eq = equiposDesdeAsientos(partida.asientos);
  const bolsas = movimientos.filter((m) => m.partida_id === partida.id && m.tipo === 'bolsa');
  const total = apuestas.filter((a) => a.partida_id === partida.id).reduce((s, a) => s + a.monto, 0);
  const liquidada = mias.some((a) => a.liquidada);
  return (
    <section className="panel-apuestas">
      <div className="fila-titulo">
        <h3>🎰 Apuestas</h3>
        <span className="chip">Pozo {total}</span>
      </div>
      {!liquidada && <p className="muted chico">Pagando…</p>}
      {mias.map((a) => (
        <div key={a.id} className="fila-apuesta">
          <NombreJugador id={a.jugador_id} avatar size={24} />
          <span className="muted chico">
            {a.monto} a <Equipo ids={eq[a.equipo]} />
          </span>
          <b className={a.cobro > a.monto ? 'txt-ok' : a.cobro < a.monto ? 'txt-mal' : ''}>
            {liquidada ? (a.cobro > a.monto ? `+${a.cobro - a.monto} (${fmtX(a.x)})` : a.cobro === a.monto ? '±0' : `−${a.monto - a.cobro}`) : ''}
          </b>
        </div>
      ))}
      {bolsas.length > 0 && (
        <p className="chico">
          💰 Bolsa de los ganadores:{' '}
          {bolsas.map((b, i) => (
            <span key={b.id}>
              {i > 0 && ', '}
              <NombreJugador id={b.jugador_id} link={false} /> +{b.monto}
            </span>
          ))}
        </p>
      )}
      {liquidada && ganador && !mias.some((a) => a.equipo === ganador) && <p className="muted chico">Nadie le apostó al ganador: se devolvió el pozo.</p>}
    </section>
  );
}
