import { useCallback, useEffect, useState } from 'react'
import { money } from '../config/app.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { canManage } from '../config/roles.js'
import * as promosApi from '../api/promos.js'
import * as menuApi from '../api/menu.js'

const PAGE_SIZE = 15
const STATUS_FILTERS = [
  { key: 'all', label: 'All Codes' },
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
]

/* <input type="datetime-local"> speaks local time without a zone;
   the API speaks ISO. These two keep the round-trip honest. */
function toLocalInput(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
function fromLocalInput(value) {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}
function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
function discountLabel(p) {
  return p.discount_type === 'percent' ? `${Number(p.discount_value)}%` : money(p.discount_value)
}

export default function Promos() {
  const { user } = useAuth()
  // The API gates /api/admin/promos on offers.view / offers.manage.
  const canEdit = canManage(user, 'offers')

  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [brand, setBrand] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState(null)
  const [brands, setBrands] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null)
  const [redemptionsFor, setRedemptionsFor] = useState(null)

  useEffect(() => {
    menuApi.listBrands().then((r) => setBrands(r.data || [])).catch(() => setBrands([]))
  }, [])

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await promosApi.listPromos({
        page, limit: PAGE_SIZE, sortBy: 'created_at', sortOrder: 'DESC',
        ...(query && { search: query }),
        ...(status !== 'all' && { status }),
        ...(brand && { brand }),
      })
      setRows(res.data || [])
      setPagination(res.pagination || null)
    } catch (err) {
      setError(err.apiMessage || 'Could not load promo codes.')
      setRows([])
    } finally { setLoading(false) }
  }, [page, query, status, brand])

  useEffect(() => { load() }, [load])

  const toggle = async (p) => {
    setBusyId(p.id)
    try { await promosApi.togglePromoStatus(p.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not change the status.') }
    finally { setBusyId(null) }
  }

  const remove = async (p) => {
    if (!window.confirm(`Delete promo code ${p.code}? This cannot be undone.`)) return
    setBusyId(p.id)
    try { await promosApi.deletePromo(p.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not delete the promo code.') }
    finally { setBusyId(null) }
  }

  const total = pagination?.total ?? rows.length
  const colSpan = canEdit ? 8 : 7

  return (
    <div className="anim-fade-in">
      <PageHeader
        crumb={['Growth']}
        title="Promo Codes"
        subtitle="Discount codes guests type at checkout — separate from the home banners on the Content page"
      >
        {canEdit && <button className="btn btn-primary btn-sm" onClick={() => setEditing({})}><i className="las la-plus" /> New Promo Code</button>}
      </PageHeader>

      <div style={{ display: 'flex', gap: 8, margin: '4px 0 18px', flexWrap: 'wrap', alignItems: 'center' }}>
        {STATUS_FILTERS.map((f) => (
          <button key={f.key} className={`btn btn-sm ${status === f.key ? 'btn-ink' : 'btn-outline'}`}
            onClick={() => { setStatus(f.key); setPage(1) }}>{f.label}</button>
        ))}
        {brands.length > 0 && (
          <select className="form-control select-sm"
            value={brand} onChange={(e) => { setBrand(e.target.value); setPage(1) }}>
            <option value="">All brands</option>
            {brands.map((b) => <option key={b.id} value={b.brand_key}>{b.name}</option>)}
          </select>
        )}
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <i className="las la-exclamation-circle" /> {error}
          <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
        </div>
      )}

      <div className="table-card">
        <div className="table-toolbar">
          <h3>{total} Promo Codes</h3>
          <div className="table-search"><i className="las la-search" /><input placeholder="Search by code…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>Code</th><th>Discount</th><th>Min Order</th><th>Brand</th><th>Used</th><th>Window</th><th>Status</th>{canEdit && <th></th>}</tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={colSpan}><div className="empty-state"><div className="spinner" /><p>Loading promo codes…</p></div></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={colSpan}><div className="empty-state"><div className="es-ic"><i className="las la-percent" /></div><h4>No promo codes here</h4><p>Nothing matches this filter — create a code to get started.</p></div></td></tr>
              ) : (
                rows.map((p) => {
                  const busy = busyId === p.id
                  return (
                    <tr key={p.id}>
                      <td>
                        <code style={{ fontFamily: 'monospace', fontWeight: 800, color: 'var(--ink)', background: 'var(--cream-2, var(--surface-soft))', padding: '4px 9px', borderRadius: 7, border: '1px dashed var(--border-strong, var(--border))' }}>{p.code}</code>
                        {p.description && <div className="text-muted" style={{ fontSize: 12, marginTop: 4 }}>{p.description}</div>}
                      </td>
                      <td className="td-strong">
                        {discountLabel(p)}
                        {p.discount_type === 'percent' && p.max_discount != null && (
                          <span className="text-muted" style={{ fontWeight: 400 }}> · max {money(p.max_discount)}</span>
                        )}
                      </td>
                      <td>{p.min_order_amount != null ? money(p.min_order_amount) : <span className="text-muted">—</span>}</td>
                      <td>{p.brand_key ? <span className="badge badge-pistachio"><i className="las la-store" /> {p.brand_key}</span> : <span className="text-muted">All brands</span>}</td>
                      <td className="td-strong">
                        {Number(p.used_count || 0).toLocaleString()}
                        <span className="text-muted" style={{ fontWeight: 400 }}> / {p.usage_limit != null ? Number(p.usage_limit).toLocaleString() : '∞'}</span>
                      </td>
                      <td className="text-muted" style={{ fontSize: 12 }}>{formatDate(p.starts_at)} → {formatDate(p.expires_at)}</td>
                      <td><span className={`badge ${p.is_active ? 'badge-success' : 'badge-neutral'} dot`}>{p.is_active ? 'Active' : 'Inactive'}</span></td>
                      {canEdit && (
                        <td>
                          <div className="row-actions">
                            <button className="btn btn-xs btn-outline" disabled={busy} onClick={() => toggle(p)}>
                              <i className={p.is_active ? 'las la-toggle-on' : 'las la-toggle-off'} /> {p.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                            <button className="icon-btn" title="Redemptions" disabled={busy} onClick={() => setRedemptionsFor(p)}><i className="las la-list-ul" /></button>
                            <button className="icon-btn" title="Edit" disabled={busy} onClick={() => setEditing(p)}><i className="las la-pen" /></button>
                            <button className="icon-btn" title="Delete" disabled={busy} onClick={() => remove(p)}><i className="las la-trash" /></button>
                            {busy && <i className="las la-spinner la-spin" />}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && rows.length > 0 && (
          <div className="table-foot">
            <span className="tf-info">Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1} · {total} codes</span>
            <div className="pagination">
              <button disabled={!pagination?.hasPrevPage} onClick={() => setPage((p) => Math.max(1, p - 1))}><i className="las la-angle-left" /></button>
              <button className="active">{pagination?.page ?? page}</button>
              <button disabled={!pagination?.hasNextPage} onClick={() => setPage((p) => p + 1)}><i className="las la-angle-right" /></button>
            </div>
          </div>
        )}
      </div>

      {editing && <PromoModal promo={editing} brands={brands} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
      {redemptionsFor && <RedemptionsModal promo={redemptionsFor} onClose={() => setRedemptionsFor(null)} />}
    </div>
  )
}

/* ---- Create / edit a promo code ---- */
function PromoModal({ promo, brands, onClose, onSaved }) {
  const isNew = !promo.id
  const [form, setForm] = useState({
    code: promo.code || '',
    description: promo.description || '',
    discount_type: promo.discount_type || 'percent',
    discount_value: promo.discount_value ?? '',
    min_order_amount: promo.min_order_amount ?? '',
    max_discount: promo.max_discount ?? '',
    brand_key: promo.brand_key || '',
    usage_limit: promo.usage_limit ?? '',
    per_user_limit: promo.per_user_limit ?? '',
    starts_at: toLocalInput(promo.starts_at),
    expires_at: toLocalInput(promo.expires_at),
    is_active: promo.is_active !== undefined ? !!promo.is_active : true,
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const num = (v) => (v === '' || v === null ? null : Number(v))

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!form.code.trim() || !form.discount_type || form.discount_value === '') {
      setErr('Code, discount type and discount value are required.'); return
    }
    const value = Number(form.discount_value)
    if (Number.isNaN(value) || value <= 0) { setErr('Discount value must be greater than zero.'); return }
    // Mirrors the backend rules so the user sees the problem before the round-trip.
    if (form.discount_type === 'percent' && value > 100) { setErr('A percent discount cannot exceed 100%.'); return }
    if (form.starts_at && form.expires_at && new Date(form.expires_at) <= new Date(form.starts_at)) {
      setErr('The expiry date must be after the start date.'); return
    }
    setSaving(true)
    try {
      const payload = {
        code: form.code.trim(),
        description: form.description || null,
        discount_type: form.discount_type,
        discount_value: value,
        min_order_amount: num(form.min_order_amount),
        max_discount: form.discount_type === 'percent' ? num(form.max_discount) : null,
        brand_key: form.brand_key || null,
        usage_limit: num(form.usage_limit),
        per_user_limit: num(form.per_user_limit),
        starts_at: fromLocalInput(form.starts_at),
        expires_at: fromLocalInput(form.expires_at),
        is_active: form.is_active,
      }
      if (isNew) await promosApi.createPromo(payload)
      else await promosApi.updatePromo(promo.id, payload)
      onSaved()
    } catch (error) {
      setErr(error.apiMessage || 'Could not save the promo code.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h3>{isNew ? 'New Promo Code' : `Edit ${promo.code}`}</h3>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
          {err && <div className="alert alert-danger"><i className="las la-exclamation-circle" /> {err}</div>}

          <div className="form-group">
            <label>Code <span className="text-muted">(saved in UPPERCASE by the backend)</span></label>
            <input className="form-control" style={{ textTransform: 'uppercase', fontFamily: 'monospace', fontWeight: 700 }}
              value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="WELCOME20" required />
          </div>

          <div className="form-group">
            <label>Description</label>
            <input className="form-control" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="20% off your first order" />
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Discount type</label>
              <select className="form-control" value={form.discount_type} onChange={(e) => set('discount_type', e.target.value)}>
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed amount (AED)</option>
              </select>
            </div>
            <div className="form-group">
              <label>Discount value</label>
              <input type="number" step="0.01" min="0" max={form.discount_type === 'percent' ? 100 : undefined}
                className="form-control" value={form.discount_value} onChange={(e) => set('discount_value', e.target.value)} required />
              {form.discount_type === 'percent' && <span className="text-muted" style={{ fontSize: 12 }}>Cannot exceed 100%.</span>}
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Minimum order amount</label>
              <input type="number" step="0.01" min="0" className="form-control" value={form.min_order_amount} onChange={(e) => set('min_order_amount', e.target.value)} placeholder="No minimum" />
            </div>
            <div className="form-group">
              <label>Max discount</label>
              <input type="number" step="0.01" min="0" className="form-control" value={form.max_discount}
                disabled={form.discount_type !== 'percent'} onChange={(e) => set('max_discount', e.target.value)} placeholder="Uncapped" />
              <span className="text-muted" style={{ fontSize: 12 }}>Caps how much a percent discount can take off.</span>
            </div>
          </div>

          <div className="form-row form-row-3">
            <div className="form-group">
              <label>Brand</label>
              <select className="form-control" value={form.brand_key} onChange={(e) => set('brand_key', e.target.value)}>
                <option value="">All brands</option>
                {brands.map((b) => <option key={b.id} value={b.brand_key}>{b.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Total usage limit</label>
              <input type="number" min="1" className="form-control" value={form.usage_limit} onChange={(e) => set('usage_limit', e.target.value)} placeholder="Unlimited" />
            </div>
            <div className="form-group">
              <label>Per-user limit</label>
              <input type="number" min="1" className="form-control" value={form.per_user_limit} onChange={(e) => set('per_user_limit', e.target.value)} placeholder="Unlimited" />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Starts at</label>
              <input type="datetime-local" className="form-control" value={form.starts_at} onChange={(e) => set('starts_at', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Expires at</label>
              <input type="datetime-local" className="form-control" value={form.expires_at} onChange={(e) => set('expires_at', e.target.value)} />
              <span className="text-muted" style={{ fontSize: 12 }}>Must be after the start date.</span>
            </div>
          </div>

          <label className="checkbox-label">
            <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} />
            <span>Active — guests can redeem this code</span>
          </label>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create' : 'Save Changes'}</button>
        </div>
      </form>
    </div>
  )
}

/* ---- Redemption ledger for one code ---- */
function RedemptionsModal({ promo, onClose }) {
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await promosApi.listRedemptions(promo.id, { page, limit: 10, sortBy: 'created_at', sortOrder: 'DESC' })
      setRows(res.data || [])
      setPagination(res.pagination || null)
    } catch (err) {
      setError(err.apiMessage || 'Could not load redemptions.')
      setRows([])
    } finally { setLoading(false) }
  }, [promo.id, page])

  useEffect(() => { load() }, [load])

  const total = pagination?.total ?? rows.length

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h3 style={{ fontSize: 18 }}>Redemptions</h3>
            <div className="text-muted" style={{ fontSize: 12 }}>{promo.code} · {total} total</div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>
        <div className="modal-body">
          {error && (
            <div className="alert alert-danger" style={{ marginBottom: 14 }}>
              <i className="las la-exclamation-circle" /> {error}
              <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
            </div>
          )}
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>Guest</th><th>Order</th><th>Discount</th><th>When</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={4}><div className="empty-state"><div className="spinner" /><p>Loading redemptions…</p></div></td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={4}><div className="empty-state"><div className="es-ic"><i className="las la-receipt" /></div><h4>Not redeemed yet</h4><p>Nobody has used this code so far.</p></div></td></tr>
                ) : (
                  rows.map((r, i) => (
                    <tr key={r.id ?? i}>
                      <td>
                        <div className="cu-meta">
                          <b>{r.user?.name || r.user_name || 'Guest'}</b>
                          <span>{r.user?.phone || (r.user_id ? `Guest #${r.user_id}` : '')}</span>
                        </div>
                      </td>
                      <td>{r.order_id ? `#${r.order_id}` : <span className="text-muted">—</span>}</td>
                      <td className="td-strong">{r.discount_amount != null ? money(r.discount_amount) : '—'}</td>
                      <td>{r.created_at ? new Date(r.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && rows.length > 0 && (
            <div className="table-foot">
              <span className="tf-info">Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1}</span>
              <div className="pagination">
                <button disabled={!pagination?.hasPrevPage} onClick={() => setPage((p) => Math.max(1, p - 1))}><i className="las la-angle-left" /></button>
                <button className="active">{pagination?.page ?? page}</button>
                <button disabled={!pagination?.hasNextPage} onClick={() => setPage((p) => p + 1)}><i className="las la-angle-right" /></button>
              </div>
            </div>
          )}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
