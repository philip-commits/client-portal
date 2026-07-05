'use client'

interface PortalNavProps {
  companyName?: string
  current?: 'dashboard' | 'products' | 'orders' | 'pricing' | 'tracking' | 'artwork'
}

const links = [
  { href: '/dashboard', label: 'Dashboard', key: 'dashboard' as const },
  { href: '/products', label: 'Products', key: 'products' as const },
  { href: '/orders', label: 'Orders', key: 'orders' as const },
  { href: '/tracking', label: 'Tracking', key: 'tracking' as const },
  { href: '/pricing', label: 'Pricing', key: 'pricing' as const },
  { href: '/artwork', label: 'Artwork', key: 'artwork' as const },
]

export default function PortalNav({ companyName, current }: PortalNavProps) {
  return (
    <nav className="bg-white border-b border-gray-200">
      <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <a href="/dashboard" className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 bg-gray-900 rounded-lg" />
            <span className="font-medium text-gray-900 truncate">
              {companyName || 'Client Portal'}
            </span>
          </a>
          <div className="flex items-center gap-1 overflow-x-auto max-w-[min(100vw-12rem,42rem)] md:max-w-none">
            {links.map(link => (
              <a
                key={link.key}
                href={link.href}
                className={`text-sm px-3 py-1.5 rounded-lg transition-colors ${
                  current === link.key
                    ? 'bg-gray-900 text-white'
                    : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
        <button
          onClick={async () => {
            const { supabase } = await import('../supabase')
            await supabase.auth.signOut()
            window.location.href = '/'
          }}
          className="text-sm text-gray-500 hover:text-gray-900 transition-colors shrink-0"
        >
          Sign out
        </button>
      </div>
    </nav>
  )
}
