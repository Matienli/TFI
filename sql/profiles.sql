create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,

  nombre text not null,
  apellido text not null,

  dni text not null unique,

  email text not null,

  foto_url text,

  -- Mas adelante crear una tabla aparte
  perfil text not null default 'cliente' check (perfil in (
    'duenio',
    'supervisor',
    'metre',
    'mozo',
    'cocinero',
    'cantinero',
    'cliente',
    'anonimo'
  )),

  mesa_asignada integer,

  estado text not null default 'pendiente' check (estado in (
    'pendiente',
    'aprobado',
    'rechazado'
  )),

  created_at timestamp default now()
);

-- Limita el acceso a la informacion desde la anon key de la API
alter table profiles enable row level security;

-- Esto asegura que los usuarios solamente puedan seleccionar perfiles que coincidan con su uuid
drop policy if exists "Users can view their profile" on profiles;
create policy "Users can view their profile"
on profiles
for select
using (auth.uid() = id);

create policy "Allow insert own profile"
on profiles
for insert
to authenticated
with check (auth.uid() = id);

-- Politicas del bucket
create policy "Allow upload"
on storage.objects
for insert
to authenticated
with check (true);

create policy "Allow read"
on storage.objects
for select
to public
using (true);