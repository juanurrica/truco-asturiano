import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase.js';
import { useDatos } from '../lib/store.jsx';
import { equiposDesdeAsientos } from '../lib/engine.js';
import { Equipo, Tabs, Vacio } from '../components/ui.jsx';
import { fechaLinda } from '../lib/util.js';

export default function Deudas() {
  const { deudas, partidas, recargar, esAdmin } = useDatos();
  const [tab, setTab] = useState('pend');
  const lista = deudas.filter((d) => (tab === 'pend' ? !d.pagada : d.pagada));

  const marcar = async (d) => {
    await supabase.from('deudas').update({ pagada: !d.pagada }).eq('id', d.id);
    recargar();
  };
  const borrar = async (d) => {
    if (!confirm('¿Borrar esta deuda?')) return;
    await supabase.from('deudas').delete().eq('id', d.id);
    recargar();
  };

  // Ranking de deudores (pendientes)
  const conteo = {};
  for (const d of deudas.filter((x) => !x.pagada)) {
    const p = partidas.find((x) => x.id === d.partida_id);
    if (!p) continue;
    for (const id of equiposDesdeAsientos(p.asientos)[d.equipo_deudor]) conteo[id] = (conteo[id] || 0) + 1;
  }
  const top = Object.entries(conteo).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div className="pagina">
      <h1>💸 ¿Quién paga?</h1>
      {top.length > 0 && (
        <div className="tarjeta">
          <b>Los más deudores</b>
          {top.map(([id, n]) => (
            <p key={id}>
              <Equipo ids={[id]} /> — {n} pendiente{n > 1 ? 's' : ''}
            </p>
          ))}
        </div>
      )}
      <Tabs
        opciones={[
          ['pend', 'Pendientes'],
          ['pagas', 'Pagadas'],
        ]}
        valor={tab}
        onCambio={setTab}
      />
      {!lista.length && <Vacio>{tab === 'pend' ? 'Nadie debe nada. Por ahora.' : 'Todavía no se pagó nada.'}</Vacio>}
      {lista.map((d) => {
        const p = partidas.find((x) => x.id === d.partida_id);
        const ids = p ? equiposDesdeAsientos(p.asientos)[d.equipo_deudor] : [];
        return (
          <div key={d.id} className="tarjeta deuda">
            <p>
              <Equipo ids={ids} /> debe <b>{d.detalle}</b>
            </p>
            <small className="muted">
              {fechaLinda(d.created_at)} · {p && <Link to={`/partida/${p.id}`}>ver partida</Link>}
            </small>
            <div className="fila-botones">
              <button className="btn" onClick={() => marcar(d)}>
                {d.pagada ? 'Marcar pendiente' : '✅ Pagó'}
              </button>
              {esAdmin && (
                <button className="btn btn-suave" onClick={() => borrar(d)}>
                  Borrar
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
