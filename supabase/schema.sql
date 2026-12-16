-- =============================================================
-- App DIVERSO: caja por obra
-- Pegar TODO este archivo en Supabase > SQL Editor > Run (una sola vez, con la base vacía)
-- La PRIMERA persona que se cree una cuenta queda como administradora (Ali).
-- =============================================================

-- ---------- Tablas ----------
create table if not exists public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  nombre text not null,
  email text,
  rol text not null default 'miembro' check (rol in ('admin', 'miembro')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'activo', 'bloqueado')),
  created_at timestamptz not null default now()
);

create table if not exists public.obras (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  orden int not null default 0,
  archivada boolean not null default false,
  created_at timestamptz not null default now()
);

-- Quién participa de cada obra
create table if not exists public.obra_miembros (
  obra_id bigint not null references public.obras on delete cascade,
  perfil_id uuid not null references public.perfiles on delete cascade,
  primary key (obra_id, perfil_id)
);

-- Chats de cada obra: uno "general" (todos los integrantes) y privados (solo los elegidos)
create table if not exists public.chats (
  id bigint generated always as identity primary key,
  obra_id bigint references public.obras on delete cascade, -- vacío en el chat "Entre obras"
  tipo text not null check (tipo in ('general', 'privado', 'entre_obras')),
  nombre text,
  creado_por uuid references public.perfiles default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index if not exists un_general_por_obra on public.chats (obra_id) where tipo = 'general';
create unique index if not exists un_entre_obras on public.chats (tipo) where tipo = 'entre_obras';

create table if not exists public.chat_miembros (
  chat_id bigint not null references public.chats on delete cascade,
  perfil_id uuid not null references public.perfiles on delete cascade,
  primary key (chat_id, perfil_id)
);

create table if not exists public.mensajes (
  id bigint generated always as identity primary key,
  chat_id bigint not null references public.chats on delete cascade,
  obra_id bigint references public.obras on delete cascade,
  autor_id uuid not null default auth.uid() references public.perfiles,
  texto text not null check (length(texto) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists mensajes_chat_idx on public.mensajes (chat_id, created_at);

create table if not exists public.movimientos (
  id bigint generated always as identity primary key,
  obra_id bigint not null references public.obras on delete cascade,
  mensaje_id bigint references public.mensajes on delete set null,
  tipo text not null check (tipo in ('ingreso', 'egreso')),
  monto numeric(16, 2) not null check (monto > 0),
  moneda text not null check (moneda in ('USD', 'ARS')),
  detalle text,
  creado_por uuid not null default auth.uid() references public.perfiles,
  created_at timestamptz not null default now(),
  -- false = mandado al chat pero todavía no aplicado a la caja
  confirmado boolean not null default false,
  confirmado_por uuid references public.perfiles,
  confirmado_at timestamptz,
  en_lebane boolean not null default false,
  -- true = ajuste/saldo inicial cargado a mano contando la plata
  ajuste boolean not null default false,
  -- préstamos/transferencias entre obras: la otra obra y si hay que devolverlo
  contra_obra_id bigint references public.obras,
  devolver boolean not null default false,
  anulado boolean not null default false,
  anulado_por uuid references public.perfiles,
  anulado_at timestamptz
);
create index if not exists movimientos_obra_idx on public.movimientos (obra_id, created_at);

-- ---------- Funciones de permisos ----------
create or replace function public.es_activo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and estado = 'activo')
$$;

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and estado = 'activo' and rol = 'admin')
$$;

create or replace function public.en_obra(o bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin() or (public.es_activo() and exists (
    select 1 from obra_miembros where obra_id = o and perfil_id = auth.uid()))
$$;

create or replace function public.ve_chat(c bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from chats ch where ch.id = c and (
      (ch.tipo = 'entre_obras' and public.es_activo())
      or (public.en_obra(ch.obra_id) and (
        ch.tipo = 'general'
        or ch.creado_por = auth.uid()
        or exists (select 1 from chat_miembros cm where cm.chat_id = ch.id and cm.perfil_id = auth.uid())))))
$$;

-- ---------- Cuentas nuevas ----------
-- Al crearse una cuenta se crea su perfil "pendiente". La primera cuenta queda admin y activa.
create or replace function public.crear_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
declare primero boolean;
begin
  select not exists (select 1 from perfiles) into primero;
  insert into perfiles (id, nombre, email, rol, estado)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'nombre', ''), initcap(split_part(new.email, '@', 1))),
    new.email,
    case when primero then 'admin' else 'miembro' end,
    case when primero then 'activo' else 'pendiente' end)
  on conflict (id) do nothing;
  if primero then
    insert into obra_miembros (obra_id, perfil_id) select id, new.id from obras on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.crear_perfil();

-- Cada obra nueva trae su chat general
create or replace function public.crear_chat_general()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into chats (obra_id, tipo, nombre, creado_por) values (new.id, 'general', 'General', null);
  return new;
end $$;
drop trigger if exists al_crear_obra on public.obras;
create trigger al_crear_obra after insert on public.obras
  for each row execute function public.crear_chat_general();

-- Un miembro no puede cambiarse solo el rol o el estado (solo la admin)
create or replace function public.proteger_perfil()
returns trigger language plpgsql as $$
begin
  if (new.rol <> old.rol or new.estado <> old.estado) and not public.es_admin() then
    raise exception 'Solo la administradora puede aprobar o cambiar permisos.';
  end if;
  return new;
end $$;
drop trigger if exists proteger_perfil on public.perfiles;
create trigger proteger_perfil before update on public.perfiles
  for each row execute function public.proteger_perfil();

