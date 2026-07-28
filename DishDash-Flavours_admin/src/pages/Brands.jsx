import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { canManage } from '../config/roles.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import * as menuApi from '../api/menu.js'

const BANNERS = ['b1', 'b2', 'b3', 'b4']

// `categories` / `tags` may arrive as a JSON string, a comma list, or an array.
function parseList(raw) {
  if (Array.isArray(raw)) return raw
  if (!raw) return []
  try {
    const out = JSON.parse(raw)
    if (Array.isArray(out)) return out
  } catch { /* not JSON — fall through to comma split */ }
  return String(raw).split(',').map((x) => x.trim()).filter(Boolean)
}

function initialsOf(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
}

export default function Brands() {
  const { user } = useAuth()
  const canEdit = canManage(user, 'menu')

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null)

  // The brands endpoint returns the full list (no pagination).
  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await menuApi.listBrands()
      setRows(res.data || [])
    } catch (err) {
      setError(err.apiMessage || 'Could not load brands.')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const remove = async (b) => {
    if (!window.confirm(`Delete "${b.name}"? This cannot be undone.`)) return
    setBusyId(b.id)
    setError('')
    try { await menuApi.deleteBrand(b.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not delete the brand.') }
    finally { setBusyId(null) }
  }

  // KPI tiles are computed from the live rows.
  const kpis = useMemo(() => {
    const cuisines = new Set(rows.map((b) => b.cuisine).filter(Boolean))
    const categories = new Set(rows.flatMap((b) => parseList(b.categories)))
    const rated = rows.map((b) => Number(b.rating)).filter((n) => !Number.isNaN(n) && n > 0)
    const avg = rated.length ? rated.reduce((s, n) => s + n, 0) / rated.length : 0
    return { total: rows.length, cuisines: cuisines.size, categories: categories.size, avgRating: avg }
  }, [rows])

  return (
    <div className="anim-fade-in">
      <PageHeader crumb={['Organization']} title="Brands" subtitle="Every brand running on the platform">
        <button className="btn btn-outline btn-sm" onClick={load} disabled={loading}><i className="las la-sync" /> Refresh</button>
        {canEdit && (
          <button className="btn btn-primary btn-sm" onClick={() => setEditing({})}><i className="las la-plus" /> Add Brand</button>
        )}
      </PageHeader>

      <div className="kpi-grid cols-4 stagger">
        <div className="kpi-card"><div className="kpi-top"><span className="kpi-ic grape"><i className="las la-store" /></span></div><div className="kpi-value">{kpis.total}</div><div className="kpi-label">Total Brands</div></div>
        <div className="kpi-card"><div className="kpi-top"><span className="kpi-ic info"><i className="las la-utensils" /></span></div><div className="kpi-value">{kpis.cuisines}</div><div className="kpi-label">Cuisines</div></div>
        <div className="kpi-card"><div className="kpi-top"><span className="kpi-ic green"><i className="las la-list" /></span></div><div className="kpi-value">{kpis.categories}</div><div className="kpi-label">Menu Categories</div></div>
        <div className="kpi-card"><div className="kpi-top"><span className="kpi-ic warn"><i className="las la-star" /></span></div><div className="kpi-value">{kpis.avgRating ? kpis.avgRating.toFixed(1) : '—'}</div><div className="kpi-label">Average Rating</div></div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ margin: '18px 0 0' }}>
          <i className="las la-exclamation-circle" /> {error}
          <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="empty-state"><div className="spinner" /><p>Loading brands…</p></div>
      ) : rows.length === 0 && !canEdit ? (
        <div className="empty-state">
          <div className="es-ic"><i className="las la-store" /></div>
          <h4>No brands yet</h4>
          <p>Brands appear here once they've been added to the platform.</p>
        </div>
      ) : (
        <div className="entity-grid stagger mt-22">
          {rows.map((b, i) => {
            const tags = parseList(b.tags)
            const categories = parseList(b.categories)
            const busy = busyId === b.id
            return (
              <div className="entity-card" key={b.id}>
                <div className={`entity-banner ${BANNERS[i % BANNERS.length]}`}>
                  <div className="entity-logo" style={b.color ? { background: b.color, color: '#fff' } : undefined}>
                    {initialsOf(b.name)}
                  </div>
                </div>
                <div className="entity-body">
                  <div className="eb-top">
                    <div>
                      <h3>{b.name}</h3>
                      <div className="eb-sub"><i className="las la-utensils" /> {b.cuisine || 'Cuisine not set'}</div>
                      <div className="eb-sub" style={{ marginTop: 2 }}><i className="las la-key" /> {b.brand_key}</div>
                    </div>
                    <span className="badge badge-success"><i className="las la-star" /> {Number(b.rating || 0).toFixed(1)}
                      {b.rating_count && <span className="text-muted" style={{ fontWeight: 400 }}> ({b.rating_count})</span>}
                    </span>
                  </div>

                  {b.tagline && <div className="eb-sub" style={{ marginTop: 8 }}><i className="las la-quote-left" /> {b.tagline}</div>}
                  {b.branch && <div className="eb-sub" style={{ marginTop: 2 }}><i className="las la-map-marker" /> {b.branch}{b.distance ? ` · ${b.distance}` : ''}</div>}
                  {b.prep_time && <div className="eb-sub" style={{ marginTop: 2 }}><i className="las la-clock" /> {b.prep_time}</div>}

                  {tags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '10px 0 0' }}>
                      {tags.map((t) => <span key={t} className="badge badge-neutral">{t}</span>)}
                    </div>
                  )}

                  <div className="entity-stats">
                    <div className="entity-stat"><b>{categories.length}</b><span>Categories</span></div>
                    <div className="entity-stat"><b>{b.price_level || '—'}</b><span>Price</span></div>
                    <div className="entity-stat"><b>{b.sort_order ?? 0}</b><span>Sort</span></div>
                  </div>

                  {canEdit && (
                    <div className="entity-foot">
                      <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => setEditing(b)}><i className="las la-pen" /> Edit</button>
                      <button className="btn btn-ink btn-sm" disabled={busy} onClick={() => remove(b)}><i className="las la-trash" /> Delete</button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}

          {canEdit && (
            <button type="button" className="entity-card" onClick={() => setEditing({})}
              style={{ display: 'grid', placeItems: 'center', minHeight: 280, border: '2px dashed var(--border-strong)', background: 'var(--surface-soft)', cursor: 'pointer' }}>
              <div className="empty-state" style={{ padding: 20 }}>
                <div className="es-ic"><i className="las la-plus" /></div>
                <h4>Add a new brand</h4>
                <p>Launch another brand with its own branches, menu &amp; team.</p>
              </div>
            </button>
          )}
        </div>
      )}

      {editing && (
        <BrandModal
          brand={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load() }}
        />
      )}
    </div>
  )
}

