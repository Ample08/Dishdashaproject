import { useCallback, useEffect, useState } from 'react'
import * as menuApi from '../../api/menu.js'

/* Read-only roll-up. There is no categories endpoint — categories live on the
   menu items themselves, so this walks the item list and tallies them. */
const CHUNK = 100
const MAX_PAGES = 20

export default function CategoriesTab({ brands }) {
  const [brand, setBrand] = useState('all')
  const [rows, setRows] = useState([])
  const [totalItems, setTotalItems] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const counts = new Map()
      let page = 1
      let total = 0
      for (; page <= MAX_PAGES; page += 1) {
        const res = await menuApi.listMenu({
          page, limit: CHUNK, sortBy: 'sort_order', sortOrder: 'asc',
          ...(brand !== 'all' && { brand }),
        })
        const items = res.data || []
        items.forEach((m) => {
          const key = m.category || 'Uncategorised'
          const row = counts.get(key) || { category: key, count: 0, brands: new Set() }
          row.count += 1
          if (m.brand_key) row.brands.add(m.brand_key)
          counts.set(key, row)
        })
        total += items.length
        if (!res.pagination?.hasNextPage) break
      }
      setRows([...counts.values()].map((r) => ({ ...r, brands: [...r.brands] })).sort((a, b) => b.count - a.count))
      setTotalItems(total)
    } catch (err) {
      setError(err.apiMessage || 'Could not load categories.')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [brand])

  useEffect(() => { load() }, [load])

  return (
    <div className="table-card">
      <div className="table-toolbar" style={{ gap: 10, flexWrap: 'wrap' }}>
        <div>
          <h3>Categories</h3>
          <div className="text-muted" style={{ fontSize: 12, marginTop: 2 }}>
            Every category in use across {totalItems} dishes. Edit a dish to move it between categories.
          </div>
        </div>
        {brands.length > 1 && (
          <select className="form-control select-sm" value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="all">All Brands</option>
            {brands.map((b) => <option key={b.id} value={b.brand_key}>{b.name}</option>)}
          </select>
        )}
      </div>

      {error && (
        <div className="alert alert-danger" style={{ margin: 16 }}>
          <i className="las la-exclamation-circle" /> {error}
          <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
        </div>
      )}

      <div className="table-scroll">
        <table className="data-table narrow">
          <thead><tr><th>Category</th><th>Brands</th><th>Dishes</th><th>Share</th></tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4}><div className="empty-state"><div className="spinner" /><p>Counting categories…</p></div></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={4}>
                <div className="empty-state">
                  <div className="es-ic"><i className="las la-tags" /></div>
                  <h4>No categories yet</h4>
                  <p>Categories appear here as soon as dishes are given one.</p>
                </div>
              </td></tr>
            ) : (
              rows.map((r) => {
                const pct = totalItems ? Math.round((r.count / totalItems) * 100) : 0
                return (
                  <tr key={r.category}>
                    <td className="td-strong">{r.category}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {r.brands.length === 0
                          ? <span className="text-muted">—</span>
                          : r.brands.map((b) => <span key={b} className="badge badge-pistachio">{b}</span>)}
                      </div>
                    </td>
                    <td><span className="badge badge-neutral">{r.count}</span></td>
                    <td style={{ minWidth: 140 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'var(--surface-soft)', overflow: 'hidden' }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: 'var(--pistachio)' }} />
                        </div>
                        <span className="text-muted" style={{ fontSize: 11.5 }}>{pct}%</span>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
