import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { canManage } from '../config/roles.js'
import PageHeader from '../components/ui/PageHeader.jsx'
import * as branchesApi from '../api/branches.js'

const PAGE_SIZE = 12
const STATUS_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
]

// tags/facts come back as real arrays now, but older rows may still hold JSON strings.
function parseList(raw) {
  if (Array.isArray(raw)) return raw
  try {
    const out = JSON.parse(raw || '[]')
    return Array.isArray(out) ? out : []
  } catch { return [] }
}

export default function Branches() {
  const { user } = useAuth()
  const canEdit = canManage(user, 'branches')

  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')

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
      const res = await branchesApi.listBranches({
        page, limit: PAGE_SIZE,
        ...(query && { search: query }),
        ...(status !== 'all' && { status }),
      })
      setRows(res.data || [])
      setPagination(res.pagination || null)
    } catch (err) {
      setError(err.apiMessage || 'Could not load branches.')
      setRows([])
      setPagination(null)
    } finally {
      setLoading(false)
    }
  }, [page, query, status])

  useEffect(() => { load() }, [load])

  const toggle = async (b, field) => {
    setBusyId(b.id)
    setError('')
    try { await branchesApi.toggleBranchStatus(b.id, field); await load() }
    catch (err) { setError(err.apiMessage || 'Could not update the branch status.') }
    finally { setBusyId(null) }
  }

  const remove = async (b) => {
    if (!window.confirm(`Delete "${b.name}"? This cannot be undone.`)) return
    setBusyId(b.id)
    setError('')
    try { await branchesApi.deleteBranch(b.id); await load() }
    catch (err) {
      // The API refuses when live bookings still point at this branch — show its reason.
      setError(err.apiMessage || 'Could not delete the branch.')
    } finally { setBusyId(null) }
  }

  const total = pagination?.total ?? rows.length

  return (
    <div className="anim-fade-in">
      <PageHeader crumb={['Organization']} title="Branches" subtitle={`${total} branches in ${user.scopeLabel}`}>
        <button className="btn btn-outline btn-sm" onClick={load} disabled={loading}><i className="las la-sync" /> Refresh</button>
        {canEdit && (
          <button className="btn btn-primary btn-sm" onClick={() => setEditing({})}><i className="las la-plus" /> Add Branch</button>
        )}
      </PageHeader>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="table-search" style={{ flex: '1 1 220px' }}>
          <i className="las la-search" />
          <input placeholder="Search branches…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {STATUS_FILTERS.map((f) => (
            <button key={f.key} className={`btn btn-sm ${status === f.key ? 'btn-ink' : 'btn-outline'}`}
              onClick={() => { setStatus(f.key); setPage(1) }}>{f.label}</button>
          ))}
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <i className="las la-exclamation-circle" /> {error}
          <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="empty-state"><div className="spinner" /><p>Loading branches…</p></div>
      ) : rows.length === 0 ? (
        <div className="empty-state">
          <div className="es-ic"><i className="las la-map-marked-alt" /></div>
          <h4>No branches here</h4>
          <p>Nothing matches this filter. Add a branch to start taking reservations.</p>
        </div>
      ) : (
        <div className="entity-grid stagger">
          {rows.map((b) => {
            const tags = parseList(b.tags)
            const facts = parseList(b.facts)
            const busy = busyId === b.id
            return (
              <div className="entity-card" key={b.id}>
                <div className={`entity-banner ${b.is_active ? 'b1' : 'b3'}`}>
                  <div className="entity-logo"><i className="las la-store-alt" style={{ fontSize: 26 }} /></div>
                </div>
                <div className="entity-body">
                  <div className="eb-top">
                    <div>
                      <h3>{b.name}</h3>
                      <div className="eb-sub"><i className="las la-map-marker" /> {b.area || '—'}</div>
                      <div className="eb-sub" style={{ marginTop: 2 }}><i className="las la-key" /> {b.branch_key}</div>
                    </div>
                    <div style={{ display: 'grid', gap: 4, justifyItems: 'end' }}>
                      <span className={`badge ${b.is_active ? 'badge-success' : 'badge-neutral'} dot`}>{b.is_active ? 'Active' : 'Inactive'}</span>
                      <span className={`badge ${b.is_open ? 'badge-success' : 'badge-warning'}`}>{b.is_open ? 'Open' : 'Closed'}</span>
                    </div>
                  </div>

                  {tags.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '10px 0 4px' }}>
                      {tags.map((t) => <span key={t} className="badge badge-neutral">{t}</span>)}
                    </div>
                  )}

                  {b.highlight && <div className="eb-sub" style={{ marginTop: 6 }}><i className="las la-lightbulb" /> {b.highlight}</div>}
                  {b.most_loved && <div className="eb-sub" style={{ marginTop: 2 }}><i className="las la-heart" /> Most loved: {b.most_loved}</div>}
                  {b.phone && <div className="eb-sub" style={{ marginTop: 2 }}><i className="las la-phone" /> {b.phone}</div>}

                  <div className="entity-stats">
                    <div className="entity-stat"><b>{b.opening_time || '—'}–{b.closing_time || '—'}</b><span>Hours</span></div>
                    <div className="entity-stat"><b>{b.total_tables ?? 0}</b><span>Tables</span></div>
                    <div className="entity-stat"><b>{b.slot_minutes ?? 0}m</b><span>Slot</span></div>
                  </div>

                  {facts.length > 0 && (
                    <ul style={{ margin: '12px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
                      {facts.map((f, i) => (
                        <li key={i} style={{ fontSize: 12, color: 'var(--text-tertiary)', display: 'flex', gap: 8 }}>
                          <i className="las la-check-circle" style={{ color: 'var(--pistachio)', marginTop: 1 }} /> {f}
                        </li>
                      ))}
                    </ul>
                  )}

                  {canEdit && (
                    <div className="row-actions" style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 12, flexWrap: 'wrap' }}>
                      <button className="btn btn-xs btn-outline" disabled={busy} onClick={() => toggle(b, 'is_active')}>
                        <i className={b.is_active ? 'las la-toggle-on' : 'las la-toggle-off'} /> {b.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                      <button className="btn btn-xs btn-outline" disabled={busy} onClick={() => toggle(b, 'is_open')}>
                        <i className={b.is_open ? 'las la-door-open' : 'las la-door-closed'} /> {b.is_open ? 'Close' : 'Open'}
                      </button>
                      <button className="icon-btn" title="Edit" disabled={busy} onClick={() => setEditing(b)}><i className="las la-pen" /></button>
                      <button className="icon-btn" title="Delete" disabled={busy} onClick={() => remove(b)}><i className="las la-trash" /></button>
                      {busy && <i className="las la-spinner la-spin" />}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && rows.length > 0 && pagination && (
        <div className="table-foot" style={{ marginTop: 18 }}>
          <span className="tf-info">Page {pagination.page} of {pagination.totalPages} · {total} branches</span>
          <div className="pagination">
            <button disabled={!pagination.hasPrevPage} onClick={() => setPage((p) => Math.max(1, p - 1))}><i className="las la-angle-left" /></button>
            <button className="active">{pagination.page}</button>
            <button disabled={!pagination.hasNextPage} onClick={() => setPage((p) => p + 1)}><i className="las la-angle-right" /></button>
          </div>
        </div>
      )}

      {editing && (
        <BranchModal
          branch={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load() }}
        />
      )}
    </div>
  )
}

/* ---- Create / edit a branch ---- */
function BranchModal({ branch, onClose, onSaved }) {
  const isNew = !branch.id
  const [form, setForm] = useState({
    branch_key: branch.branch_key || '',
    name: branch.name || '',
    area: branch.area || '',
    address: branch.address || '',
    phone: branch.phone || '',
    email: branch.email || '',
    latitude: branch.latitude ?? '',
    longitude: branch.longitude ?? '',
    opening_time: branch.opening_time || '11:00',
    closing_time: branch.closing_time || '23:00',
    slot_minutes: branch.slot_minutes ?? 30,
    booking_duration_minutes: branch.booking_duration_minutes ?? 90,
    total_tables: branch.total_tables ?? 20,
    max_guests_per_table: branch.max_guests_per_table ?? 6,
    is_open: branch.is_open ?? true,
    is_active: branch.is_active ?? true,
    sort_order: branch.sort_order ?? 0,
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  // Auto-suggest a key from the name for new branches.
  const onName = (v) => {
    set('name', v)
    if (isNew) set('branch_key', v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''))
  }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!form.branch_key || !form.name) {
      setErr('Branch key and name are required.'); return
    }
    setSaving(true)
    try {
      const payload = {
        branch_key: form.branch_key.trim(),
        name: form.name.trim(),
        area: form.area || undefined,
        address: form.address || undefined,
        phone: form.phone || undefined,
        email: form.email || undefined,
        ...(form.latitude !== '' && { latitude: Number(form.latitude) }),
        ...(form.longitude !== '' && { longitude: Number(form.longitude) }),
        // The API rejects anything that isn't 24-hour HH:mm.
        opening_time: form.opening_time,
        closing_time: form.closing_time,
        slot_minutes: Number(form.slot_minutes) || 30,
        booking_duration_minutes: Number(form.booking_duration_minutes) || 90,
        total_tables: Number(form.total_tables) || 0,
        max_guests_per_table: Number(form.max_guests_per_table) || 1,
        is_open: !!form.is_open,
        is_active: !!form.is_active,
        sort_order: Number(form.sort_order) || 0,
      }
      if (isNew) await branchesApi.createBranch(payload)
      else await branchesApi.updateBranch(branch.id, payload)
      onSaved()
    } catch (error) {
      setErr(error.apiMessage || 'Could not save the branch.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h3>{isNew ? 'Add Branch' : `Edit ${branch.name}`}</h3>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
          {err && <div className="alert alert-danger"><i className="las la-exclamation-circle" /> {err}</div>}

          <div className="form-group">
            <label>Branch name</label>
            <input className="form-control" value={form.name} onChange={(e) => onName(e.target.value)} required />
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Branch key</label>
              <input className="form-control" value={form.branch_key} onChange={(e) => set('branch_key', e.target.value)} required />
              {!isNew && <small className="text-muted">Changing this breaks links from existing bookings — edit with care.</small>}
            </div>
            <div className="form-group">
              <label>Area</label>
              <input className="form-control" value={form.area} onChange={(e) => set('area', e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label>Address</label>
            <input className="form-control" value={form.address} onChange={(e) => set('address', e.target.value)} />
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Phone</label>
              <input className="form-control" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input type="email" className="form-control" value={form.email} onChange={(e) => set('email', e.target.value)} />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Latitude</label>
              <input type="number" step="any" min="-90" max="90" className="form-control" value={form.latitude} onChange={(e) => set('latitude', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Longitude</label>
              <input type="number" step="any" min="-180" max="180" className="form-control" value={form.longitude} onChange={(e) => set('longitude', e.target.value)} />
            </div>
          </div>

          <div className="alert" style={{ background: 'var(--info-soft)', color: 'var(--info)', fontSize: 12.5, lineHeight: 1.5 }}>
            <i className="las la-info-circle" /> Opening &amp; closing time, slot length and table count drive the reservation
            availability the app offers guests — slots are generated between these hours, one every <b>slot minutes</b>,
            each capped by <b>total tables</b>.
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Opening time</label>
              <input type="time" className="form-control" value={form.opening_time} onChange={(e) => set('opening_time', e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Closing time</label>
              <input type="time" className="form-control" value={form.closing_time} onChange={(e) => set('closing_time', e.target.value)} required />
            </div>
          </div>

          <div className="form-row form-row-2">
            <div className="form-group">
              <label>Slot minutes <span className="text-muted">(5–240)</span></label>
              <input type="number" min="5" max="240" className="form-control" value={form.slot_minutes} onChange={(e) => set('slot_minutes', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Booking duration <span className="text-muted">(15–480 min)</span></label>
              <input type="number" min="15" max="480" className="form-control" value={form.booking_duration_minutes} onChange={(e) => set('booking_duration_minutes', e.target.value)} />
            </div>
          </div>

          <div className="form-row form-row-3">
            <div className="form-group">
              <label>Total tables</label>
              <input type="number" min="0" max="1000" className="form-control" value={form.total_tables} onChange={(e) => set('total_tables', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Guests per table</label>
              <input type="number" min="1" max="50" className="form-control" value={form.max_guests_per_table} onChange={(e) => set('max_guests_per_table', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Sort order</label>
              <input type="number" className="form-control" value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 20 }}>
            <label className="checkbox-label"><input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} /><span>Active</span></label>
            <label className="checkbox-label"><input type="checkbox" checked={form.is_open} onChange={(e) => set('is_open', e.target.checked)} /><span>Open for reservations</span></label>
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create Branch' : 'Save Changes'}</button>
        </div>
      </form>
    </div>
  )
}
