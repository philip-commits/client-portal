'use client'

import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import PortalNav from '../components/PortalNav'
import { CATEGORY_LABELS, type PriceBreak, type Product } from '../lib/types'

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [priceBreaks, setPriceBreaks] = useState<PriceBreak[]>([])
  const [companyName, setCompanyName] = useState('')
  const [loading, setLoading] = useState(true)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)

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
        supabase
          .from('products')
          .select('*')
          .eq('client_id', userData.client_id)
          .eq('is_active', true)
          .order('category'),
        supabase
          .from('price_breaks')
          .select('*')
          .eq('client_id', userData.client_id)
          .order('min_quantity', { ascending: true }),
      ])

      setProducts(productsRes.data || [])
      setPriceBreaks(pricesRes.data || [])
      setLoading(false)
    }
    load()
  }, [])

  const productBreaks = (productId: string) =>
    priceBreaks.filter(pb => pb.product_id === productId || pb.product_id === null)

  const lowestPrice = (productId: string) => {
    const breaks = productBreaks(productId)
    if (breaks.length === 0) return null
    return Math.min(...breaks.map(b => Number(b.unit_price)))
  }

  const grouped = products.reduce<Record<string, Product[]>>((acc, p) => {
    const key = p.category
    if (!acc[key]) acc[key] = []
    acc[key].push(p)
    return acc
  }, {})

  return (
    <div className="min-h-screen bg-gray-50">
      <PortalNav companyName={companyName} current="products" />

      <div className="max-w-6xl mx-auto px-6 py-10">
        <h1 className="text-2xl font-medium text-gray-900 mb-2">Your products</h1>
        <p className="text-gray-500 mb-10">
          Browse your catalog, view volume pricing, and place orders to any location.
        </p>

        {loading ? (
          <p className="text-gray-500">Loading products...</p>
        ) : products.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <div className="text-4xl mb-4">📦</div>
            <h2 className="font-medium text-gray-900 mb-2">No products yet</h2>
            <p className="text-gray-500 text-sm">
              Your product catalog will appear here once configured.
            </p>
          </div>
        ) : (
          <div className="space-y-10">
            {Object.entries(grouped).map(([category, items]) => (
              <div key={category}>
                <h2 className="text-lg font-medium text-gray-900 mb-4">
                  {CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] || category}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {items.map(product => {
                    const from = lowestPrice(product.id)
                    return (
                      <div
                        key={product.id}
                        className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:border-gray-400 transition-colors"
                      >
                        <div className="bg-gray-100 h-40 flex items-center justify-center">
                          {product.image_url ? (
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-4xl">
                              {product.category === 'polo' ? '👕' :
                               product.category === 'banner' ? '🪧' :
                               product.category === 'table_cover' ? '🏷️' : '📦'}
                            </span>
                          )}
                        </div>
                        <div className="p-5">
                          <h3 className="font-medium text-gray-900 mb-1">{product.name}</h3>
                          {product.sku && (
                            <p className="text-xs text-gray-400 mb-2">SKU: {product.sku}</p>
                          )}
                          {product.description && (
                            <p className="text-sm text-gray-500 mb-4 line-clamp-2">{product.description}</p>
                          )}
                          {from !== null && (
                            <p className="text-sm text-gray-900 mb-4">
                              From <span className="font-medium">${from.toFixed(2)}</span>/unit
                            </p>
                          )}
                          <div className="flex gap-2">
                            <button
                              onClick={() => setSelectedProduct(product)}
                              className="flex-1 border border-gray-200 text-gray-700 text-sm rounded-lg px-3 py-2 hover:bg-gray-50 transition-colors"
                            >
                              View pricing
                            </button>
                            <a
                              href={`/orders?product=${product.id}`}
                              className="flex-1 bg-gray-900 text-white text-sm rounded-lg px-3 py-2 text-center hover:bg-gray-700 transition-colors"
                            >
                              Order
                            </a>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl w-full max-w-md p-6 max-h-[80vh] overflow-y-auto">
            <h2 className="font-medium text-gray-900 mb-1">{selectedProduct.name}</h2>
            <p className="text-sm text-gray-500 mb-6">Volume price breaks</p>

            {productBreaks(selectedProduct.id).length === 0 ? (
              <p className="text-sm text-gray-500 mb-6">No pricing configured for this product.</p>
            ) : (
              <table className="w-full mb-6">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-sm text-gray-500 font-medium pb-3">Quantity</th>
                    <th className="text-left text-sm text-gray-500 font-medium pb-3">Unit price</th>
                  </tr>
                </thead>
                <tbody>
                  {productBreaks(selectedProduct.id).map(pb => (
                    <tr key={pb.id} className="border-b border-gray-100 last:border-0">
                      <td className="py-3 text-sm text-gray-900">
                        {pb.min_quantity.toLocaleString()}
                        {pb.max_quantity ? ` - ${pb.max_quantity.toLocaleString()}` : '+'}
                      </td>
                      <td className="py-3 text-sm text-gray-900">${Number(pb.unit_price).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setSelectedProduct(null)}
                className="flex-1 border border-gray-200 text-gray-700 text-sm rounded-lg px-4 py-2.5 hover:bg-gray-50"
              >
                Close
              </button>
              <a
                href={`/orders?product=${selectedProduct.id}`}
                className="flex-1 bg-gray-900 text-white text-sm rounded-lg px-4 py-2.5 text-center hover:bg-gray-700"
              >
                Place order
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
