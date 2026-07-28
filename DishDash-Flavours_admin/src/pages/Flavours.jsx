import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { money } from '../config/app.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import ImageUploadField from '../components/ui/ImageUploadField.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { canManage } from '../config/roles.js'
import * as flavoursApi from '../api/flavours.js'

const PAGE_SIZE = 15
const TABS = [
  { key: 'flavours', label: 'Flavours', icon: 'las la-ice-cream' },
  { key: 'reviews', label: 'Reviews', icon: 'las la-star' },
]

/* PDF endpoints stream a file. client.js passes non-enveloped bodies
   through untouched, so the Blob arrives as res.data. */
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function Stars({ score }) {
  const n = Math.round(Number(score) || 0)
  return (
    <span title={`${Number(score || 0).toFixed(1)} / 5`} style={{ color: 'var(--warning, #e0a300)', whiteSpace: 'nowrap' }}>
      {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'las la-star' : 'lar la-star'} />)}
    </span>
  )
}

export default function Flavours() {
  const { user } = useAuth()
  const canEdit = canManage(user, 'menu')
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'reviews' ? 'reviews' : 'flavours'

  return (
    <div className="anim-fade-in">
      <PageHeader crumb={['Menu']} title="Flavours & Reviews" subtitle="Shisha flavours guests can pick, and the ratings they leave" />

      <div style={{ display: 'flex', gap: 8, margin: '4px 0 18px', flexWrap: 'wrap' }}>
        {TABS.map((t) => (
          <button key={t.key} className={`btn btn-sm ${tab === t.key ? 'btn-ink' : 'btn-outline'}`}
            onClick={() => setParams(t.key === 'flavours' ? {} : { tab: t.key })}>
            <i className={t.icon} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'flavours' ? <FlavoursTab canEdit={canEdit} /> : <ReviewsTab />}
    </div>
  )
}

/* ---- Flavours tab (paginated CRUD) ---- */
function FlavoursTab({ canEdit }) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await flavoursApi.listFlavours({
        page, limit: PAGE_SIZE, sortBy: 'created_at', sortOrder: 'DESC',
        ...(query && { search: query }),
      })
      setRows(res.data || [])
      setPagination(res.pagination || null)
    } catch (err) {
      setError(err.apiMessage || 'Could not load flavours.')
      setRows([])
    } finally { setLoading(false) }
  }, [page, query])

  useEffect(() => { load() }, [load])

  const remove = async (f) => {
    if (!window.confirm(`Delete "${f.name}"? This cannot be undone.`)) return
    setBusyId(f.id)
    try { await flavoursApi.deleteFlavour(f.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not delete the flavour.') }
    finally { setBusyId(null) }
  }

  const exportPdf = async () => {
    setExporting(true); setError('')
    try {
      const res = await flavoursApi.exportFlavoursPdf({ ...(query && { search: query }) })
      downloadBlob(res.data, `flavours-${new Date().toISOString().slice(0, 10)}.pdf`)
    } catch (err) { setError(err.apiMessage || 'Could not export the PDF.') }
    finally { setExporting(false) }
  }

  const total = pagination?.total ?? rows.length
  const colSpan = canEdit ? 7 : 6

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <h3>{total} Flavours</h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="table-search"><i className="las la-search" /><input placeholder="Search flavour…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <button className="btn btn-outline btn-sm" onClick={exportPdf} disabled={exporting}>
            {exporting ? <><i className="las la-spinner la-spin" /> Exporting…</> : <><i className="las la-file-pdf" /> Export PDF</>}
          </button>
          {canEdit && <button className="btn btn-primary btn-sm" onClick={() => setEditing({})}><i className="las la-plus" /> New Flavour</button>}
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ margin: 16 }}>
          <i className="las la-exclamation-circle" /> {error}
          <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
        </div>
      )}

      <div className="table-scroll">
        <table className="data-table">
          <thead><tr><th>Flavour</th><th>Category</th><th>Price</th><th>Rating</th><th>Reviews</th><th>Status</th>{canEdit && <th></th>}</tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={colSpan}><div className="empty-state"><div className="spinner" /><p>Loading flavours…</p></div></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={colSpan}><div className="empty-state"><div className="es-ic"><i className="las la-ice-cream" /></div><h4>No flavours yet</h4><p>Add the flavours guests can choose from.</p></div></td></tr>
            ) : (
              rows.map((f) => {
                const busy = busyId === f.id
                return (
                  <tr key={f.id}>
                    <td>
                      <div className="cell-user">
                        <span className="avatar" style={{ overflow: 'hidden', padding: 0 }}>
                          {f.image_url
                            ? <img src={f.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
                            : <i className="las la-ice-cream" />}
                        </span>
                        <div className="cu-meta"><b>{f.name}</b><span>{f.description || '—'}</span></div>
                      </div>
                    </td>
                    <td><span className="badge badge-neutral">{f.category || '—'}</span></td>
                    <td className="td-strong">{f.price != null ? money(f.price) : '—'}</td>
                    <td>
                      {f.average_score != null && Number(f.average_score) > 0
                        ? <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Stars score={f.average_score} /><b>{Number(f.average_score).toFixed(1)}</b></span>
                        : <span className="text-muted">Not rated</span>}
                    </td>
                    <td>{f.total_reviews != null ? Number(f.total_reviews).toLocaleString() : '—'}</td>
                    <td><span className={`badge ${f.is_available ? 'badge-success' : 'badge-neutral'} dot`}>{f.is_available ? 'Available' : 'Unavailable'}</span></td>
                    {canEdit && (
                      <td>
                        <div className="row-actions">
                          <button className="icon-btn" title="Edit" disabled={busy} onClick={() => setEditing(f)}><i className="las la-pen" /></button>
                          <button className="icon-btn" title="Delete" disabled={busy} onClick={() => remove(f)}><i className="las la-trash" /></button>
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
          <span className="tf-info">Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1} · {total} flavours</span>
          <div className="pagination">
            <button disabled={!pagination?.hasPrevPage} onClick={() => setPage((p) => Math.max(1, p - 1))}><i className="las la-angle-left" /></button>
            <button className="active">{pagination?.page ?? page}</button>
            <button disabled={!pagination?.hasNextPage} onClick={() => setPage((p) => p + 1)}><i className="las la-angle-right" /></button>
          </div>
        </div>
      )}

      {editing && <FlavourModal flavour={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
    </div>
  )
}

function FlavourModal({ flavour, onClose, onSaved }) {
  const isNew = !flavour.id
  const [form, setForm] = useState({
    name: flavour.name || '',
    category: flavour.category || '',
    price: flavour.price ?? '',
    description: flavour.description || '',
    image_url: flavour.image_url || '',
    is_available: flavour.is_available !== undefined ? !!flavour.is_available : true,
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!form.name.trim() || !form.category.trim() || form.price === '') {
      setErr('Name, category and price are required.'); return
    }
    if (Number.isNaN(Number(form.price)) || Number(form.price) < 0) {
      setErr('Price must be a positive number.'); return
    }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        price: Number(form.price),
        description: form.description || null,
        image_url: form.image_url || null,
        is_available: form.is_available,
      }
      if (isNew) await flavoursApi.createFlavour(payload)
      else await flavoursApi.updateFlavour(flavour.id, payload)
      onSaved()
    } catch (error) {
      setErr(error.apiMessage || 'Could not save the flavour.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h3>{isNew ? 'New Flavour' : `Edit ${flavour.name}`}</h3>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
          {err && <div className="alert alert-danger"><i className="las la-exclamation-circle" /> {err}</div>}

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Name</label>
              <input className="form-control" value={form.name} onChange={(e) => set('name', e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Category</label>
              <input className="form-control" value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="Fruity" required />
            </div>
          </div>

          <div className="form-group" style={{ maxWidth: 200 }}>
            <label>Price (AED)</label>
            <input type="number" step="0.01" min="0" className="form-control" value={form.price} onChange={(e) => set('price', e.target.value)} required />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea className="form-control" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>

          <ImageUploadField label="Image" value={form.image_url} onChange={(v) => set('image_url', v)} />

          <label className="checkbox-label">
            <input type="checkbox" checked={form.is_available} onChange={(e) => set('is_available', e.target.checked)} />
            <span>Available to order</span>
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

/* ---- Reviews tab (read-only, paginated) ----
   The response shape varies with how the backend joins user/flavour,
   so every field is read defensively. */
function ReviewsTab() {
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await flavoursApi.listReviews({ page, limit: PAGE_SIZE, sortBy: 'created_at', sortOrder: 'DESC' })
      setRows(res.data || [])
      setPagination(res.pagination || null)
    } catch (err) {
      setError(err.apiMessage || 'Could not load reviews.')
      setRows([])
    } finally { setLoading(false) }
  }, [page])

  useEffect(() => { load() }, [load])

  const exportPdf = async () => {
    setExporting(true); setError('')
    try {
      const res = await flavoursApi.exportReviewsPdf()
      downloadBlob(res.data, `flavour-reviews-${new Date().toISOString().slice(0, 10)}.pdf`)
    } catch (err) { setError(err.apiMessage || 'Could not export the PDF.') }
    finally { setExporting(false) }
  }

  const total = pagination?.total ?? rows.length

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <h3>{total} Reviews</h3>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="btn btn-outline btn-sm" onClick={load} disabled={loading}><i className="las la-sync" /> Refresh</button>
          <button className="btn btn-outline btn-sm" onClick={exportPdf} disabled={exporting}>
            {exporting ? <><i className="las la-spinner la-spin" /> Exporting…</> : <><i className="las la-file-pdf" /> Export PDF</>}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ margin: 16 }}>
          <i className="las la-exclamation-circle" /> {error}
          <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
        </div>
      )}

      <div className="table-scroll">
        <table className="data-table">
          <thead><tr><th>Guest</th><th>Flavour</th><th>Score</th><th>Comment</th><th>Date</th></tr></thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5}><div className="empty-state"><div className="spinner" /><p>Loading reviews…</p></div></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={5}><div className="empty-state"><div className="es-ic"><i className="las la-comment-dots" /></div><h4>No reviews yet</h4><p>Ratings guests leave on flavours show up here.</p></div></td></tr>
            ) : (
              rows.map((r, i) => {
                const guest = r.user?.name || r.user_name || r.reviewer?.name || r.reviewer_name || r.name
                const phone = r.user?.phone || r.user_phone || r.reviewer?.phone || ''
                const flavourName = r.flavour?.name || r.flavour_name || r.flavour || r.item?.name
                const score = r.score ?? r.rating ?? r.stars
                const comment = r.comment ?? r.review ?? r.text ?? r.message
                const when = r.created_at || r.createdAt || r.date
                return (
                  <tr key={r.id ?? i}>
                    <td><div className="cu-meta"><b>{guest || 'Anonymous'}</b><span>{phone || (r.user_id ? `Guest #${r.user_id}` : '')}</span></div></td>
                    <td>{flavourName || (r.flavour_id ? `Flavour #${r.flavour_id}` : '—')}</td>
                    <td>
                      {score != null
                        ? <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><Stars score={score} /><b>{Number(score).toFixed(1)}</b></span>
                        : <span className="text-muted">—</span>}
                    </td>
                    <td style={{ maxWidth: 340, whiteSpace: 'normal' }}>{comment || <span className="text-muted">No comment</span>}</td>
                    <td>{when ? new Date(when).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {!loading && rows.length > 0 && (
        <div className="table-foot">
          <span className="tf-info">Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1} · {total} reviews</span>
          <div className="pagination">
            <button disabled={!pagination?.hasPrevPage} onClick={() => setPage((p) => Math.max(1, p - 1))}><i className="las la-angle-left" /></button>
            <button className="active">{pagination?.page ?? page}</button>
            <button disabled={!pagination?.hasNextPage} onClick={() => setPage((p) => p + 1)}><i className="las la-angle-right" /></button>
          </div>
        </div>
      )}
    </div>
  )
}
