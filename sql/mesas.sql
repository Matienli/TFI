create table public.mesas (
  id bigserial primary key,
  numero integer not null unique,
  capacidad integer not null,
  tipo text not null,
  estado text not null default 'libre',
  cliente_id uuid null references profiles(id),

  created_at timestamp default now(),

  constraint mesas_tipo_check check (
    tipo in ('vip','estandar','movilidad_reducida')
  ),

  constraint mesas_estado_check check (
    estado in ('libre','ocupada')
  )
);  