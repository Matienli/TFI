create table public.lista_espera (
  id bigserial primary key,
  cliente_id uuid not null references profiles(id),
  estado text not null default 'esperando',
  created_at timestamp default now(),

  constraint espera_estado_check check (
    estado in ('esperando','asignado','cancelado')
  )
);