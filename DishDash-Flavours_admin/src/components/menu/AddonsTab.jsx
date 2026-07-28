import { useCallback, useEffect, useState } from 'react'
import { money } from '../../config/app.js'
import * as addonsApi from '../../api/addons.js'
import { assetUrl } from '../../api/uploads.js'

const PAGE_SIZE = 15

export default function AddonsTab({ brands, canEdit }) {
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [brand, setBrand] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null)

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await addonsApi.listAddons({
        page, limit: PAGE_SIZE, sortBy: 'sort_order', sortOrder: 'asc',
        ...(brand !== 'all' && { brand }),
        ...(status !== 'all' && { status }),
        ...(query && { search: query }),
      })
      setRows(res.data || [])
      setPagination(res.pagination || null)
    } catch (err) {
      setError(err.apiMessage || 'Could not load add-ons.')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [page, brand, status, query])

  useEffect(() => { load() }, [load])

  const toggle = async (a) => {
    setBusyId(a.id)
    try { await addonsApi.toggleAddonStatus(a.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not change status.') }
    finally { setBusyId(null) }
  }

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.name}"? This cannot be undone.`)) return
    setBusyId(a.id)
    try { await addonsApi.deleteAddon(a.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not delete the add-on.') }
    finally { setBusyId(null) }
  }

  const total = pagination?.total ?? rows.length
  const cols = canEdit ? 7 : 6

  return (
    <>
      <div className="table-card">
        <div className="table-toolbar" style={{ gap: 10, flexWrap: 'wrap' }}>
          <h3>Add-ons &amp; Flavours</h3>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {brands.length > 1 && (
              <select className="form-control select-sm" value={brand} onChange={(e) => { setBrand(e.target.value); setPage(1) }}>
                <option value="all">All Brands</option>
                {brands.map((b) => <option key={b.id} value={b.brand_key}>{b.name}</option>)}
              </select>
            )}
            <select className="form-control select-sm" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <div className="table-search" style={{ flex: '1 1 180px' }}>
              <i className="las la-search" />
              <input placeholder="Search add-ons…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {canEdit && (
              <button className="btn btn-primary btn-sm" onClick={() => setEditing({})}><i className="las la-plus" /> New Add-on</button>
            )}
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
            <thead>
              <tr><th>Add-on</th><th>Key</th><th>Category</th><th>Brand</th><th>Price</th><th>Status</th>{canEdit && <th></th>}</tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={cols}><div className="empty-state"><div className="spinner" /><p>Loading add-ons…</p></div></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={cols}>
                  <div className="empty-state">
                    <div className="es-ic"><i className="las la-plus-circle" /></div>
                    <h4>No add-ons yet</h4>
                    <p>Extras like Extra Cheese or Garlic Dip that guests bolt onto a dish.</p>
                  </div>
                </td></tr>
              ) : (
                rows.map((a) => {
                  const busy = busyId === a.id
                  return (
                    <tr key={a.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {a.image_url
                            ? <img src={assetUrl(a.image_url)} alt="" style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'cover' }} />
                            : <span className="kpi-ic grape" style={{ width: 34, height: 34, fontSize: 16 }}><i className="las la-plus-circle" /></span>}
                          <div className="cu-meta">
                            <b>{a.name}</b>
                            {a.description && <span>{a.description}</span>}
                          </div>
                        </div>
                      </td>
                      <td className="text-muted" style={{ fontSize: 12 }}>{a.addon_key}</td>
                      <td>{a.category || '—'}</td>
                      <td>{a.brand_key || <span className="badge badge-neutral">All brands</span>}</td>
                      <td className="td-strong">{money(a.price)}</td>
                      <td><span className={`badge ${a.is_active ? 'badge-success' : 'badge-neutral'} dot`}>{a.is_active ? 'Active' : 'Inactive'}</span></td>
                      {canEdit && (
                        <td>
                          <div className="row-actions">
                            <button className="icon-btn" title={a.is_active ? 'Deactivate' : 'Activate'} disabled={busy} onClick={() => toggle(a)}>
                              <i className={a.is_active ? 'las la-toggle-on' : 'las la-toggle-off'} />
                            </button>
                            <button className="icon-btn" title="Edit" disabled={busy} onClick={() => setEditing(a)}><i className="las la-pen" /></button>
                            <button className="icon-btn" title="Delete" disabled={busy} onClick={() => remove(a)}><i className="las la-trash" /></button>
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
            <span className="tf-info">Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1} · {total} add-ons</span>
            <div className="pagination">
              <button disabled={!pagination?.hasPrevPage} onClick={() => setPage((p) => Math.max(1, p - 1))}><i className="las la-angle-left" /></button>
              <button className="active">{pagination?.page ?? page}</button>
              <button disabled={!pagination?.hasNextPage} onClick={() => setPage((p) => p + 1)}><i className="las la-angle-right" /></button>
            </div>
          </div>
        )}
      </div>

      {editing && (
        <AddonModal
          addon={editing}
          brands={brands}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load() }}
        />
      )}
    </>
  )
}

