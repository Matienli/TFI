-- Migración: cliente anónimo y mesa asignada en perfil
-- Ejecutar en Supabase SQL Editor si la tabla ya existe.

alter table public.profiles
  add column if not exists mesa_asignada integer;

alter table public.profiles drop constraint if exists profiles_perfil_check;
alter table public.profiles add constraint profiles_perfil_check check (
  perfil in (
    'duenio',
    'supervisor',
    'metre',
    'mozo',
    'cocinero',
    'cantinero',
    'cliente',
    'anonimo'
  )
);
