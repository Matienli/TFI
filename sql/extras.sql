-- ==========================================
-- EXTRAS 
-- ==========================================

-- ========= ENCUESTAS =========
create table public.encuestas (
 id bigserial primary key,
 pedido_id bigint unique references pedidos(id),
 comida integer,
 atencion integer,
 limpieza integer,
 comentario text,
 created_at timestamp default now()
);

-- ========= MENSAJES =========
create table public.chat_mensajes (
 id bigserial primary key,
 mesa_id bigint references mesas(id),
 emisor text,
 mensaje text,
 created_at timestamp default now()
);