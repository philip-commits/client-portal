'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import PortalNav from '../components/PortalNav'
import { getUnitPrice, type Artwork, type Location, type Order, type PriceBreak, type Product } from '../lib/types'

type OrderWithRelations = Order & {
  products: { name: string } | null
  artwork: { title: string } | null
  locations: { name: string; city: string; state: string } | null
  shipments: { tracking_number: string; tracking_url: string | null; carrier: string | null }[]
}

export default function OrdersPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [locations, setLocations] = useState<Location[]>([])
  const [artwork, setArtwork] = useState<Artwork[]>([])
  const [orders, setOrders] = useState<OrderWithRelations[]>([])
  const [priceBreaks, setPriceBreaks] = useState<PriceBreak[]>([])
  const [companyName, setCompanyName] = useState('')
  const [userId, setUserId] = useState('')
  const [clientId, setClientId] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  const [selectedProduct, setSelectedProduct] = useState('')
  const [selectedLocation, setSelectedLocation] = useState('')
  const [selectedArtwork, setSelectedArtwork] = useState('')
  const [quantity, setQuantity] = useState(100)
  const [notes, setNotes] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const productParam = params.get('product')
    if (productParam) setSelectedProduct(productParam)
  }, [])

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/'; return }
      setUserId(user.id)

      const { data: userData } = await supabase
        .from('users')
        .select('client_id, clients(company_name)')
        .eq('id', user.id)
        .single()

      if (!userData) { setLoading(false); return }

      setClientId(userData.client_id)
      setCompanyName((userData.clients as { company_name: string })?.company_name || '')

      const cid = userData.client_id
      const [productsRes, locationsRes, artworkRes, pricesRes, ordersRes] = await Promise.all([
        supabase.from('products').select('*').eq('client_id', cid).eq('is_active', true).order('name'),
        supabase.from('locations').select('*').eq('client_id', cid).eq('is_active', true).order('name'),
        supabase.from('artwork').select('*').eq('client_id', cid).eq('status', 'approved').order('created_at', { ascending: false }),
        supabase.from('price_breaks').select('*').eq('client_id', cid).order('min_quantity', { ascending: true }),
        supabase.from('orders').select(`
          *,
          products(name),
          artwork(title),
          locations(name, city, state),
          shipments(tracking_number, tracking_url, carrier)
        `).eq('client_id', cid).order('ordered_at', { ascending: false }),
      ])

      setProducts(productsRes.data || [])
      setLocations(locationsRes.data || [])
      setArtwork(artworkRes.data || [])
      setPriceBreaks(pricesRes.data || [])
      setOrders((ordersRes.data as OrderWithRelations[]) || [])
      setLoading(false)
    }
    load()
  }, [])

  const unitPrice = selectedProduct ? getUnitPrice(quantity, priceBreaks, selectedProduct) : null
  const total = unitPrice ? unitPrice * quantity : null

  const productBreaks = selectedProduct
    ? priceBreaks.filter(pb => pb.product_id === selectedProduct || pb.product_id === null)
    : []

  const productArtwork = selectedProduct
    ? artwork.filter(a => !a.product_id || a.product_id === selectedProduct)
    : artwork

  const handleOrder = async () => {
    if (!selectedProduct || !selectedLocation || !unitPrice || !userId || !clientId) return
    setSubmitting(true)

    const { error } = await supabase.from('orders').insert({
      client_id: clientId,
      user_id: userId,
      product_id: selectedProduct,
      artwork_id: selectedArtwork || null,
      location_id: selectedLocation,
      quantity,
      unit_price: unitPrice,
      total_price: total,
      notes: notes || null,
      status: 'pending',
    })

    if (!error) {
      const { data: ordersData } = await supabase
        .from('orders')
        .select(`
          *,
          products(name),
          artwork(title),
          locations(name, city, state),
          shipments(tracking_number, tracking_url, carrier)
        `)
        .eq('client_id', clientId)
        .order('ordered_at', { ascending: false })

      setOrders((ordersData as OrderWithRelations[]) || [])
      setSuccess(true)
      setSelectedArtwork('')
      setNotes('')
      setTimeout(() => setSuccess(false), 4000)
    }
    setSubmitting(false)
  }

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      pending: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
      in_production: 'bg-blue-50 text-blue-700 border border-blue-200',
      shipped: 'bg-purple-50 text-purple-700 border border-purple-200',
      delivered: 'bg-green-50 text-green-700 border border-green-200',
      cancelled: 'bg-gray-50 text-gray-500 border border-gray-200',
    }
    const labels: Record<string, string> = {
      pending: 'Pending',
      in_production: 'In production',
      shipped: 'Shipped',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
    }
    return (
      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${styles[status]}`}>
        {labels[status]}
      </span>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <PortalNav companyName={companyName} current="orders" />

      <div className="max-w-5xl mx-auto px-6 py-10">
        {success && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl px-6 py-4 mb-8 text-sm font-medium">
            Order placed successfully! We will be in touch shortly.
          </div>
        )}

        <h1 className="text-2xl font-medium text-gray-900 mb-2">Place an order</h1>
        <p className="text-gray-500 mb-8">
          Select a product, choose a ship-to location, and we will dropship directly.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 mb-12">
          <div className="lg:col-span-3 bg-white rounded-xl border border-gray-200 p-6">
            {loading ? (
              <p className="text-gray-500 text-sm">Loading...</p>
            ) : products.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500 text-sm mb-3">No products configured yet.</p>
                <a href="/products" className="text-sm text-gray-900 underline">View products</a>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">Product</label>
                  <select
                    value={selectedProduct}
                    onChange={(e) => { setSelectedProduct(e.target.value); setSelectedArtwork('') }}
                    className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900"
                  >
                    <option value="">Choose a product...</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm text-gray-600 mb-1">Ship to location</label>
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900"
                  >
                    <option value="">Choose a location...</option>
                    {locations.map(loc => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name} — {loc.city}, {loc.state}
                      </option>
                    ))}
                  </select>
                  {locations.length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">No locations configured. Contact your account manager to add ship-to addresses.</p>
                  )}
                </div>

                {productArtwork.length > 0 && (
                  <div>
                    <label className="block text-sm text-gray-600 mb-1">Artwork (optional)</label>
                    <select
                      value={selectedArtwork}
                      onChange={(e) => setSelectedArtwork(e.target.value)}
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900"
                    >
                      <option value="">Use default artwork</option>
                      {productArtwork.map(a => (
                        <option key={a.id} value={a.id}>{a.title}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-sm text-gray-600 mb-1">Quantity</label>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900"
                    min="1"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-600 mb-1">Notes (optional)</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 h-20 resize-none"
                    placeholder="Size breakdown, rush request, special instructions..."
                  />
                </div>

                {unitPrice ? (
                  <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Unit price</span>
                      <span className="text-gray-900">${unitPrice.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Quantity</span>
                      <span className="text-gray-900">{quantity.toLocaleString()}</span>
                    </div>
                    <div className="border-t border-gray-200 pt-2 flex justify-between font-medium">
                      <span className="text-gray-900">Total</span>
                      <span className="text-gray-900">${total?.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                  </div>
                ) : selectedProduct && quantity > 0 ? (
                  <p className="text-sm text-red-500">No pricing tier for this quantity.</p>
                ) : null}

                <button
                  onClick={handleOrder}
                  disabled={!selectedProduct || !selectedLocation || !unitPrice || submitting}
                  className="w-full bg-gray-900 text-white text-sm rounded-lg px-4 py-2.5 hover:bg-gray-700 transition-colors disabled:opacity-40"
                >
                  {submitting ? 'Placing order...' : 'Place order'}
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="font-medium text-gray-900 mb-4">Price breaks</h2>
            {!selectedProduct ? (
              <p className="text-sm text-gray-500">Select a product to see volume pricing.</p>
            ) : productBreaks.length === 0 ? (
              <p className="text-sm text-gray-500">No pricing configured.</p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-sm text-gray-500 font-medium pb-3">Qty</th>
                    <th className="text-left text-sm text-gray-500 font-medium pb-3">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {productBreaks.map(pb => {
                    const isActive = quantity >= pb.min_quantity && (pb.max_quantity === null || quantity <= pb.max_quantity)
                    return (
                      <tr key={pb.id} className={`border-b border-gray-100 last:border-0 ${isActive ? 'bg-green-50' : ''}`}>
                        <td className="py-3 text-sm text-gray-900">
                          {pb.min_quantity.toLocaleString()}{pb.max_quantity ? `–${pb.max_quantity.toLocaleString()}` : '+'}
                          {isActive && <span className="ml-1 text-xs text-green-600">✓</span>}
                        </td>
                        <td className="py-3 text-sm text-gray-900">${Number(pb.unit_price).toFixed(2)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-medium text-gray-900">Order history</h2>
            <a href="/tracking" className="text-sm text-gray-500 hover:text-gray-900">View all tracking →</a>
          </div>

          {orders.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
              <div className="text-4xl mb-4">📦</div>
              <p className="text-gray-500 text-sm">No orders yet.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Product</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Location</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Qty</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Total</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Date</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Status</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Tracking</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map(order => (
                    <tr key={order.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {order.products?.name || order.artwork?.title || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {order.locations ? `${order.locations.name}, ${order.locations.state}` : '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">{order.quantity.toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">${Number(order.total_price).toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">{new Date(order.ordered_at).toLocaleDateString()}</td>
                      <td className="px-6 py-4">{statusBadge(order.status)}</td>
                      <td className="px-6 py-4 text-sm">
                        {order.shipments?.length > 0 ? (
                          order.shipments.map((s, i) => (
                            s.tracking_url ? (
                              <a
                                key={i}
                                href={s.tracking_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-gray-900 underline hover:no-underline block"
                              >
                                {s.tracking_number}
                              </a>
                            ) : (
                              <span key={i} className="text-gray-500 font-mono text-xs block">{s.tracking_number}</span>
                            )
                          ))
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
