'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import PortalNav from '../components/PortalNav'
import { getJoinedCompanyName } from '../lib/types'

export default function ArtworkPage() {
  const [artwork, setArtwork] = useState<any[]>([])
  const [user, setUser] = useState<any>(null)
  const [companyName, setCompanyName] = useState('')
  const [loading, setLoading] = useState(true)
  const [comment, setComment] = useState('')
  const [selected, setSelected] = useState<any>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { window.location.href = '/'; return }
      setUser(user)

      const { data: userData } = await supabase
        .from('users')
        .select('client_id, clients(company_name)')
        .eq('id', user.id)
        .single()

      if (userData) {
        setCompanyName(getJoinedCompanyName(userData.clients))
      }

      if (userData) {
        const { data: artworkData } = await supabase
          .from('artwork')
          .select('*')
          .eq('client_id', userData.client_id)
          .order('created_at', { ascending: false })
        setArtwork(artworkData || [])
      }
      setLoading(false)
    }
    load()
  }, [])

  const handleDecision = async (decision: 'approved' | 'changes_requested') => {
    if (!selected || !user) return
    setSubmitting(true)

    await supabase.from('approvals').insert({
      artwork_id: selected.id,
      user_id: user.id,
      decision,
      comments: comment,
    })

    await supabase
      .from('artwork')
      .update({ status: decision })
      .eq('id', selected.id)

    setArtwork(prev => prev.map(a =>
      a.id === selected.id ? { ...a, status: decision } : a
    ))
    setSelected(null)
    setComment('')
    setSubmitting(false)
  }

  const statusBadge = (status: string) => {
    const styles: any = {
      pending: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
      approved: 'bg-green-50 text-green-700 border border-green-200',
      changes_requested: 'bg-red-50 text-red-700 border border-red-200',
    }
    const labels: any = {
      pending: 'Pending review',
      approved: 'Approved',
      changes_requested: 'Changes requested',
    }
    return (
      <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${styles[status]}`}>
        {labels[status]}
      </span>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <PortalNav companyName={companyName} current="artwork" />

      <div className="max-w-6xl mx-auto px-6 py-10">
        {loading ? (
          <p className="text-gray-500">Loading artwork...</p>
        ) : artwork.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <div className="text-4xl mb-4">🎨</div>
            <h2 className="font-medium text-gray-900 mb-2">No artwork yet</h2>
            <p className="text-gray-500 text-sm">Your artwork proofs will appear here when they're ready for review.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {artwork.map(item => (
              <div key={item.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                {/* Artwork preview */}
                <div className="bg-gray-100 h-48 flex items-center justify-center">
                  {item.thumbnail_url ? (
                    <img src={item.thumbnail_url} alt={item.title} className="h-full w-full object-cover"/>
                  ) : (
                    <div className="text-4xl">🖼️</div>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <h3 className="font-medium text-gray-900">{item.title}</h3>
                    {statusBadge(item.status)}
                  </div>
                  <p className="text-xs text-gray-400 mb-4">Version {item.version} · {new Date(item.created_at).toLocaleDateString()}</p>
                  {item.status === 'pending' && (
                    <button
                      onClick={() => setSelected(item)}
                      className="w-full bg-gray-900 text-white text-sm rounded-lg px-4 py-2 hover:bg-gray-700 transition-colors"
                    >
                      Review artwork
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Review modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl w-full max-w-lg p-6">
            <h2 className="font-medium text-gray-900 mb-1">{selected.title}</h2>
            <p className="text-sm text-gray-500 mb-6">Version {selected.version}</p>

            {selected.file_url && (
              <img src={selected.file_url} alt={selected.title} className="w-full rounded-lg mb-6 border border-gray-200"/>
            )}

            <label className="block text-sm text-gray-600 mb-1">Comments (optional)</label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-gray-900 mb-4 h-24 resize-none"
              placeholder="Add any notes or feedback..."
            />

            <div className="flex gap-3">
              <button
                onClick={() => handleDecision('changes_requested')}
                disabled={submitting}
                className="flex-1 border border-gray-200 text-gray-700 text-sm rounded-lg px-4 py-2.5 hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Request changes
              </button>
              <button
                onClick={() => handleDecision('approved')}
                disabled={submitting}
                className="flex-1 bg-green-600 text-white text-sm rounded-lg px-4 py-2.5 hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                ✓ Approve artwork
              </button>
            </div>

            <button
              onClick={() => { setSelected(null); setComment('') }}
              className="w-full mt-3 text-sm text-gray-400 hover:text-gray-600"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}