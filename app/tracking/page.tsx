'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import PortalNav from '../components/PortalNav'
import { type Order, type Shipment } from '../lib/types'

type OrderWithRelations = Order & {
  products: { name: string; category: string } | null
  locations: { name: string; city: string; state: string; contact_name: string | null; address_line1: string; address_line2: string | null; zip: string } | null
  shipments: Shipment[]
}

export default function TrackingPage() {
  const [orders, setOrders] = useState<OrderWithRelations[]>([])
  const [companyName, setCompanyName] = useState('')
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'in_transit' | 'delivered'>('all')

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/'; return }

      const { data: userData } = await supabase
        .from('users')
        .select('client_id, clients(company_name)')
        .eq('id', user.id)
        .single()

      if (!userData) { setLoading(false); return }

      setCompanyName((userData.clients as { company_name: string })?.company_name || '')

      const { data } = await supabase
        .from('orders')
        .select(`
          *,
          products(name, category),
          locations(name, city, state, contact_name, address_line1, address_line2, zip),
          shipments(*)
        `)
        .eq('client_id', userData.client_id)
        .in('status', ['shipped', 'delivered', 'in_production'])
        .order('ordered_at', { ascending: false })

      setOrders((data as OrderWithRelations[]) || [])
      setLoading(false)
    }
    load()
  }, [])

  const allShipments = orders.flatMap(order =>
    (order.shipments || []).map(shipment => ({ shipment, order }))
  )

  const filtered = allShipments.filter(({ shipment }) => {
    if (filter === 'in_transit') return shipment.status === 'in_transit' || shipment.status === 'label_created'
    if (filter === 'delivered') return shipment.status === 'delivered'
    return true
  })

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      label_created: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
      in_transit: 'bg-blue-50 text-blue-700 border border-blue-200',
      delivered: 'bg-green-50 text-green-700 border border-green-200',
      exception: 'bg-red-50 text-red-700 border border-red-200',
    }
    const labels: Record<string, string> = {
      label_created: 'Label created',
      in_transit: 'In transit',
      delivered: 'Delivered',
      exception: 'Exception',
    }
    return (
      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${styles[status] || styles.label_created}`}>
        {labels[status] || status}
      </span>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <PortalNav companyName={companyName} current="tracking" />

      <div className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-medium text-gray-900 mb-2">Shipment tracking</h1>
        <p className="text-gray-500 mb-8">
          All tracking numbers in one place — no more digging through supplier websites.
        </p>

        <div className="flex gap-2 mb-8">
          {(['all', 'in_transit', 'delivered'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-sm px-4 py-2 rounded-lg transition-colors ${
                filter === f
                  ? 'bg-gray-900 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:border-gray-400'
              }`}
            >
              {f === 'all' ? 'All shipments' : f === 'in_transit' ? 'In transit' : 'Delivered'}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-gray-500">Loading tracking...</p>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <div className="text-4xl mb-4">🚚</div>
            <h2 className="font-medium text-gray-900 mb-2">No shipments yet</h2>
            <p className="text-gray-500 text-sm">
              Tracking numbers will appear here once your orders ship.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map(({ shipment, order }) => (
              <div key={shipment.id} className="bg-white rounded-xl border border-gray-200 p-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-medium text-gray-900">
                        {order.products?.name || 'Order'}
                      </h3>
                      {statusBadge(shipment.status)}
                    </div>
                    {order.locations && (
                      <p className="text-sm text-gray-500 mb-1">
                        Ship to: {order.locations.name}
                        {order.locations.contact_name ? ` (${order.locations.contact_name})` : ''}
                        {' — '}{order.locations.city}, {order.locations.state}
                      </p>
                    )}
                    <p className="text-sm text-gray-500">
                      Qty: {order.quantity.toLocaleString()} · Ordered {new Date(order.ordered_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="sm:text-right shrink-0">
                    {shipment.carrier && (
                      <p className="text-sm text-gray-500 mb-1">{shipment.carrier}</p>
                    )}
                    <p className="font-mono text-sm text-gray-900 mb-2">{shipment.tracking_number}</p>
                    {shipment.tracking_url ? (
                      <a
                        href={shipment.tracking_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-gray-900 underline hover:no-underline"
                      >
                        Track shipment →
                      </a>
                    ) : (
                      <p className="text-xs text-gray-400">Tracking link not available</p>
                    )}
                  </div>
                </div>

                {shipment.shipped_at && (
                  <p className="text-xs text-gray-400 mt-4 pt-4 border-t border-gray-100">
                    Shipped {new Date(shipment.shipped_at).toLocaleDateString()}
                    {shipment.delivered_at && ` · Delivered ${new Date(shipment.delivered_at).toLocaleDateString()}`}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
