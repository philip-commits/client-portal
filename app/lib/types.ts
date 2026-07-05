export type ProductCategory = 'polo' | 'banner' | 'table_cover' | 'other'

export type OrderStatus = 'pending' | 'in_production' | 'shipped' | 'delivered' | 'cancelled'

export type ShipmentStatus = 'label_created' | 'in_transit' | 'delivered' | 'exception'

export interface Client {
  id: string
  company_name: string
}

export interface Product {
  id: string
  client_id: string
  name: string
  description: string | null
  category: ProductCategory
  sku: string | null
  image_url: string | null
  is_active: boolean
}

export interface PriceBreak {
  id: string
  client_id: string
  product_id: string | null
  min_quantity: number
  max_quantity: number | null
  unit_price: number
}

export interface Location {
  id: string
  client_id: string
  name: string
  contact_name: string | null
  address_line1: string
  address_line2: string | null
  city: string
  state: string
  zip: string
  country: string
}

export interface Artwork {
  id: string
  client_id: string
  product_id: string | null
  title: string
  version: number
  status: 'pending' | 'approved' | 'changes_requested'
  thumbnail_url: string | null
  file_url: string | null
  created_at: string
}

export interface Order {
  id: string
  client_id: string
  user_id: string
  product_id: string | null
  artwork_id: string | null
  location_id: string | null
  quantity: number
  unit_price: number
  total_price: number
  status: OrderStatus
  notes: string | null
  ordered_at: string
  products?: Pick<Product, 'name' | 'category'> | null
  artwork?: Pick<Artwork, 'title'> | null
  locations?: Pick<Location, 'name' | 'city' | 'state'> | null
  shipments?: Shipment[]
}

export interface Shipment {
  id: string
  order_id: string
  carrier: string | null
  tracking_number: string
  tracking_url: string | null
  status: ShipmentStatus
  shipped_at: string | null
  delivered_at: string | null
}

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  polo: 'Polo Shirts',
  banner: 'Retractable Banners',
  table_cover: 'Table Covers',
  other: 'Other',
}

export function getUnitPrice(quantity: number, priceBreaks: PriceBreak[], productId?: string): number | null {
  const relevant = priceBreaks
    .filter(pb => !productId || pb.product_id === productId || pb.product_id === null)
    .filter(pb =>
      quantity >= pb.min_quantity &&
      (pb.max_quantity === null || quantity <= pb.max_quantity)
    )
    .sort((a, b) => {
      const aSpecific = a.product_id === productId ? 1 : 0
      const bSpecific = b.product_id === productId ? 1 : 0
      return bSpecific - aSpecific
    })

  return relevant[0] ? Number(relevant[0].unit_price) : null
}

export function formatAddress(loc: Location): string {
  const line2 = loc.address_line2 ? `, ${loc.address_line2}` : ''
  return `${loc.address_line1}${line2}, ${loc.city}, ${loc.state} ${loc.zip}`
}

/** Supabase may return a joined row as an object or a one-item array. */
export function getJoinedCompanyName(
  clients: Pick<Client, 'company_name'> | Pick<Client, 'company_name'>[] | null | undefined
): string {
  if (!clients) return ''
  if (Array.isArray(clients)) return clients[0]?.company_name ?? ''
  return clients.company_name
}
