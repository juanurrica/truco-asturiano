import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { equiposDesdeAsientos, enBuenas, asientoMano, manoDelCruce, eventosActivos } from '../lib/engine.js';
import { tieneMalas } from '../lib/reglas.js';
import { PanelApuestas } from './Apuestas.jsx';
import { nuevoEvento, cerrarPartida } from '../lib/partidas.js';
import { nombreCorto, sonidoFestejo, vibrar, MODALIDADES } from '../lib/util.js';
import { Equipo, Modal, NombreJugador, Palitos } from './ui.jsx';
import Mesa from './Mesa.jsx';
import CantoModal from './CantoModal.jsx';

function PanelCantos({ onAbrir, compacto }) {
  return (
    <div className={`panel-cantos ${compacto ? 'compacto' : ''}`}>
      <button className="btn btn-canto" onClick={() => onAbrir('envido')}>
        Envido
      </button>
      <button className="btn btn-canto" onClick={() => onAbrir('truco')}>
        Truco
      </button>
      <button className="btn btn-canto suave" onClick={() => onAbrir('simple')}>
        Sin truco / mazo (1)
      </button>
    </div>
  );
}

export default function Anotador({ partida, eventos, estado, soloLectura, onEvento, onCambioPartida }) {
  const { yo, jugadores, jugadorPorId, esAdmin, torneoPartidos, torneoEquipos, torneos, recargar } = useDatos();
  const nav = useNavigate();
  const [modal, setModal] = useState(null); // { tipo, cruce }
  const [festejo, setFestejo] = useState(null);
  const [menu, setMenu] = useState(false);
  const [verMesa, setVerMesa] = useState(false);
  const [cambiandoRep, setCambiandoRep] = useState(false);
  const vistos = useRef(new Set(eventos.map((e) => e.id)));
  const [tomando, setTomando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const eraAnotador = useRef(!soloLectura);
  const R = estado.reglas;
  const hayPuntos = estado.puntos.A + estado.puntos.B > 0;

  // Si otro toma el anotador, me avisa y paso a mirar.
  useEffect(() => {
    if (eraAnotador.current && soloLectura) setAviso(`Ahora anota ${nombreCorto(jugadorPorId[partida.anotador_id])}. Pasaste a mirar.`);
    eraAnotador.current = !soloLectura;
  }, [soloLectura, partida.anotador_id, jugadorPorId]);

  const tomarAnotador = async () => {
    const { error } = await supabase.rpc('tomar_anotador', { p_partida: partida.id });
    if (error) {
      // Sin la migración v2, el admin o el anotador lo pasan desde el menú
      setAviso('No se pudo tomar el anotador: ' + error.message);
    } else onCambioPartida({ anotador_id: yo.id });
    setTomando(false);
  };

  const n = partida.asientos.length;
  const equipos = equiposDesdeAsientos(partida.asientos);
  const mano = estado.manos[estado.manos.length - 1];
  const obj = partida.puntos_objetivo;

  // Festejo de Falta Envido (también para quien mira en vivo).
  useEffect(() => {
    for (const e of eventos) {
      if (vistos.current.has(e.id)) continue;
      vistos.current.add(e.id);
      if (e.tipo === 'envido' && e.payload?.querido && e.payload.cadena?.includes('F')) {
        const j = e.payload.jugador || (e.payload.cruce != null ? mano?.cruces?.[e.payload.cruce]?.[e.payload.equipo] : null);
        setFestejo({ tipo: 'falta', jugador: j, equipo: e.payload.equipo });
        sonidoFestejo();
        setTimeout(() => setFestejo(null), 3500);
      }
      if (e.tipo === 'momento' && e.payload?.tipo === 'ancho_espada') {
        setFestejo({ tipo: 'ancho', jugador: e.payload.jugador });
        setTimeout(() => setFestejo(null), 2500);
      }
    }
  }, [eventos, mano]);

  const emitir = (tipo, payload) => {
    vibrar();
    const ev = nuevoEvento(partida, eventos, yo, tipo, payload);
    onEvento(ev);
  };

  const deshacer = () => {
    const activos = eventosActivos(eventos);
    const ultimo = activos[activos.length - 1];
    if (ultimo) emitir('deshacer', { target: ultimo.id });
  };

  const confirmarCanto = (payload) => {
    const t = modal.tipo;
    setModal(null);
    if (t === 'ancho_espada' || t === 'ancho_perdido') emitir('momento', payload);
    else if (t === 'simple') emitir('mano_simple', payload);
    else emitir(t, payload);
  };

  const cerrar = async () => {
    const cambios = await cerrarPartida(partida, estado, { torneoPartidos, torneoEquipos, torneos });
    try {
      sessionStorage.setItem(`truco:festejar:${partida.id}`, '1');
    } catch {
      /* nada */
    }
    onCambioPartida(cambios);
    setTimeout(recargar, 1500);
  };

  const cambiarAnotador = async (id) => {
    await supabase.from('partidas').update({ anotador_id: id }).eq('id', partida.id);
    onCambioPartida({ anotador_id: id });
    setMenu(false);
  };

  const cancelar = async () => {
    if (!confirm('¿Cancelar esta partida? No va a contar para las tablas.')) return;
    await supabase.from('partidas').update({ estado: 'cancelada' }).eq('id', partida.id);
    await supabase.rpc('devolver_partida', { p_partida: partida.id }); // se devuelve lo apostado
    await recargar();
    nav('/');
  };

  const etiquetaFase = () => {
    if (partida.modalidad !== '3v3' || partida.pica === false) return null;
    if (mano.tipo === 'pica') return `🔀 Pica-pica · ronda ${estado.rondasPica + 1}`;
    if (estado.picaTerminado) return 'Todos contra todos (terminó el pica-pica)';
    if (estado.picaIniciado) return 'Todos contra todos · la próxima es pica-pica';
    return `Todos contra todos · pica-pica desde ${R.pica_inicio}`;
  };

  const ColEquipo = ({ eq }) => (
    <div className={`col-equipo eq-${eq} ${estado.ganador === eq ? 'ganador' : ''}`}>
      <div className="col-nombres">
        <Equipo ids={equipos[eq]} />
      </div>
      <div className="col-puntos">{estado.puntos[eq]}</div>
      <div className="col-estado">{tieneMalas(obj) ? (enBuenas(estado.puntos[eq], obj) ? 'en buenas' : 'en malas') : `a ${obj}`}</div>
      <Palitos puntos={estado.puntos[eq]} objetivo={obj} />
      {!soloLectura && (
        <div className="ajustes">
          <button className="btn btn-ajuste" onClick={() => emitir('ajuste', { equipo: eq, delta: -1 })} aria-label={`Restar 1 al equipo ${eq}`}>
            −1
          </button>
          <button className="btn btn-ajuste" onClick={() => emitir('ajuste', { equipo: eq, delta: 1 })} aria-label={`Sumar 1 al equipo ${eq}`}>
            +1
          </button>
        </div>
      )}
    </div>
  );

  const repartidorId = partida.asientos[estado.repartidor];
  const manoId = partida.asientos[asientoMano(estado.repartidor, n)];

  return (
    <div className="anotador">
      <div className="anotador-cab">
        <button className="btn-icono" onClick={() => nav('/')} aria-label="Volver">
          ←
        </button>
        <div className="centro">
          <b>{MODALIDADES[partida.modalidad]} a {obj}</b>
          {soloLectura && <span className="chip chip-vivo">En vivo</span>}
        </div>
        <button className="btn-icono" onClick={() => setMenu(true)} aria-label="Opciones">
          ⋯
        </button>
      </div>

      <div className="marcador">
        <ColEquipo eq="A" />
        <ColEquipo eq="B" />
      </div>

      {estado.ganador ? (
        <div className="banner-ganador">
          <h2>🏆 ¡Ganó el Equipo {estado.ganador}!</h2>
          <Equipo ids={equipos[estado.ganador]} />
          {!soloLectura && (
            <>
              <button className="btn btn-primario btn-grande btn-bloque" onClick={cerrar}>
                Cerrar partida y ver el resumen
              </button>
              <p className="muted chico">¿Se anotó mal? Usá −1 o Deshacer antes de cerrar.</p>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="info-mano">
            <span>Mano {estado.manos.length}</span>
            {etiquetaFase() && <span className={`chip ${mano.tipo === 'pica' ? 'chip-oro' : ''}`}>{etiquetaFase()}</span>}
            <button className="info-reparto" onClick={() => !soloLectura && setCambiandoRep(true)}>
              🃏 Reparte <b>{nombreCorto(jugadorPorId[repartidorId])}</b> · ✋ Mano <b>{nombreCorto(jugadorPorId[manoId])}</b>
            </button>
          </div>

          {!soloLectura &&
            (mano.tipo === 'pica' && mano.cruces ? (
              <div className="cruces">
                {mano.cruces.map((c, i) => (
                  <div key={i} className="cruce">
                    <div className="cruce-cab">
                      <span className="txt-a">
                        <NombreJugador id={c.A} link={false} />
                      </span>
                      <b>
                        {c.puntos.A} – {c.puntos.B}
                      </b>
                      <span className="txt-b">
                        <NombreJugador id={c.B} link={false} />
                      </span>
                    </div>
                    <small className="muted">✋ Mano: {nombreCorto(jugadorPorId[manoDelCruce(c, estado.repartidor, n)])}</small>
                    <PanelCantos compacto onAbrir={(tipo) => setModal({ tipo, cruce: i })} />
                  </div>
                ))}
              </div>
            ) : (
              <PanelCantos onAbrir={(tipo) => setModal({ tipo, cruce: null })} />
            ))}

          {soloLectura && mano.tipo === 'pica' && mano.cruces && (
            <div className="cruces">
              {mano.cruces.map((c, i) => (
                <div key={i} className="cruce cruce-cab">
                  <NombreJugador id={c.A} link={false} />
                  <b>
                    {c.puntos.A} – {c.puntos.B}
                  </b>
                  <NombreJugador id={c.B} link={false} />
                </div>
              ))}
            </div>
          )}

          {!soloLectura && (
            <div className="panel-momentos">
              <button className="btn btn-momento" onClick={() => setModal({ tipo: 'ancho_espada', cruce: null })}>
                ⚔️ ¡Le salió el ancho de espada!
              </button>
              <button className="btn btn-momento suave" onClick={() => setModal({ tipo: 'ancho_perdido', cruce: null })}>
                🛡️ Le ganaron al ancho
              </button>
            </div>
          )}
        </>
      )}

      {!soloLectura && (
        <div className="barra-acciones">
          <button className="btn" onClick={deshacer}>
            ↩ Deshacer
          </button>
          {!estado.ganador && (
            <button className="btn btn-primario" onClick={() => emitir('fin_mano', {})}>
              {mano.tipo === 'pica' ? 'Terminar ronda de pica-pica ✓' : 'Terminar mano ✓'}
            </button>
          )}
        </div>
      )}

      {soloLectura && !estado.ganador && (
        <div className="tomar-anotador">
          <p className="muted chico">
            Estás mirando en vivo. Anota <NombreJugador id={partida.anotador_id} link={false} />.
          </p>
          <button className="btn btn-bloque" onClick={() => setTomando(true)}>
            ✋ Anotar esta partida
          </button>
        </div>
      )}

      <PanelApuestas partida={partida} hayPuntos={hayPuntos} />

      {aviso && (
        <div className="toast" onClick={() => setAviso(null)}>
          {aviso}
        </div>
      )}

      {tomando && (
        <Modal titulo="¿Tomás el anotador?" onCerrar={() => setTomando(false)}>
          <p>
            Vas a pasar a anotar vos. <NombreJugador id={partida.anotador_id} link={false} /> pasa a mirar.
          </p>
          <div className="fila-botones grande">
            <button className="btn btn-primario" onClick={tomarAnotador}>
              Sí, anoto yo
            </button>
            <button className="btn" onClick={() => setTomando(false)}>
              No
            </button>
          </div>
        </Modal>
      )}

      {modal && (
        <CantoModal
          tipo={modal.tipo}
          cruce={modal.cruce}
          mano={mano}
          partida={partida}
          estado={estado}
          onConfirmar={confirmarCanto}
          onCerrar={() => setModal(null)}
        />
      )}

      {cambiandoRep && (
        <Modal titulo="¿Quién reparte esta mano?" onCerrar={() => setCambiandoRep(false)}>
          <div className="centrado">
            <Mesa
              asientos={partida.asientos}
              repartidor={estado.repartidor}
              chica
              onTocar={(i) => {
                emitir('cambiar_repartidor', { asiento: i });
                setCambiandoRep(false);
              }}
            />
          </div>
        </Modal>
      )}

      {menu && (
        <Modal titulo="Opciones de la partida" onCerrar={() => setMenu(false)}>
          <button className="btn btn-bloque" onClick={() => { setVerMesa(true); setMenu(false); }}>
            🪑 Ver la mesa
          </button>
          {(partida.anotador_id === yo?.id || esAdmin) && (
            <label>
              Pasar el anotador a:
              <select value={partida.anotador_id || ''} onChange={(e) => cambiarAnotador(e.target.value)}>
                {jugadores
                  .filter((j) => j.activo && j.user_id)
                  .map((j) => (
                    <option key={j.id} value={j.id}>
                      {nombreCorto(j)}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {(partida.created_by === yo?.id || esAdmin) && (
            <button className="btn btn-bloque btn-peligro" onClick={cancelar}>
              Cancelar partida
            </button>
          )}
          <p className="muted chico">
            Falta Envido: en malas vale {R.falta_malas}, en buenas lo que le falta al que va ganando, y en pica-pica vale {R.falta_pica}. Pica-pica: arranca cuando un equipo llega a {R.pica_inicio}, se alterna con manos de todos contra todos y termina al completar una ronda con {R.pica_fin} o más.
          </p>
        </Modal>
      )}

      {verMesa && (
        <Modal titulo="La mesa" onCerrar={() => setVerMesa(false)}>
          <div className="centrado">
            <Mesa asientos={partida.asientos} repartidor={estado.repartidor} chica mostrarCruces={partida.modalidad === '3v3'} />
          </div>
        </Modal>
      )}

      {festejo && (
        <div className={`festejo festejo-${festejo.tipo}`} onClick={() => setFestejo(null)}>
          <div className="festejo-caja">
            <div className="festejo-icono">{festejo.tipo === 'falta' ? '💥' : '⚔️'}</div>
            <h2>{festejo.tipo === 'falta' ? '¡FALTA ENVIDO!' : '¡ANCHO DE ESPADA!'}</h2>
            {festejo.jugador ? <NombreJugador id={festejo.jugador} avatar link={false} size={56} /> : <p>Equipo {festejo.equipo}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
