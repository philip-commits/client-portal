'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import PortalNav from '../components/PortalNav'
import { CATEGORY_LABELS, getUnitPrice, type PriceBreak, type Product } from '../lib/types'

export default function PricingPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [priceBreaks, setPriceBreaks] = useState<PriceBreak[]>([])
  const [companyName, setCompanyName] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<string>('')
  const [quantity, setQuantity] = useState(100)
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

      setCompanyName((userData.clients as { company_name: string })?.company_name || '')

      const [productsRes, pricesRes] = await Promise.all([
        supabase.from('products').select('*').eq('client_id', userData.client_id).eq('is_active', true).order('name'),
        supabase.from('price_breaks').select('*').eq('client_id', userData.client_id).order('min_quantity', { ascending: true }),
      ])

      const prods = productsRes.data || []
      setProducts(prods)
      setPriceBreaks(pricesRes.data || [])
      if (prods.length > 0) setSelectedProduct(prods[0].id)
      setLoading(false)
    }
    load()
  }, [])

  const productBreaks = selectedProduct
    ? priceBreaks.filter(pb => pb.product_id === selectedProduct || pb.product_id === null)
    : priceBreaks

  const unitPrice = selectedProduct ? getUnitPrice(quantity, priceBreaks, selectedProduct) : null
  const total = unitPrice ? unitPrice * quantity : null
  const selected = products.find(p => p.id === selectedProduct)

  return (
    <div className="min-h-screen bg-gray-50">
      <PortalNav companyName={companyName} current="pricing" />

      <div className="max-w-3xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-medium text-gray-900 mb-2">Quantity price breaks</h1>
        <p className="text-gray-500 mb-10">The more you order, the more you save.</p>

        {loading ? (
          <p className="text-gray-500">Loading pricing...</p>
        ) : products.length === 0 && priceBreaks.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <p className="text-gray-500 text-sm">No pricing configured yet.</p>
          </div>
        ) : (
          <div>
            {products.length > 0 && (
              <div className="mb-6">
                <label className="block text-sm text-gray-600 mb-1">Product</label>
                <select
                  value={selectedProduct}
                  onChange={(e) => setSelectedProduct(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({CATEGORY_LABELS[p.category]})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mb-8">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Quantity</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">Unit price</th>
                    <th className="text-left text-sm text-gray-500 font-medium px-6 py-4">You save</th>
                  </tr>
                </thead>
                <tbody>
                  {productBreaks.map((pb, i) => {
                    const baseline = productBreaks[0]?.unit_price
                    const savings = baseline ? ((Number(baseline) - Number(pb.unit_price)) / Number(baseline) * 100).toFixed(0) : 0
                    const isActive = quantity >= pb.min_quantity && (pb.max_quantity === null || quantity <= pb.max_quantity)
                    return (
                      <tr key={pb.id} className={`border-b border-gray-100 last:border-0 ${isActive ? 'bg-green-50' : ''}`}>
                        <td className="px-6 py-4 text-gray-900">
                          {pb.min_quantity.toLocaleString()}{pb.max_quantity ? ` - ${pb.max_quantity.toLocaleString()}` : '+'}
                          {isActive && <span className="ml-2 text-xs text-green-600 font-medium">your tier</span>}
                        </td>
                        <td className="px-6 py-4 text-gray-900">${Number(pb.unit_price).toFixed(2)}</td>
                        <td className="px-6 py-4 text-gray-500">
                          {i === 0 ? '-' : <span className="text-green-600 font-medium">{savings}% off</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <h2 className="font-medium text-gray-900 mb-6">Order calculator</h2>
              <div className="mb-6">
                <label className="block text-sm text-gray-600 mb-1">How many units do you need?</label>
                <input
                  type="number"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900"
                  min="1"
                />
              </div>
              {unitPrice ? (
                <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                  {selected && <p className="text-sm text-gray-500 mb-2">{selected.name}</p>}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Unit price</span>
                    <span className="text-gray-900">${unitPrice.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Quantity</span>
                    <span className="text-gray-900">{quantity.toLocaleString()}</span>
                  </div>
                  <div className="border-t border-gray-200 pt-2 flex justify-between font-medium">
                    <span className="text-gray-900">Estimated total</span>
                    <span className="text-gray-900">${Number(total).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-red-500">No pricing tier found for this quantity.</p>
              )}
              <a
                href={selectedProduct ? `/orders?product=${selectedProduct}` : '/orders'}
                className="mt-4 block w-full bg-gray-900 text-white text-sm rounded-lg px-4 py-2.5 text-center hover:bg-gray-700 transition-colors"
              >
                Place an order
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
