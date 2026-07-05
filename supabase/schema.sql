-- Client Portal schema
-- Run this in your Supabase SQL editor to set up the database.

-- Clients (your customers)
create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  created_at timestamptz default now()
);

-- Portal users linked to Supabase auth
create table if not exists users (
  id uuid primary key references auth.users(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  full_name text,
  email text,
  role text not null default 'client' check (role in ('client', 'staff')),
  created_at timestamptz default now()
);

-- Ship-to locations (multi-location clients)
create table if not exists locations (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  name text not null,
  contact_name text,
  address_line1 text not null,
  address_line2 text,
  city text not null,
  state text not null,
  zip text not null,
  country text default 'US',
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Product catalog per client
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  name text not null,
  description text,
  category text not null check (category in ('polo', 'banner', 'table_cover', 'other')),
  sku text,
  image_url text,
  is_active boolean default true,
  created_at timestamptz default now()
);

-- Volume price breaks (per product)
create table if not exists price_breaks (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  product_id uuid references products(id) on delete cascade,
  min_quantity integer not null,
  max_quantity integer,
  unit_price numeric(10, 2) not null,
  created_at timestamptz default now()
);

-- Artwork proofs for approval
create table if not exists artwork (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  title text not null,
  version integer default 1,
  status text default 'pending' check (status in ('pending', 'approved', 'changes_requested')),
  thumbnail_url text,
  file_url text,
  created_at timestamptz default now()
);

-- Artwork approval audit trail
create table if not exists approvals (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references artwork(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  decision text not null check (decision in ('approved', 'changes_requested')),
  comments text,
  created_at timestamptz default now()
);

-- Orders
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  artwork_id uuid references artwork(id) on delete set null,
  location_id uuid references locations(id) on delete set null,
  quantity integer not null,
  unit_price numeric(10, 2) not null,
  total_price numeric(10, 2) not null,
  status text default 'pending' check (status in ('pending', 'in_production', 'shipped', 'delivered', 'cancelled')),
  notes text,
  ordered_at timestamptz default now()
);

-- Shipments / tracking (supports multiple drops per order)
create table if not exists shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  carrier text,
  tracking_number text not null,
  tracking_url text,
  status text default 'label_created' check (status in ('label_created', 'in_transit', 'delivered', 'exception')),
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz default now()
);

-- Row Level Security
alter table clients enable row level security;
alter table users enable row level security;
alter table locations enable row level security;
alter table products enable row level security;
alter table price_breaks enable row level security;
alter table artwork enable row level security;
alter table approvals enable row level security;
alter table orders enable row level security;
alter table shipments enable row level security;

-- Helper: get current user's client_id
create or replace function get_my_client_id()
returns uuid as $$
  select client_id from users where id = auth.uid()
$$ language sql stable security definer;

-- RLS policies (clients read their own data)
create policy "users read own profile" on users for select using (id = auth.uid());
create policy "clients read own" on clients for select using (id = get_my_client_id());
create policy "locations read own" on locations for select using (client_id = get_my_client_id());
create policy "products read own" on products for select using (client_id = get_my_client_id());
create policy "price_breaks read own" on price_breaks for select using (client_id = get_my_client_id());
create policy "artwork read own" on artwork for select using (client_id = get_my_client_id());
create policy "artwork update own" on artwork for update using (client_id = get_my_client_id());
create policy "approvals insert own" on approvals for insert with check (user_id = auth.uid());
create policy "orders read own" on orders for select using (client_id = get_my_client_id());
create policy "orders insert own" on orders for insert with check (client_id = get_my_client_id() and user_id = auth.uid());
create policy "shipments read own" on shipments for select using (
  order_id in (select id from orders where client_id = get_my_client_id())
);

-- Sample seed data (replace client_id after creating your first client)
-- insert into products (client_id, name, description, category, sku) values
--   ('YOUR_CLIENT_ID', 'Custom Polo Shirt', 'Embroidered logo polo, moisture-wicking', 'polo', 'POLO-001'),
--   ('YOUR_CLIENT_ID', 'Retractable Banner 33x80', 'Full-color retractable banner with stand', 'banner', 'BAN-001'),
--   ('YOUR_CLIENT_ID', '6ft Table Cover', 'Full-color fitted table throw', 'table_cover', 'TC-001');
