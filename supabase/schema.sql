-- =========================================================
-- Truco Asturiano · Esquema de base de datos para Supabase
-- Pegá todo este archivo en Supabase > SQL Editor > Run.
-- =========================================================

create extension if not exists "pgcrypto";

-- ---------- Jugadores ----------
-- Un jugador puede tener cuenta (user_id) o haber sido creado por un admin sin cuenta.
-- Si alguien se registra con el mismo usuario que un jugador sin cuenta, lo "reclama".
create table if not exists public.jugadores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  username text not null unique check (username = lower(username) and username ~ '^[a-z0-9_.]{3,24}$'),
  nombre text not null,
  apodo text,
  avatar_url text,
  video_festejo text,                     -- video de 5 s (o GIF) para cuando sale MVP o Rey Pelayo
  is_admin boolean not null default false,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Si ya habías creado la tabla antes, esto agrega la columna nueva:
alter table public.jugadores add column if not exists video_festejo text;

-- ---------- Jornadas ----------
create table if not exists public.jornadas (
  id uuid primary key default gen_random_uuid(),
  fecha date not null unique,
  cerrada boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Torneos ----------
create table if not exists public.torneos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  modalidad text not null check (modalidad in ('1v1','2v2','3v3')),
  formato text not null check (formato in ('eliminacion','grupos','liga')),
  puntos_objetivo int not null default 30 check (puntos_objetivo in (15,30)),
  con_flor boolean not null default false,
  estado text not null default 'en_curso' check (estado in ('en_curso','terminado')),
  campeon_equipo_id uuid,
  campeon_jugadores uuid[] not null default '{}',
  subcampeon_equipo_id uuid,
  foto_url text,
  created_by uuid references public.jugadores(id),
  created_at timestamptz not null default now()
);

create table if not exists public.torneo_equipos (
  id uuid primary key default gen_random_uuid(),
  torneo_id uuid not null references public.torneos(id) on delete cascade,
  nombre text not null,
  jugadores uuid[] not null,
  grupo text
);

-- ---------- Partidas ----------
create table if not exists public.partidas (
  id uuid primary key default gen_random_uuid(),
  modalidad text not null check (modalidad in ('1v1','2v2','3v3')),
  puntos_objetivo int not null default 30 check (puntos_objetivo in (15,30)),
  con_flor boolean not null default false,
  asientos uuid[] not null,               -- orden en la mesa: A,B,A,B...
  repartidor_inicial int not null default 0,
  anotador_id uuid references public.jugadores(id),
  estado text not null default 'en_juego' check (estado in ('en_juego','terminada','cancelada')),
  resumen jsonb,                          -- se calcula al terminar (lo usan las tablas)
  jornada_id uuid references public.jornadas(id),
  torneo_partido_id uuid,
  foto_url text,
  created_by uuid references public.jugadores(id),
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists partidas_estado_idx on public.partidas(estado);
create index if not exists partidas_jornada_idx on public.partidas(jornada_id);

create table if not exists public.torneo_partidos (
  id uuid primary key default gen_random_uuid(),
  torneo_id uuid not null references public.torneos(id) on delete cascade,
  fase text not null check (fase in ('liga','grupos','eliminatoria')),
  grupo text,
  ronda int not null default 0,
  orden int not null default 0,
  equipo_a uuid references public.torneo_equipos(id) on delete set null,
  equipo_b uuid references public.torneo_equipos(id) on delete set null,
  match_id uuid references public.partidas(id) on delete set null,
  ganador_equipo uuid references public.torneo_equipos(id) on delete set null
);

-- Eventos del anotador (cada toque es un evento; deshacer también es un evento)
create table if not exists public.eventos (
  id uuid primary key,                    -- lo genera el celular (sirve para modo sin conexión)
  partida_id uuid not null references public.partidas(id) on delete cascade,
  seq int not null,
  tipo text not null,
  payload jsonb not null default '{}',
  created_by uuid references public.jugadores(id),
  ts timestamptz not null default now()
);
create index if not exists eventos_partida_idx on public.eventos(partida_id, seq);

-- ---------- Social ----------
create table if not exists public.comentarios (
  id uuid primary key default gen_random_uuid(),
  partida_id uuid not null references public.partidas(id) on delete cascade,
  jugador_id uuid not null references public.jugadores(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.reacciones (
  partida_id uuid not null references public.partidas(id) on delete cascade,
  jugador_id uuid not null references public.jugadores(id) on delete cascade,
  emoji text not null,
  primary key (partida_id, jugador_id, emoji)
);

create table if not exists public.deudas (
  id uuid primary key default gen_random_uuid(),
  partida_id uuid references public.partidas(id) on delete cascade,
  equipo_deudor text not null check (equipo_deudor in ('A','B')),
  detalle text not null,
  pagada boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Funciones auxiliares ----------
create or replace function public.mi_jugador_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.jugadores where user_id = auth.uid()
$$;

create or replace function public.soy_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.jugadores where user_id = auth.uid()), false)
$$;

-- Al registrarse: crea el jugador o reclama uno que el admin ya había cargado.
-- El primer usuario que se registra queda como admin.
create or replace function public.al_registrarse() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_username text := lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)));
  v_nombre text := coalesce(new.raw_user_meta_data->>'nombre', v_username);
  v_primero boolean := not exists (select 1 from public.jugadores where user_id is not null);
begin
  update public.jugadores set user_id = new.id
    where username = v_username and user_id is null;
  if not found then
    insert into public.jugadores (user_id, username, nombre, is_admin)
    values (new.id, v_username, v_nombre, v_primero);
  elsif v_primero then
    update public.jugadores set is_admin = true where user_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.al_registrarse();

