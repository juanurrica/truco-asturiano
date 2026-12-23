-- =========================================================
-- Truco Asturiano · Migración a la versión 2
--
-- Pegá todo este archivo en Supabase > SQL Editor > Run, UNA vez.
-- Solo AGREGA cosas (tablas, columnas y funciones nuevas).
-- No borra ni cambia los usuarios, partidas ni nada de lo que ya existe.
-- Se puede correr dos veces sin problema.
-- =========================================================

-- ---------- Reglas del grupo (las cambia el admin desde la app) ----------
create table if not exists public.reglas (
  id int primary key default 1 check (id = 1),
  datos jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.jugadores(id) on delete set null
);
insert into public.reglas (id, datos) values (1, '{}') on conflict (id) do nothing;

-- ---------- Columnas nuevas ----------
alter table public.partidas add column if not exists reglas jsonb;                 -- reglas con las que se jugó
alter table public.partidas add column if not exists pica boolean not null default true;
alter table public.partidas add column if not exists apuestas_cerradas boolean not null default false;
alter table public.partidas add column if not exists borrada_at timestamptz;      -- papelera
alter table public.torneos add column if not exists apuestas_cerradas boolean not null default false;
alter table public.jornadas add column if not exists sorteo jsonb;                -- parejas de la noche

-- ---------- Apuestas (reputación, sin plata real) ----------
create table if not exists public.apuestas (
  id uuid primary key default gen_random_uuid(),
  partida_id uuid references public.partidas(id) on delete cascade,
  torneo_id uuid references public.torneos(id) on delete cascade,
  jugador_id uuid not null references public.jugadores(id) on delete cascade,
  equipo text check (equipo in ('A','B')),                                        -- en partidas
  torneo_equipo_id uuid references public.torneo_equipos(id) on delete cascade,  -- en torneos (al subcampeón)
  monto int not null check (monto > 0 and monto % 10 = 0),
  created_at timestamptz not null default now(),
  check ((partida_id is not null and equipo is not null) or (torneo_id is not null and torneo_equipo_id is not null))
);
create unique index if not exists apuestas_una_por_partida on public.apuestas (partida_id, jugador_id) where partida_id is not null;
create unique index if not exists apuestas_una_por_torneo on public.apuestas (torneo_id, jugador_id) where torneo_id is not null;

-- ---------- Préstamos (entre amigos y de Arieta) ----------
create table if not exists public.prestamos (
  id uuid primary key default gen_random_uuid(),
  prestamista_id uuid references public.jugadores(id) on delete cascade,  -- vacío = Arieta
  deudor_id uuid not null references public.jugadores(id) on delete cascade,
  monto int not null check (monto > 0 and monto % 10 = 0),
  a_devolver int not null default 0,
  estado text not null default 'pedido' check (estado in ('pedido','activo','rechazado')),
  created_at timestamptz not null default now()
);

