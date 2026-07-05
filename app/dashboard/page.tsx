'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import PortalNav from '../components/PortalNav'
import { getJoinedCompanyName } from '../lib/types'

export default function Dashboard() {
  const [companyName, setCompanyName] = useState('')
  const [stats, setStats] = useState({
    pendingArtwork: 0,
    activeOrders: 0,
    totalOrders: 0,
    inTransit: 0,
    locations: 0,
    products: 0,
  })
  const [recentOrders, setRecentOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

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

      setCompanyName(getJoinedCompanyName(userData.clients))
      const cid = userData.client_id

      const [artworkRes, ordersRes, locationsRes, productsRes, shipmentsRes] = await Promise.all([
        supabase.from('artwork').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('status', 'pending'),
        supabase.from('orders').select('id, status, quantity, total_price, ordered_at, products(name), locations(name, state)').eq('client_id', cid).order('ordered_at', { ascending: false }),
        supabase.from('locations').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('is_active', true),
        supabase.from('products').select('id', { count: 'exact', head: true }).eq('client_id', cid).eq('is_active', true),
        supabase.from('shipments').select('id, status, orders!inner(client_id)').eq('orders.client_id', cid).in('status', ['label_created', 'in_transit']),
      ])

      const orders = ordersRes.data || []
      setRecentOrders(orders.slice(0, 5))
      setStats({
        pendingArtwork: artworkRes.count || 0,
        activeOrders: orders.filter(o => ['pending', 'in_production', 'shipped'].includes(o.status)).length,
        totalOrders: orders.length,
        inTransit: shipmentsRes.data?.length || 0,
        locations: locationsRes.count || 0,
        products: productsRes.count || 0,
      })
      setLoading(false)
    }
    load()
  }, [])

  const cards = [
    { label: 'Products', value: stats.products, href: '/products' },
    { label: 'Ship-to locations', value: stats.locations, href: '/orders' },
    { label: 'Active orders', value: stats.activeOrders, href: '/orders' },
    { label: 'In transit', value: stats.inTransit, href: '/tracking' },
    { label: 'Pending artwork', value: stats.pendingArtwork, href: '/artwork' },
    { label: 'Total orders', value: stats.totalOrders, href: '/orders' },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <PortalNav companyName={companyName} current="dashboard" />

      <div className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-medium text-gray-900 mb-2">Welcome back</h1>
        <p className="text-gray-500 mb-10">Here&apos;s an overview of your account</p>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-10">
          {cards.map(card => (
            <a
              key={card.label}
              href={card.href}
              className="bg-white rounded-xl border border-gray-200 p-5 hover:border-gray-400 transition-colors"
            >
              <p className="text-sm text-gray-500 mb-1">{card.label}</p>
              <p className="text-2xl font-medium text-gray-900">
                {loading ? '—' : card.value}
              </p>
            </a>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
          <a href="/products" className="bg-white rounded-xl border border-gray-200 p-6 hover:border-gray-400 transition-colors">
            <div className="text-2xl mb-3">👕</div>
            <h2 className="font-medium text-gray-900 mb-1">Products</h2>
            <p className="text-sm text-gray-500">Browse polos, banners, and table covers</p>
          </a>
          <a href="/orders" className="bg-white rounded-xl border border-gray-200 p-6 hover:border-gray-400 transition-colors">
            <div className="text-2xl mb-3">📦</div>
            <h2 className="font-medium text-gray-900 mb-1">Place an order</h2>
            <p className="text-sm text-gray-500">Order to any of your locations</p>
          </a>
          <a href="/tracking" className="bg-white rounded-xl border border-gray-200 p-6 hover:border-gray-400 transition-colors">
            <div className="text-2xl mb-3">🚚</div>
            <h2 className="font-medium text-gray-900 mb-1">Tracking</h2>
            <p className="text-sm text-gray-500">All shipment tracking in one place</p>
          </a>
          <a href="/pricing" className="bg-white rounded-xl border border-gray-200 p-6 hover:border-gray-400 transition-colors">
            <div className="text-2xl mb-3">💰</div>
            <h2 className="font-medium text-gray-900 mb-1">Pricing</h2>
            <p className="text-sm text-gray-500">Volume price breaks by product</p>
          </a>
        </div>

        {recentOrders.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-medium text-gray-900">Recent orders</h2>
              <a href="/orders" className="text-sm text-gray-500 hover:text-gray-900">View all →</a>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Product</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Location</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Total</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map(order => (
                    <tr key={order.id} className="border-b border-gray-100 last:border-0">
                      <td className="px-6 py-4 text-sm text-gray-900">{order.products?.name || 'Order'}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {order.locations ? `${order.locations.name}, ${order.locations.state}` : '—'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">${Number(order.total_price).toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">{new Date(order.ordered_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