/* ---- Create / edit an add-on ---- */
function AddonModal({ addon, brands, onClose, onSaved }) {
  const isNew = !addon.id
  const [form, setForm] = useState({
    name: addon.name || '',
    addon_key: addon.addon_key || '',
    price: addon.price ?? '',
    description: addon.description || '',
    category: addon.category || '',
    brand_key: addon.brand_key || '',
    image_url: addon.image_url || '',
    is_active: addon.is_active !== false,
    sort_order: addon.sort_order ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!form.name.trim()) { setErr('Name is required.'); return }
    if (form.price === '' || Number(form.price) < 0) { setErr('Price is required and cannot be negative.'); return }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        price: Number(form.price),
        is_active: form.is_active,
        addon_key: form.addon_key.trim() || undefined,
        description: form.description || undefined,
        category: form.category || undefined,
        brand_key: form.brand_key || null,
        image_url: form.image_url || undefined,
        ...(form.sort_order !== '' && { sort_order: Number(form.sort_order) }),
      }
      if (isNew) await addonsApi.createAddon(payload)
      else await addonsApi.updateAddon(addon.id, payload)
      onSaved()
    } catch (error) {
      setErr(error.apiMessage || 'Could not save the add-on.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h3>{isNew ? 'New Add-on' : `Edit ${addon.name}`}</h3>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
          {err && <div className="alert alert-danger" style={{ marginBottom: 0 }}><i className="las la-exclamation-circle" /> {err}</div>}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Name</label>
            <input className="form-control" value={form.name} onChange={(e) => set('name', e.target.value)} required />
          </div>

          <div className="form-row form-row-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Key (addon_key)</label>
              <input className="form-control" value={form.addon_key} onChange={(e) => set('addon_key', e.target.value)} placeholder="extra-cheese" />
              <div className="text-muted" style={{ fontSize: 11.5, marginTop: 6 }}>Leave blank and the server builds it from the name.</div>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Price (AED)</label>
              <input type="number" step="0.01" min="0" className="form-control" value={form.price} onChange={(e) => set('price', e.target.value)} required />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Category</label>
              <input className="form-control" value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="Sauces" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Brand</label>
              <select className="form-control" value={form.brand_key} onChange={(e) => set('brand_key', e.target.value)}>
                <option value="">All brands</option>
                {brands.map((b) => <option key={b.id} value={b.brand_key}>{b.name}</option>)}
              </select>
              <div className="text-muted" style={{ fontSize: 11.5, marginTop: 6 }}>Blank means the add-on is offered across every brand.</div>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Description</label>
            <textarea className="form-control" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>

          <div className="form-row form-row-side">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Image URL</label>
              <input className="form-control" value={form.image_url} onChange={(e) => set('image_url', e.target.value)} placeholder="/uploads/extra-cheese.png" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Sort order</label>
              <input type="number" min="0" className="form-control" value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
            </div>
          </div>

          <label className="checkbox-label">
            <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} />
            <span>Active</span>
          </label>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create Add-on' : 'Save Changes'}</button>
        </div>
      </form>
    </div>
  )
}
