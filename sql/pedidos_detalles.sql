create table public.pedido_items (
  id bigserial primary key,
  pedido_id bigint not null references pedidos(id) on delete cascade,
  producto_id int8 not null references menu(id), -- Aca se cambio el nombre de la tabla y el tipo para coincidir con la existente
  cantidad integer not null,
  precio_unitario numeric(10,2) not null
);