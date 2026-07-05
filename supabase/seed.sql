-- Manual seed script (alternative to `npm run seed`)
-- Run AFTER schema.sql and AFTER creating an auth user in Supabase Dashboard.
--
-- Steps:
-- 1. Supabase Dashboard → Authentication → Users → Add user
-- 2. Copy the user's UUID from auth.users (SQL: select id, email from auth.users;)
-- 3. Replace YOUR_AUTH_USER_UUID below
-- 4. Run this entire script in the SQL editor

do $$
declare
  v_user_id uuid := 'YOUR_AUTH_USER_UUID';
  v_client_id uuid;
  v_polo_id uuid;
  v_banner_id uuid;
  v_table_id uuid;
  v_location_id uuid;
  v_artwork_id uuid;
  v_order_id uuid;
begin
  insert into clients (company_name)
  values ('Demo Company')
  returning id into v_client_id;

  insert into users (id, client_id, full_name, email, role)
  values (v_user_id, v_client_id, 'Demo User', 'demo@example.com', 'client');

  insert into locations (client_id, name, contact_name, address_line1, city, state, zip)
  values
    (v_client_id, 'HQ — New York', 'Jane Smith', '350 5th Ave', 'New York', 'NY', '10118'),
    (v_client_id, 'West Coast — Los Angeles', 'Mike Chen', '1234 Sunset Blvd', 'Los Angeles', 'CA', '90026')
  returning id into v_location_id;

  insert into products (client_id, name, description, category, sku)
  values
    (v_client_id, 'Custom Polo Shirt', 'Embroidered logo polo, moisture-wicking', 'polo', 'POLO-001'),
    (v_client_id, 'Retractable Banner 33x80', 'Full-color retractable banner with stand', 'banner', 'BAN-001'),
    (v_client_id, '6ft Table Cover', 'Full-color fitted table throw', 'table_cover', 'TC-001');

  select id into v_polo_id from products where client_id = v_client_id and sku = 'POLO-001';
  select id into v_banner_id from products where client_id = v_client_id and sku = 'BAN-001';
  select id into v_table_id from products where client_id = v_client_id and sku = 'TC-001';

  insert into price_breaks (client_id, product_id, min_quantity, max_quantity, unit_price) values
    (v_client_id, v_polo_id, 25, 99, 18.50),
    (v_client_id, v_polo_id, 100, 249, 15.75),
    (v_client_id, v_polo_id, 250, null, 13.25),
    (v_client_id, v_banner_id, 1, 4, 89.00),
    (v_client_id, v_banner_id, 5, null, 72.00),
    (v_client_id, v_table_id, 1, 9, 145.00),
    (v_client_id, v_table_id, 10, null, 118.00);

  insert into artwork (client_id, product_id, title, version, status)
  values (v_client_id, v_polo_id, 'Polo Logo — Version 1', 1, 'pending')
  returning id into v_artwork_id;

  insert into orders (client_id, user_id, product_id, location_id, quantity, unit_price, total_price, status, notes)
  values (v_client_id, v_user_id, v_banner_id, v_location_id, 5, 72.00, 360.00, 'shipped', 'Rush order for trade show')
  returning id into v_order_id;

  insert into shipments (order_id, carrier, tracking_number, tracking_url, status, shipped_at)
  values (
    v_order_id,
    'UPS',
    '1Z999AA10123456784',
    'https://www.ups.com/track?tracknum=1Z999AA10123456784',
    'in_transit',
    now()
  );
end $$;