-- ---------- Movimientos: reglas ----------
create or replace function public.al_crear_movimiento()
returns trigger language plpgsql as $$
begin
  if new.confirmado then
    new.confirmado_por := auth.uid();
    new.confirmado_at := now();
  else
    new.confirmado_por := null;
    new.confirmado_at := null;
  end if;
  return new;
end $$;
drop trigger if exists al_crear_movimiento on public.movimientos;
create trigger al_crear_movimiento before insert on public.movimientos
  for each row execute function public.al_crear_movimiento();

-- Monto/tipo/moneda no se cambian: solo aplicar, tildar Lebané o anular
create or replace function public.proteger_movimiento()
returns trigger language plpgsql as $$
begin
  if new.tipo <> old.tipo or new.monto <> old.monto or new.moneda <> old.moneda
     or new.obra_id <> old.obra_id or new.creado_por <> old.creado_por or new.created_at <> old.created_at then
    raise exception 'Un movimiento guardado no se puede modificar. Anulalo y cargá uno nuevo.';
  end if;
  if old.anulado and not new.anulado then
    raise exception 'Un movimiento anulado no se puede reactivar.';
  end if;
  if old.confirmado and not new.confirmado then
    raise exception 'Un movimiento aplicado a la caja no se puede desaplicar. Anulalo.';
  end if;
  if new.confirmado and not old.confirmado then
    if old.anulado then raise exception 'Ese movimiento está anulado.'; end if;
    new.confirmado_por := auth.uid();
    new.confirmado_at := now();
  end if;
  if new.anulado and not old.anulado then
    new.anulado_por := auth.uid();
    new.anulado_at := now();
  end if;
  return new;
end $$;
drop trigger if exists proteger_movimiento on public.movimientos;
create trigger proteger_movimiento before update on public.movimientos
  for each row execute function public.proteger_movimiento();

-- ---------- Seguridad (quién ve y hace qué) ----------
alter table public.perfiles enable row level security;
alter table public.obras enable row level security;
alter table public.obra_miembros enable row level security;
alter table public.chats enable row level security;
alter table public.chat_miembros enable row level security;
alter table public.mensajes enable row level security;
alter table public.movimientos enable row level security;

drop policy if exists "perfiles ver" on public.perfiles;
create policy "perfiles ver" on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_activo());
drop policy if exists "perfiles editar" on public.perfiles;
create policy "perfiles editar" on public.perfiles for update to authenticated
  using (id = auth.uid() or public.es_admin());

drop policy if exists "obras ver" on public.obras;
create policy "obras ver" on public.obras for select to authenticated using (public.en_obra(id));
drop policy if exists "obras admin" on public.obras;
create policy "obras admin" on public.obras for all to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "obra_miembros ver" on public.obra_miembros;
create policy "obra_miembros ver" on public.obra_miembros for select to authenticated using (public.en_obra(obra_id));
drop policy if exists "obra_miembros admin" on public.obra_miembros;
create policy "obra_miembros admin" on public.obra_miembros for all to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "chats ver" on public.chats;
create policy "chats ver" on public.chats for select to authenticated using (public.ve_chat(id));
drop policy if exists "chats crear" on public.chats;
create policy "chats crear" on public.chats for insert to authenticated
  with check (tipo = 'privado' and creado_por = auth.uid() and public.en_obra(obra_id));

drop policy if exists "chat_miembros ver" on public.chat_miembros;
create policy "chat_miembros ver" on public.chat_miembros for select to authenticated using (public.ve_chat(chat_id));
drop policy if exists "chat_miembros agregar" on public.chat_miembros;
create policy "chat_miembros agregar" on public.chat_miembros for insert to authenticated
  with check (exists (select 1 from public.chats c where c.id = chat_id and c.creado_por = auth.uid()));

drop policy if exists "mensajes ver" on public.mensajes;
create policy "mensajes ver" on public.mensajes for select to authenticated using (public.ve_chat(chat_id));
drop policy if exists "mensajes mandar" on public.mensajes;
create policy "mensajes mandar" on public.mensajes for insert to authenticated
  with check (autor_id = auth.uid() and public.ve_chat(chat_id)
    and obra_id is not distinct from (select obra_id from public.chats where id = chat_id));

drop policy if exists "movimientos ver" on public.movimientos;
create policy "movimientos ver" on public.movimientos for select to authenticated using (public.en_obra(obra_id));
drop policy if exists "movimientos crear" on public.movimientos;
create policy "movimientos crear" on public.movimientos for insert to authenticated
  with check (creado_por = auth.uid() and public.en_obra(obra_id));
drop policy if exists "movimientos actualizar" on public.movimientos;
create policy "movimientos actualizar" on public.movimientos for update to authenticated
  using (public.en_obra(obra_id)) with check (public.en_obra(obra_id));

-- ---------- Tiempo real ----------
do $$ begin alter publication supabase_realtime add table public.mensajes; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.movimientos; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.chats; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.chat_miembros; exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.perfiles; exception when duplicate_object then null; end $$;

-- ---------- Chat "Entre obras" (uno solo para todos) ----------
insert into public.chats (obra_id, tipo, nombre) values (null, 'entre_obras', 'Entre obras')
on conflict do nothing;

-- ---------- Obras iniciales ----------
insert into public.obras (nombre, orden) values
  ('Arribeños', 1), ('Mendoza', 2), ('La Pampa', 3), ('Teodoro', 4), ('11 de Septiembre', 5)
on conflict (nombre) do nothing;