-- ---------- Seguridad (RLS) ----------
-- Es una app entre amigos: todos los registrados ven todo.
alter table public.jugadores enable row level security;
alter table public.jornadas enable row level security;
alter table public.torneos enable row level security;
alter table public.torneo_equipos enable row level security;
alter table public.torneo_partidos enable row level security;
alter table public.partidas enable row level security;
alter table public.eventos enable row level security;
alter table public.comentarios enable row level security;
alter table public.reacciones enable row level security;
alter table public.deudas enable row level security;

do $$
declare t text;
begin
  foreach t in array array['jugadores','jornadas','torneos','torneo_equipos','torneo_partidos','partidas','eventos','comentarios','reacciones','deudas']
  loop
    execute format('drop policy if exists "leer_%1$s" on public.%1$s', t);
    execute format('create policy "leer_%1$s" on public.%1$s for select to authenticated using (true)', t);
  end loop;
end $$;

-- Jugadores: cada uno edita su perfil; el admin crea y edita a todos.
drop policy if exists "jugadores_editar_propio" on public.jugadores;
create policy "jugadores_editar_propio" on public.jugadores for update to authenticated
  using (user_id = auth.uid() or public.soy_admin())
  with check (public.soy_admin() or (user_id = auth.uid() and is_admin = (select j.is_admin from public.jugadores j where j.user_id = auth.uid())));
drop policy if exists "jugadores_admin_crea" on public.jugadores;
create policy "jugadores_admin_crea" on public.jugadores for insert to authenticated with check (public.soy_admin());
drop policy if exists "jugadores_admin_borra" on public.jugadores;
create policy "jugadores_admin_borra" on public.jugadores for delete to authenticated using (public.soy_admin());

-- Jornadas: cualquiera crea la del día; solo el admin las cierra.
drop policy if exists "jornadas_crear" on public.jornadas;
create policy "jornadas_crear" on public.jornadas for insert to authenticated with check (true);
drop policy if exists "jornadas_admin" on public.jornadas;
create policy "jornadas_admin" on public.jornadas for update to authenticated using (public.soy_admin());

-- Partidas: cualquiera crea; el anotador, el creador o un admin la modifican.
drop policy if exists "partidas_crear" on public.partidas;
create policy "partidas_crear" on public.partidas for insert to authenticated with check (created_by = public.mi_jugador_id());
drop policy if exists "partidas_editar" on public.partidas;
create policy "partidas_editar" on public.partidas for update to authenticated
  using (anotador_id = public.mi_jugador_id() or created_by = public.mi_jugador_id() or public.soy_admin()
         or public.mi_jugador_id() = any(asientos));
drop policy if exists "partidas_borrar" on public.partidas;
create policy "partidas_borrar" on public.partidas for delete to authenticated using (public.soy_admin());

-- Eventos: solo el anotador de la partida (o un admin) anota.
drop policy if exists "eventos_anotar" on public.eventos;
create policy "eventos_anotar" on public.eventos for insert to authenticated with check (
  exists (select 1 from public.partidas p where p.id = partida_id
          and (p.anotador_id = public.mi_jugador_id() or public.soy_admin()))
);
drop policy if exists "eventos_admin_borra" on public.eventos;
create policy "eventos_admin_borra" on public.eventos for delete to authenticated using (public.soy_admin());

-- Social
drop policy if exists "comentar" on public.comentarios;
create policy "comentar" on public.comentarios for insert to authenticated with check (jugador_id = public.mi_jugador_id());
drop policy if exists "borrar_comentario" on public.comentarios;
create policy "borrar_comentario" on public.comentarios for delete to authenticated using (jugador_id = public.mi_jugador_id() or public.soy_admin());
drop policy if exists "reaccionar" on public.reacciones;
create policy "reaccionar" on public.reacciones for insert to authenticated with check (jugador_id = public.mi_jugador_id());
drop policy if exists "quitar_reaccion" on public.reacciones;
create policy "quitar_reaccion" on public.reacciones for delete to authenticated using (jugador_id = public.mi_jugador_id());

-- Deudas y torneos: cualquier registrado (es entre amigos); borrar, solo admin.
do $$
declare t text;
begin
  foreach t in array array['deudas','torneos','torneo_equipos','torneo_partidos']
  loop
    execute format('drop policy if exists "crear_%1$s" on public.%1$s', t);
    execute format('create policy "crear_%1$s" on public.%1$s for insert to authenticated with check (true)', t);
    execute format('drop policy if exists "editar_%1$s" on public.%1$s', t);
    execute format('create policy "editar_%1$s" on public.%1$s for update to authenticated using (true)', t);
    execute format('drop policy if exists "borrar_%1$s" on public.%1$s', t);
    execute format('create policy "borrar_%1$s" on public.%1$s for delete to authenticated using (public.soy_admin())', t);
  end loop;
end $$;

-- ---------- Permisos de las tablas ----------
-- Los proyectos nuevos de Supabase no dan acceso automático a las tablas:
-- se lo damos a los usuarios registrados (las reglas RLS de arriba siguen mandando).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- ---------- Tiempo real (para seguir partidas en vivo) ----------
do $$ begin
  begin alter publication supabase_realtime add table public.eventos; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.partidas; exception when duplicate_object then null; end;
end $$;

-- ---------- Fotos (avatares, partidas, torneos) ----------
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', true)
  on conflict (id) do nothing;

drop policy if exists "fotos_leer" on storage.objects;
create policy "fotos_leer" on storage.objects for select using (bucket_id = 'fotos');
drop policy if exists "fotos_subir" on storage.objects;
create policy "fotos_subir" on storage.objects for insert to authenticated with check (bucket_id = 'fotos');
drop policy if exists "fotos_actualizar" on storage.objects;
create policy "fotos_actualizar" on storage.objects for update to authenticated using (bucket_id = 'fotos' and owner = auth.uid());
