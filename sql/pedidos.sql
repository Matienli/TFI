create table public.pedidos (
  id bigserial primary key,
  cliente_id uuid not null references profiles(id),
  mesa_id bigint not null references mesas(id),

  estado text not null default 'pendiente_mozo',

  descuento integer default 0,
  propina integer default 0,
  total numeric(10,2) default 0,

  created_at timestamp default now(),

  constraint pedidos_estado_check check (
    estado in (
      'pendiente_mozo',
      'rechazado',
      'confirmado',
      'preparando',
      'listo',
      'entregado',
      'cuenta_solicitada',
      'pagado'
    )
  )
);