/* ---- Create / edit a brand ---- */
function BrandModal({ brand, onClose, onSaved }) {
  const isNew = !brand.id
  const [form, setForm] = useState({
    brand_key: brand.brand_key || '',
    name: brand.name || '',
    cuisine: brand.cuisine || '',
    tagline: brand.tagline || '',
    rating: brand.rating ?? '',
    rating_count: brand.rating_count || '',
    price_level: brand.price_level || '',
    tags: parseList(brand.tags).join(', '),
    color: brand.color || '',
    logo_key: brand.logo_key || '',
    branch: brand.branch || '',
    distance: brand.distance || '',
    address: brand.address || '',
    prep_time: brand.prep_time || '',
    categories: parseList(brand.categories).join(', '),
    sort_order: brand.sort_order ?? 0,
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const splitList = (s) => s.split(',').map((x) => x.trim()).filter(Boolean)

  // Auto-suggest a key from the name for new brands.
  const onName = (v) => {
    set('name', v)
    if (isNew) set('brand_key', v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
  }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!form.brand_key || !form.name) {
      setErr('Brand key and name are required.'); return
    }
    setSaving(true)
    try {
      const payload = {
        brand_key: form.brand_key.trim(),
        name: form.name.trim(),
        cuisine: form.cuisine || undefined,
        tagline: form.tagline || undefined,
        ...(form.rating !== '' && { rating: Number(form.rating) }),
        rating_count: form.rating_count || undefined,
        price_level: form.price_level || undefined,
        // Stored as a short comma list server-side.
        tags: splitList(form.tags).join(', ') || undefined,
        color: form.color || undefined,
        logo_key: form.logo_key || undefined,
        branch: form.branch || undefined,
        distance: form.distance || undefined,
        address: form.address || undefined,
        prep_time: form.prep_time || undefined,
        categories: splitList(form.categories),
        sort_order: Number(form.sort_order) || 0,
      }
      if (isNew) await menuApi.createBrand(payload)
      else await menuApi.updateBrand(brand.id, payload)
      onSaved()
    } catch (error) {
      setErr(error.apiMessage || 'Could not save the brand.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h3>{isNew ? 'Add Brand' : `Edit ${brand.name}`}</h3>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
          {err && <div className="alert alert-danger"><i className="las la-exclamation-circle" /> {err}</div>}

          <div className="form-group">
            <label>Brand name</label>
            <input className="form-control" value={form.name} onChange={(e) => onName(e.target.value)} required />
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Brand key</label>
              <input className="form-control" value={form.brand_key} onChange={(e) => set('brand_key', e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Cuisine</label>
              <input className="form-control" value={form.cuisine} onChange={(e) => set('cuisine', e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label>Tagline</label>
            <input className="form-control" value={form.tagline} onChange={(e) => set('tagline', e.target.value)} />
          </div>

          <div className="form-row form-row-3">
            <div className="form-group">
              <label>Rating <span className="text-muted">(0–5)</span></label>
              <input type="number" step="0.1" min="0" max="5" className="form-control" value={form.rating} onChange={(e) => set('rating', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Rating count</label>
              <input className="form-control" value={form.rating_count} onChange={(e) => set('rating_count', e.target.value)} placeholder="1.2k" />
            </div>
            <div className="form-group">
              <label>Price level</label>
              <input className="form-control" value={form.price_level} onChange={(e) => set('price_level', e.target.value)} placeholder="$$" />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Tags <span className="text-muted">(comma-sep)</span></label>
              <input className="form-control" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="Grill, Family" />
            </div>
            <div className="form-group">
              <label>Categories <span className="text-muted">(comma-sep)</span></label>
              <input className="form-control" value={form.categories} onChange={(e) => set('categories', e.target.value)} placeholder="Starters, Mains" />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Colour</label>
              <input className="form-control" value={form.color} onChange={(e) => set('color', e.target.value)} placeholder="#8B6FC7" />
            </div>
            <div className="form-group">
              <label>Logo key</label>
              <input className="form-control" value={form.logo_key} onChange={(e) => set('logo_key', e.target.value)} />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Default branch</label>
              <input className="form-control" value={form.branch} onChange={(e) => set('branch', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Distance</label>
              <input className="form-control" value={form.distance} onChange={(e) => set('distance', e.target.value)} placeholder="2.4 km" />
            </div>
          </div>

          <div className="form-group">
            <label>Address</label>
            <input className="form-control" value={form.address} onChange={(e) => set('address', e.target.value)} />
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Prep time</label>
              <input className="form-control" value={form.prep_time} onChange={(e) => set('prep_time', e.target.value)} placeholder="20–30 min" />
            </div>
            <div className="form-group">
              <label>Sort order</label>
              <input type="number" className="form-control" value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
            </div>
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create Brand' : 'Save Changes'}</button>
        </div>
      </form>
    </div>
  )
}
