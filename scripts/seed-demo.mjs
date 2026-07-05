/**
 * Seeds a demo client, portal user, and sample catalog data in Supabase.
 *
 * Usage (from project root):
 *   npm run seed
 *
 * Optional env overrides in .env.local:
 *   SEED_EMAIL=demo@example.com
 *   SEED_PASSWORD=Demo1234!
 *   SEED_COMPANY="Demo Company"
 */

import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'

function loadEnvFile(path) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = value
  }
}

loadEnvFile(resolve(process.cwd(), '.env.local'))

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const email = process.env.SEED_EMAIL || 'demo@example.com'
const password = process.env.SEED_PASSWORD || 'Demo1234!'
const companyName = process.env.SEED_COMPANY || 'Demo Company'

if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

async function getOrCreateAuthUser() {
  const { data: listed, error: listError } = await supabase.auth.admin.listUsers()
  if (listError) throw listError

  const existing = listed.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())
  if (existing) {
    console.log(`Auth user already exists: ${email}`)
    return existing.id
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error) throw error
  console.log(`Created auth user: ${email}`)
  return data.user.id
}

async function assertSchemaReady() {
  const tables = ['clients', 'users', 'locations', 'products', 'price_breaks', 'artwork', 'orders', 'shipments']
  for (const table of tables) {
    const { error } = await supabase.from(table).select('id').limit(1)
    if (error?.message?.includes('schema cache') || error?.code === '42P01') {
      throw new Error(
        `Table "${table}" is missing. Run supabase/schema.sql in the Supabase SQL editor, then run npm run seed again.`
      )
    }
    if (error && !error.message.includes('0 rows')) {
      throw error
    }
  }
}

async function main() {
  console.log('Seeding demo portal data...\n')

  await assertSchemaReady()

  const userId = await getOrCreateAuthUser()

  const { data: existingClient } = await supabase
    .from('clients')
    .select('id')
    .eq('company_name', companyName)
    .maybeSingle()

  let clientId = existingClient?.id

  if (!clientId) {
    const { data: client, error } = await supabase
      .from('clients')
      .insert({ company_name: companyName })
      .select('id')
      .single()
    if (error) throw error
    clientId = client.id
    console.log(`Created client: ${companyName}`)
  } else {
    console.log(`Using existing client: ${companyName}`)
  }

  const { error: userRowError } = await supabase.from('users').upsert(
    {
      id: userId,
      client_id: clientId,
      full_name: 'Demo User',
      email,
      role: 'client',
    },
    { onConflict: 'id' }
  )
  if (userRowError) throw userRowError
  console.log('Linked auth user to client')

  // Clear prior demo catalog rows for idempotent re-runs
  await supabase.from('shipments').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  await supabase.from('orders').delete().eq('client_id', clientId)
  await supabase.from('approvals').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  await supabase.from('artwork').delete().eq('client_id', clientId)
  await supabase.from('price_breaks').delete().eq('client_id', clientId)
  await supabase.from('products').delete().eq('client_id', clientId)
  await supabase.from('locations').delete().eq('client_id', clientId)

  const { data: locations, error: locError } = await supabase
    .from('locations')
    .insert([
      {
        client_id: clientId,
        name: 'HQ — New York',
        contact_name: 'Jane Smith',
        address_line1: '350 5th Ave',
        city: 'New York',
        state: 'NY',
        zip: '10118',
      },
      {
        client_id: clientId,
        name: 'West Coast — Los Angeles',
        contact_name: 'Mike Chen',
        address_line1: '1234 Sunset Blvd',
        city: 'Los Angeles',
        state: 'CA',
        zip: '90026',
      },
    ])
    .select('id, name')
  if (locError) throw locError

  const { data: products, error: prodError } = await supabase
    .from('products')
    .insert([
      {
        client_id: clientId,
        name: 'Custom Polo Shirt',
        description: 'Embroidered logo polo, moisture-wicking',
        category: 'polo',
        sku: 'POLO-001',
      },
      {
        client_id: clientId,
        name: 'Retractable Banner 33x80',
        description: 'Full-color retractable banner with stand',
        category: 'banner',
        sku: 'BAN-001',
      },
      {
        client_id: clientId,
        name: '6ft Table Cover',
        description: 'Full-color fitted table throw',
        category: 'table_cover',
        sku: 'TC-001',
      },
    ])
    .select('id, name, sku')
  if (prodError) throw prodError

  const polo = products.find((p) => p.sku === 'POLO-001')
  const banner = products.find((p) => p.sku === 'BAN-001')
  const tableCover = products.find((p) => p.sku === 'TC-001')

  const { error: priceError } = await supabase.from('price_breaks').insert([
    { client_id: clientId, product_id: polo.id, min_quantity: 25, max_quantity: 99, unit_price: 18.5 },
    { client_id: clientId, product_id: polo.id, min_quantity: 100, max_quantity: 249, unit_price: 15.75 },
    { client_id: clientId, product_id: polo.id, min_quantity: 250, max_quantity: null, unit_price: 13.25 },
    { client_id: clientId, product_id: banner.id, min_quantity: 1, max_quantity: 4, unit_price: 89 },
    { client_id: clientId, product_id: banner.id, min_quantity: 5, max_quantity: null, unit_price: 72 },
    { client_id: clientId, product_id: tableCover.id, min_quantity: 1, max_quantity: 9, unit_price: 145 },
    { client_id: clientId, product_id: tableCover.id, min_quantity: 10, max_quantity: null, unit_price: 118 },
  ])
  if (priceError) throw priceError

  const { data: artwork, error: artError } = await supabase
    .from('artwork')
    .insert({
      client_id: clientId,
      product_id: polo.id,
      title: 'Polo Logo — Version 1',
      version: 1,
      status: 'pending',
    })
    .select('id')
    .single()
  if (artError) throw artError

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      client_id: clientId,
      user_id: userId,
      product_id: banner.id,
      location_id: locations[0].id,
      quantity: 5,
      unit_price: 72,
      total_price: 360,
      status: 'shipped',
      notes: 'Rush order for trade show',
    })
    .select('id')
    .single()
  if (orderError) throw orderError

  const { error: shipError } = await supabase.from('shipments').insert({
    order_id: order.id,
    carrier: 'UPS',
    tracking_number: '1Z999AA10123456784',
    tracking_url: 'https://www.ups.com/track?tracknum=1Z999AA10123456784',
    status: 'in_transit',
    shipped_at: new Date().toISOString(),
  })
  if (shipError) throw shipError

  console.log('\nDone! Sign in at http://localhost:3000 with:')
  console.log(`  Email:    ${email}`)
  console.log(`  Password: ${password}`)
  console.log(`  Company:  ${companyName}`)
}

main().catch((err) => {
  console.error('\nSeed failed:', err.message || err)
  if (err.message?.includes('relation') || err.code === '42P01') {
    console.error('\nRun supabase/schema.sql in the Supabase SQL editor first.')
  }
  process.exit(1)
})