-- ---------- Libro de reputación: cada suma o resta queda anotada ----------
create table if not exists public.movimientos (
  id uuid primary key default gen_random_uuid(),
  jugador_id uuid not null references public.jugadores(id) on delete cascade,
  tipo text not null check (tipo in ('apuesta','cobro','bolsa','devolucion','prestamo_dado','prestamo_recibido',
                                     'pago_prestamo','cobro_prestamo','ajuste')),
  monto int not null,
  partida_id uuid references public.partidas(id) on delete cascade,
  torneo_id uuid references public.torneos(id) on delete cascade,
  prestamo_id uuid references public.prestamos(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists movimientos_jugador_idx on public.movimientos (jugador_id);
create index if not exists movimientos_partida_idx on public.movimientos (partida_id);

-- ---------- Easter eggs descubiertos ----------
create table if not exists public.huevos (
  huevo int not null check (huevo between 1 and 15),
  jugador_id uuid not null references public.jugadores(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (huevo, jugador_id)
);

-- ---------- Seguridad: todos los registrados ven, nadie escribe directo ----------
-- (las apuestas, préstamos y huevos se hacen solo a través de las funciones de abajo)
alter table public.reglas enable row level security;
alter table public.apuestas enable row level security;
alter table public.prestamos enable row level security;
alter table public.movimientos enable row level security;
alter table public.huevos enable row level security;

do $$
declare t text;
begin
  foreach t in array array['reglas','apuestas','prestamos','movimientos','huevos']
  loop
    execute format('drop policy if exists "leer_%1$s" on public.%1$s', t);
    execute format('create policy "leer_%1$s" on public.%1$s for select to authenticated using (true)', t);
  end loop;
end $$;

drop policy if exists "reglas_admin" on public.reglas;
create policy "reglas_admin" on public.reglas for update to authenticated using (public.soy_admin()) with check (public.soy_admin());

grant select on public.reglas, public.apuestas, public.prestamos, public.movimientos, public.huevos to authenticated;
grant update on public.reglas to authenticated;

-- =========================================================
-- Funciones auxiliares
-- =========================================================

-- Valor de una regla (con su valor por defecto si el admin no la cambió).
create or replace function public.regla(clave text, defecto numeric) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select (datos->>clave)::numeric from public.reglas where id = 1), defecto)
$$;

create or replace function public.redondeo_abajo(n numeric) returns int
language sql immutable as $$ select (floor(n / 10) * 10)::int $$;

create or replace function public.redondeo_arriba(n numeric) returns int
language sql immutable as $$ select (ceil(n / 10) * 10)::int $$;

-- Reputación actual de un jugador.
create or replace function public.saldo_de(p_jugador uuid) returns int
language sql stable security definer set search_path = public as $$
  select (public.regla('reputacion_inicial', 1000) + coalesce((select sum(monto) from public.movimientos where jugador_id = p_jugador), 0))::int
$$;

-- Cuánto falta devolver de un préstamo.
create or replace function public.deuda_restante(p_prestamo uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, p.a_devolver - coalesce((select -sum(m.monto) from public.movimientos m
                                              where m.prestamo_id = p.id and m.tipo = 'pago_prestamo'), 0))::int
  from public.prestamos p where p.id = p_prestamo
$$;

-- Acredita reputación. Si el jugador debe plata, la mitad (según reglas) va a pagar la deuda más vieja.
create or replace function public.acreditar(p_jugador uuid, p_monto int, p_tipo text, p_partida uuid, p_torneo uuid, p_cobra_deudas boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_para_deudas int;
  v_pago int;
  pr record;
begin
  if p_monto <= 0 then return; end if;
  insert into public.movimientos (jugador_id, tipo, monto, partida_id, torneo_id) values (p_jugador, p_tipo, p_monto, p_partida, p_torneo);
  if not p_cobra_deudas then return; end if;
  v_para_deudas := public.redondeo_abajo(p_monto * public.regla('prestamo_descuento_pct', 50) / 100);
  for pr in
    select p.id, p.prestamista_id, public.deuda_restante(p.id) as falta
    from public.prestamos p
    where p.deudor_id = p_jugador and p.estado = 'activo'
    order by p.created_at
  loop
    exit when v_para_deudas <= 0;
    continue when pr.falta <= 0;
    v_pago := least(pr.falta, v_para_deudas);
    insert into public.movimientos (jugador_id, tipo, monto, partida_id, torneo_id, prestamo_id)
      values (p_jugador, 'pago_prestamo', -v_pago, p_partida, p_torneo, pr.id);
    if pr.prestamista_id is not null then
      insert into public.movimientos (jugador_id, tipo, monto, partida_id, torneo_id, prestamo_id)
        values (pr.prestamista_id, 'cobro_prestamo', v_pago, p_partida, p_torneo, pr.id);
    end if;
    v_para_deudas := v_para_deudas - v_pago;
  end loop;
end $$;

-- Reparte un pozo: bolsa para los jugadores ganadores y el resto para los que acertaron.
-- Todo en múltiplos de 10; los redondeos favorecen a los jugadores.
create or replace function public.repartir_pozo(p_partida uuid, p_torneo uuid, p_bolsa uuid[], p_ganadoras uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare
  v_total int;
  v_base_total int;
  v_n int := coalesce(array_length(p_bolsa, 1), 0);
  v_bolsa int := 0;
  v_resto int;
  v_pagado int := 0;
  v_sobra int;
  v_pago int;
  v_devolucion boolean := (p_ganadoras is null or array_length(p_ganadoras, 1) is null);
  v_extra int[];
  v_mayor uuid;
  a record;
  i int;
begin
  select coalesce(sum(monto), 0) into v_total from public.apuestas
    where (p_partida is not null and partida_id = p_partida) or (p_torneo is not null and torneo_id = p_torneo);
  if v_total = 0 then return; end if;

  -- Bolsa por jugador ganador: % del total, redondeada para arriba (sin pasarse del pozo)
  if v_n > 0 then
    v_bolsa := public.redondeo_arriba(v_total * public.regla('bolsa_por_jugador', 5) / 100);
    if v_bolsa * v_n > v_total then v_bolsa := public.redondeo_abajo(v_total::numeric / v_n); end if;
  end if;
  v_resto := v_total - v_bolsa * v_n;

  -- Se reparte entre los que acertaron; si nadie acertó, se devuelve entre todos
  for a in
    select * from public.apuestas
    where ((p_partida is not null and partida_id = p_partida) or (p_torneo is not null and torneo_id = p_torneo))
      and (v_devolucion or id = any(p_ganadoras))
    order by monto desc, created_at
  loop
    if v_mayor is null then v_mayor := a.jugador_id; end if;
    v_base_total := coalesce(v_base_total, 0) + a.monto;
  end loop;

  for a in
    select * from public.apuestas
    where ((p_partida is not null and partida_id = p_partida) or (p_torneo is not null and torneo_id = p_torneo))
      and (v_devolucion or id = any(p_ganadoras))
  loop
    v_pago := public.redondeo_abajo(a.monto::numeric * v_resto / v_base_total);
    v_pagado := v_pagado + v_pago;
    perform public.acreditar(a.jugador_id, v_pago, case when v_devolucion then 'devolucion' else 'cobro' end,
                             p_partida, p_torneo, not v_devolucion);
  end loop;

  -- Lo que sobra por redondeo va a los jugadores ganadores, de a 10
  v_sobra := v_resto - v_pagado;
  if v_n = 0 then
    if v_sobra > 0 then perform public.acreditar(v_mayor, v_sobra, 'cobro', p_partida, p_torneo, true); end if;
    return;
  end if;
  v_extra := array_fill(0, array[v_n]);
  i := 1;
  while v_sobra >= 10 loop
    v_extra[i] := v_extra[i] + 10;
    v_sobra := v_sobra - 10;
    i := (i % v_n) + 1;
  end loop;
  for i in 1 .. v_n loop
    perform public.acreditar(p_bolsa[i], v_bolsa + v_extra[i], 'bolsa', p_partida, p_torneo, true);
  end loop;
end $$;

-- =========================================================
-- Funciones que usa la app
-- =========================================================

-- Apostar en una partida. Abierta desde que se crea hasta el primer punto.
create or replace function public.apostar(p_partida uuid, p_equipo text, p_monto int)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_yo uuid := public.mi_jugador_id();
  v_p public.partidas;
  v_saldo int;
  v_tope int;
begin
  if v_yo is null then raise exception 'Tenés que entrar con tu usuario.'; end if;
  select * into v_p from public.partidas where id = p_partida;
  if v_p.id is null or v_p.estado <> 'en_juego' or v_p.borrada_at is not null then raise exception 'Esta partida no acepta apuestas.'; end if;
  if v_p.apuestas_cerradas then raise exception 'Las apuestas ya cerraron: se anotó el primer punto.'; end if;
  if v_yo = any(v_p.asientos) then raise exception 'Los que juegan no apuestan: si ganan se llevan su bolsa.'; end if;
  if p_equipo not in ('A','B') then raise exception 'Equipo inválido.'; end if;
  if p_monto is null or p_monto <= 0 or p_monto % 10 <> 0 then raise exception 'Se apuesta de a 10.'; end if;
  v_saldo := public.saldo_de(v_yo);
  v_tope := public.redondeo_abajo(v_saldo * public.regla('tope_apuesta_pct', 25) / 100);
  if p_monto > v_tope then raise exception 'Tu tope para esta apuesta es %.', v_tope; end if;
  if exists (select 1 from public.apuestas where partida_id = p_partida and jugador_id = v_yo) then raise exception 'Ya apostaste en esta partida.'; end if;
  insert into public.apuestas (partida_id, jugador_id, equipo, monto) values (p_partida, v_yo, p_equipo, p_monto);
  insert into public.movimientos (jugador_id, tipo, monto, partida_id) values (v_yo, 'apuesta', -p_monto, p_partida);
end $$;

-- Apostar al SUBCAMPEÓN de un torneo, antes de que arranque el primer partido.
create or replace function public.apostar_torneo(p_torneo uuid, p_equipo uuid, p_monto int)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_yo uuid := public.mi_jugador_id();
  v_t public.torneos;
  v_eq public.torneo_equipos;
  v_saldo int;
  v_tope int;
begin
  if v_yo is null then raise exception 'Tenés que entrar con tu usuario.'; end if;
  select * into v_t from public.torneos where id = p_torneo;
  if v_t.id is null or v_t.estado <> 'en_curso' or v_t.apuestas_cerradas then raise exception 'Las apuestas de este torneo están cerradas.'; end if;
  if exists (select 1 from public.torneo_partidos where torneo_id = p_torneo and match_id is not null) then
    raise exception 'El torneo ya arrancó: se apuesta antes del primer partido.';
  end if;
  select * into v_eq from public.torneo_equipos where id = p_equipo and torneo_id = p_torneo;
  if v_eq.id is null then raise exception 'Equipo inválido.'; end if;
  if v_yo = any(v_eq.jugadores) then raise exception 'No podés apostar a tu propio equipo.'; end if;
  if p_monto is null or p_monto <= 0 or p_monto % 10 <> 0 then raise exception 'Se apuesta de a 10.'; end if;
  v_saldo := public.saldo_de(v_yo);
  v_tope := public.redondeo_abajo(v_saldo * public.regla('tope_apuesta_pct', 25) / 100);
  if p_monto > v_tope then raise exception 'Tu tope es %.', v_tope; end if;
  if exists (select 1 from public.apuestas where torneo_id = p_torneo and jugador_id = v_yo) then raise exception 'Ya apostaste en este torneo.'; end if;
  insert into public.apuestas (torneo_id, jugador_id, torneo_equipo_id, monto) values (p_torneo, v_yo, p_equipo, p_monto);
  insert into public.movimientos (jugador_id, tipo, monto, torneo_id) values (v_yo, 'apuesta', -p_monto, p_torneo);
end $$;

-- Las apuestas de una partida cierran solas con el primer punto anotado.
create or replace function public.cerrar_apuestas_al_anotar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo in ('envido','truco','mano_simple','ajuste') then
    update public.partidas set apuestas_cerradas = true where id = new.partida_id and not apuestas_cerradas;
  end if;
  return new;
end $$;
drop trigger if exists cerrar_apuestas on public.eventos;
create trigger cerrar_apuestas after insert on public.eventos for each row execute function public.cerrar_apuestas_al_anotar();

-- Las apuestas del torneo cierran cuando arranca el primer partido.
create or replace function public.cerrar_apuestas_torneo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.match_id is not null then
    update public.torneos set apuestas_cerradas = true where id = new.torneo_id and not apuestas_cerradas;
  end if;
  return new;
end $$;
drop trigger if exists cerrar_apuestas_torneo on public.torneo_partidos;
create trigger cerrar_apuestas_torneo after update of match_id on public.torneo_partidos for each row execute function public.cerrar_apuestas_torneo();

-- Paga las apuestas de una partida terminada. Se puede llamar varias veces: paga una sola.
create or replace function public.liquidar_partida(p_partida uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_p public.partidas;
  v_g text;
  v_bolsa uuid[];
  v_ganadoras uuid[];
begin
  select * into v_p from public.partidas where id = p_partida;
  if v_p.id is null or v_p.estado <> 'terminada' or v_p.borrada_at is not null then return; end if;
  v_g := v_p.resumen->>'ganador';
  if v_g not in ('A','B') then return; end if;
  if exists (select 1 from public.movimientos where partida_id = p_partida and tipo in ('cobro','bolsa','devolucion')) then return; end if;
  if not exists (select 1 from public.apuestas where partida_id = p_partida) then return; end if;
  select array_agg(v_p.asientos[i] order by i) into v_bolsa
    from generate_subscripts(v_p.asientos, 1) i where (i % 2 = 1) = (v_g = 'A');
  select coalesce(array_agg(id), '{}') into v_ganadoras from public.apuestas where partida_id = p_partida and equipo = v_g;
  if array_length(v_ganadoras, 1) is null then v_ganadoras := null; end if;
  perform public.repartir_pozo(p_partida, null, v_bolsa, v_ganadoras);
end $$;

-- Paga las apuestas al subcampeón de un torneo terminado.
create or replace function public.liquidar_torneo(p_torneo uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_t public.torneos;
  v_ganadoras uuid[];
begin
  select * into v_t from public.torneos where id = p_torneo;
  if v_t.id is null or v_t.estado <> 'terminado' or v_t.subcampeon_equipo_id is null then return; end if;
  if exists (select 1 from public.movimientos where torneo_id = p_torneo and tipo in ('cobro','bolsa','devolucion')) then return; end if;
  if not exists (select 1 from public.apuestas where torneo_id = p_torneo) then return; end if;
  select coalesce(array_agg(id), '{}') into v_ganadoras from public.apuestas where torneo_id = p_torneo and torneo_equipo_id = v_t.subcampeon_equipo_id;
  if array_length(v_ganadoras, 1) is null then v_ganadoras := null; end if;
  perform public.repartir_pozo(null, p_torneo, v_t.campeon_jugadores, v_ganadoras);
end $$;

-- Deshace los pagos de una partida (al reabrirla o mandarla a la papelera). Solo admin.
create or replace function public.revertir_partida(p_partida uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.soy_admin() then raise exception 'Solo el admin.'; end if;
  delete from public.movimientos where partida_id = p_partida
    and tipo in ('cobro','bolsa','devolucion','pago_prestamo','cobro_prestamo');
end $$;

-- Devuelve todo lo apostado (partida cancelada o en la papelera).
create or replace function public.devolver_partida(p_partida uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_p public.partidas;
  a record;
begin
  select * into v_p from public.partidas where id = p_partida;
  if v_p.id is null or not (v_p.estado = 'cancelada' or v_p.borrada_at is not null) then return; end if;
  if exists (select 1 from public.movimientos where partida_id = p_partida and tipo in ('cobro','bolsa','devolucion')) then return; end if;
  for a in select * from public.apuestas where partida_id = p_partida loop
    perform public.acreditar(a.jugador_id, a.monto, 'devolucion', p_partida, null, false);
  end loop;
end $$;

-- Pedirle un préstamo a un amigo.
create or replace function public.pedir_prestamo(p_prestamista uuid, p_monto int)
returns void language plpgsql security definer set search_path = public as $$
declare v_yo uuid := public.mi_jugador_id();
begin
  if v_yo is null or p_prestamista is null or v_yo = p_prestamista then raise exception 'Préstamo inválido.'; end if;
  if p_monto is null or p_monto <= 0 or p_monto % 10 <> 0 then raise exception 'Se presta de a 10.'; end if;
  if exists (select 1 from public.prestamos where deudor_id = v_yo and prestamista_id = p_prestamista and estado = 'pedido') then
    raise exception 'Ya le pediste a esa persona: esperá que conteste.';
  end if;
  insert into public.prestamos (prestamista_id, deudor_id, monto, estado) values (p_prestamista, v_yo, p_monto, 'pedido');
end $$;

-- El que presta acepta (eligiendo el interés) o rechaza.
create or replace function public.responder_prestamo(p_prestamo uuid, p_acepta boolean, p_interes int)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_yo uuid := public.mi_jugador_id();
  v_pr public.prestamos;
begin
  select * into v_pr from public.prestamos where id = p_prestamo;
  if v_pr.id is null or v_pr.prestamista_id is distinct from v_yo or v_pr.estado <> 'pedido' then raise exception 'Ese pedido ya no está disponible.'; end if;
  if not p_acepta then
    update public.prestamos set estado = 'rechazado' where id = p_prestamo;
    return;
  end if;
  if public.saldo_de(v_yo) < v_pr.monto then raise exception 'No te alcanza para prestar eso.'; end if;
  update public.prestamos
    set estado = 'activo', a_devolver = v_pr.monto + public.redondeo_arriba(v_pr.monto * greatest(0, coalesce(p_interes, 0)) / 100.0)
    where id = p_prestamo;
  insert into public.movimientos (jugador_id, tipo, monto, prestamo_id) values (v_yo, 'prestamo_dado', -v_pr.monto, p_prestamo);
  insert into public.movimientos (jugador_id, tipo, monto, prestamo_id) values (v_pr.deudor_id, 'prestamo_recibido', v_pr.monto, p_prestamo);
end $$;

-- Arieta te presta... pero si no devolvés, Arieta te aprieta.
create or replace function public.pedir_arieta()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_yo uuid := public.mi_jugador_id();
  v_id uuid;
  v_monto int := public.regla('arieta_monto', 100)::int;
begin
  if v_yo is null then raise exception 'Tenés que entrar con tu usuario.'; end if;
  if public.saldo_de(v_yo) >= public.regla('arieta_umbral', 50) then
    raise exception 'Arieta solo le presta al que tiene menos de %.', public.regla('arieta_umbral', 50)::int;
  end if;
  if exists (select 1 from public.prestamos p where p.deudor_id = v_yo and p.prestamista_id is null and p.estado = 'activo'
             and public.deuda_restante(p.id) > 0) then
    raise exception 'Todavía le debés a Arieta.';
  end if;
  insert into public.prestamos (prestamista_id, deudor_id, monto, a_devolver, estado)
    values (null, v_yo, v_monto, public.regla('arieta_devolver', 150)::int, 'activo') returning id into v_id;
  insert into public.movimientos (jugador_id, tipo, monto, prestamo_id) values (v_yo, 'prestamo_recibido', v_monto, v_id);
end $$;

-- Cualquiera puede tomar el anotador de una partida en juego (el anterior pasa a mirar).
create or replace function public.tomar_anotador(p_partida uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_yo uuid := public.mi_jugador_id();
begin
  if v_yo is null then raise exception 'Tenés que entrar con tu usuario.'; end if;
  update public.partidas set anotador_id = v_yo where id = p_partida and estado = 'en_juego';
end $$;

-- Guarda las parejas sorteadas de la noche.
create or replace function public.guardar_sorteo(p_jornada uuid, p_sorteo jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.mi_jugador_id() is null then raise exception 'Tenés que entrar con tu usuario.'; end if;
  update public.jornadas set sorteo = p_sorteo where id = p_jornada;
end $$;

-- Easter egg descubierto.
create or replace function public.huevo_descubierto(p_huevo int)
returns void language plpgsql security definer set search_path = public as $$
declare v_yo uuid := public.mi_jugador_id();
begin
  if v_yo is null then return; end if;
  insert into public.huevos (huevo, jugador_id) values (p_huevo, v_yo) on conflict do nothing;
end $$;

-- Admin: cambiar la contraseña de un jugador.
create or replace function public.admin_cambiar_clave(p_jugador uuid, p_clave text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_user uuid;
begin
  if not public.soy_admin() then raise exception 'Solo el admin.'; end if;
  if p_clave is null or length(p_clave) < 6 then raise exception 'La contraseña tiene que tener al menos 6 caracteres.'; end if;
  select user_id into v_user from public.jugadores where id = p_jugador;
  if v_user is null then raise exception 'Ese jugador todavía no tiene cuenta.'; end if;
  update auth.users set encrypted_password = crypt(p_clave, gen_salt('bf')), updated_at = now() where id = v_user;
end $$;

-- Admin: fusionar dos jugadores (el que se registró dos veces). Todo pasa al destino.
create or replace function public.admin_fusionar(p_origen uuid, p_destino uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  o public.jugadores;
  d public.jugadores;
  so text := p_origen::text;
  sd text := p_destino::text;
begin
  if not public.soy_admin() then raise exception 'Solo el admin.'; end if;
  if p_origen = p_destino then raise exception 'Elegí dos jugadores distintos.'; end if;
  select * into o from public.jugadores where id = p_origen;
  select * into d from public.jugadores where id = p_destino;
  if o.id is null or d.id is null then raise exception 'Jugador no encontrado.'; end if;
  if o.user_id is not null and o.user_id = auth.uid() then
    raise exception 'No podés fusionar tu propia cuenta como origen: elegila como destino.';
  end if;

  -- Partidas (asientos, anotador, resúmenes) y eventos
  update public.partidas set asientos = array_replace(asientos, p_origen, p_destino) where p_origen = any(asientos);
  update public.partidas set anotador_id = p_destino where anotador_id = p_origen;
  update public.partidas set created_by = p_destino where created_by = p_origen;
  update public.partidas set resumen = replace(resumen::text, so, sd)::jsonb where resumen::text like '%' || so || '%';
  update public.eventos set created_by = p_destino where created_by = p_origen;
  update public.eventos set payload = replace(payload::text, so, sd)::jsonb where payload::text like '%' || so || '%';
  -- Torneos
  update public.torneo_equipos set jugadores = array_replace(jugadores, p_origen, p_destino) where p_origen = any(jugadores);
  update public.torneos set campeon_jugadores = array_replace(campeon_jugadores, p_origen, p_destino) where p_origen = any(campeon_jugadores);
  update public.torneos set created_by = p_destino where created_by = p_origen;
  -- Social
  update public.comentarios set jugador_id = p_destino where jugador_id = p_origen;
  delete from public.reacciones r where r.jugador_id = p_origen
    and exists (select 1 from public.reacciones x where x.partida_id = r.partida_id and x.jugador_id = p_destino and x.emoji = r.emoji);
  update public.reacciones set jugador_id = p_destino where jugador_id = p_origen;
  -- Timba
  delete from public.apuestas a where a.jugador_id = p_origen and a.partida_id is not null
    and exists (select 1 from public.apuestas x where x.partida_id = a.partida_id and x.jugador_id = p_destino);
  delete from public.apuestas a where a.jugador_id = p_origen and a.torneo_id is not null
    and exists (select 1 from public.apuestas x where x.torneo_id = a.torneo_id and x.jugador_id = p_destino);
  update public.apuestas set jugador_id = p_destino where jugador_id = p_origen;
  update public.movimientos set jugador_id = p_destino where jugador_id = p_origen;
  update public.prestamos set deudor_id = p_destino where deudor_id = p_origen;
  update public.prestamos set prestamista_id = p_destino where prestamista_id = p_origen;
  insert into public.huevos (huevo, jugador_id, created_at) select huevo, p_destino, created_at from public.huevos where jugador_id = p_origen
    on conflict do nothing;
  delete from public.huevos where jugador_id = p_origen;
  -- Datos de la ficha que le falten al destino
  update public.jugadores set
    apodo = coalesce(d.apodo, o.apodo),
    avatar_url = coalesce(d.avatar_url, o.avatar_url),
    video_festejo = coalesce(d.video_festejo, o.video_festejo),
    is_admin = d.is_admin or o.is_admin
  where id = p_destino;
  -- La cuenta: si el destino no tiene, se queda con la del origen. Si los dos tienen, la del origen se borra.
  delete from public.jugadores where id = p_origen;
  if o.user_id is not null then
    if d.user_id is null then
      update public.jugadores set user_id = o.user_id where id = p_destino;
    else
      delete from auth.users where id = o.user_id;
    end if;
  end if;
end $$;

-- Despertador: lo llama Vercel una vez por día para que Supabase no pause la base.
-- De paso vacía la papelera de más de 30 días.
create or replace function public.despertador()
returns json language plpgsql security definer set search_path = public as $$
declare
  v_borradas int;
  v_jugadores int;
begin
  delete from public.partidas where borrada_at is not null and borrada_at < now() - interval '30 days';
  get diagnostics v_borradas = row_count;
  select count(*) into v_jugadores from public.jugadores;
  return json_build_object('ok', true, 'jugadores', v_jugadores, 'papelera_vaciada', v_borradas, 'hora', now());
end $$;

-- ---------- Permisos de las funciones ----------
revoke execute on function public.acreditar(uuid, int, text, uuid, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.repartir_pozo(uuid, uuid, uuid[], uuid[]) from public, anon, authenticated;
grant execute on function public.apostar(uuid, text, int), public.apostar_torneo(uuid, uuid, int),
  public.liquidar_partida(uuid), public.liquidar_torneo(uuid), public.revertir_partida(uuid), public.devolver_partida(uuid),
  public.pedir_prestamo(uuid, int), public.responder_prestamo(uuid, boolean, int), public.pedir_arieta(),
  public.tomar_anotador(uuid), public.guardar_sorteo(uuid, jsonb), public.huevo_descubierto(int),
  public.admin_cambiar_clave(uuid, text), public.admin_fusionar(uuid, uuid),
  public.saldo_de(uuid), public.deuda_restante(uuid), public.regla(text, numeric)
  to authenticated;
grant execute on function public.despertador() to anon, authenticated;

-- ---------- Tiempo real para las apuestas en vivo ----------
do $$ begin
  begin alter publication supabase_realtime add table public.apuestas; exception when duplicate_object then null; end;
end $$;
