-- ==========================================
-- RLS GENERAL 
-- Usuarios autenticados = acceso total
-- Modificar luego de realizadas las pruebas necesarias
-- ==========================================

-- ========= PROFILES =========
-- alter table public.profiles enable row level security;

-- create policy "profiles full access auth"
-- on public.profiles
-- for all
-- to authenticated
-- using (true)
-- with check (true);

-- ========= MESAS =========
alter table public.mesas enable row level security;

create policy "mesas full access auth"
on public.mesas
for all
to authenticated
using (true)
with check (true);

-- ========= LISTA_ESPERA =========
alter table public.lista_espera enable row level security;

create policy "lista_espera full access auth"
on public.lista_espera
for all
to authenticated
using (true)
with check (true);

-- ========= PRODUCTOS =========
-- alter table public.productos enable row level security;

-- create policy "productos full access auth"
-- on public.productos
-- for all
-- to authenticated
-- using (true)
-- with check (true);

-- ========= PEDIDOS =========
alter table public.pedidos enable row level security;

create policy "pedidos full access auth"
on public.pedidos
for all
to authenticated
using (true)
with check (true);

-- ========= PEDIDO_ITEMS =========
alter table public.pedido_items enable row level security;

create policy "pedido_items full access auth"
on public.pedido_items
for all
to authenticated
using (true)
with check (true);