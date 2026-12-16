-- =============================================================
-- App DIVERSO: caja por obra
-- Pegar TODO este archivo en Supabase > SQL Editor > Run (una sola vez)
-- =============================================================

-- Personas del equipo (se crea solo una fila por cada usuario que agregues)
create table if not exists public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  nombre text not null,
  rol text not null default 'miembro',
  created_at timestamptz not null default now()
);

create table if not exists public.obras (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  orden int not null default 0,
  archivada boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.mensajes (
  id bigint generated always as identity primary key,
  obra_id bigint not null references public.obras on delete cascade,
  autor_id uuid not null default auth.uid() references public.perfiles,
  texto text not null check (length(texto) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists mensajes_obra_idx on public.mensajes (obra_id, created_at);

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
  anulado boolean not null default false,
  anulado_por uuid references public.perfiles,
  anulado_at timestamptz
);
create index if not exists movimientos_obra_idx on public.movimientos (obra_id, created_at);

-- Cuando agregás un usuario en Authentication, se le crea su perfil.
-- El nombre sale de "nombre" en los metadatos o, si no hay, de la parte antes de la @ del mail.
create or replace function public.crear_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre)
  values (new.id, coalesce(new.raw_user_meta_data->>'nombre', initcap(split_part(new.email, '@', 1))))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.crear_perfil();

-- Seguridad: solo usuarios logueados ven y escriben. Nadie borra movimientos (se anulan).
alter table public.perfiles enable row level security;
alter table public.obras enable row level security;
alter table public.mensajes enable row level security;
alter table public.movimientos enable row level security;

drop policy if exists "ver perfiles" on public.perfiles;
create policy "ver perfiles" on public.perfiles for select to authenticated using (true);

drop policy if exists "ver obras" on public.obras;
create policy "ver obras" on public.obras for select to authenticated using (true);

drop policy if exists "ver mensajes" on public.mensajes;
create policy "ver mensajes" on public.mensajes for select to authenticated using (true);
drop policy if exists "mandar mensajes" on public.mensajes;
create policy "mandar mensajes" on public.mensajes for insert to authenticated with check (autor_id = auth.uid());

drop policy if exists "ver movimientos" on public.movimientos;
create policy "ver movimientos" on public.movimientos for select to authenticated using (true);
drop policy if exists "crear movimientos" on public.movimientos;
create policy "crear movimientos" on public.movimientos for insert to authenticated with check (creado_por = auth.uid());

-- Si se crea ya aplicado (al marcar un mensaje existente), queda registrado quién lo aplicó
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
drop policy if exists "actualizar movimientos" on public.movimientos;
create policy "actualizar movimientos" on public.movimientos for update to authenticated using (true) with check (true);

-- Que el monto/tipo/moneda no se puedan cambiar después de guardado: solo el tilde de Lebané o anularlo.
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

-- Tiempo real (que los mensajes aparezcan solos, como en WhatsApp)
do $$ begin
  alter publication supabase_realtime add table public.mensajes;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.movimientos;
exception when duplicate_object then null; end $$;

-- Obras iniciales
insert into public.obras (nombre, orden) values
  ('Arribeños', 1), ('Mendoza', 2), ('La Pampa', 3), ('Teodoro', 4), ('11 de Septiembre', 5)
on conflict (nombre) do nothing;
