import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageHeader from '../components/ui/PageHeader.jsx'
import ImageUploadField from '../components/ui/ImageUploadField.jsx'
import { assetUrl } from '../api/uploads.js'
import { useAuth } from '../context/AuthContext.jsx'
import { canManage } from '../config/roles.js'
import * as contentApi from '../api/content.js'

const PAGE_SIZE = 20

const TABS = [
  { key: 'promotions', label: 'Promotions', icon: 'las la-bullhorn' },
  { key: 'tiers', label: 'Tiers', icon: 'las la-medal' },
  { key: 'earn-ways', label: 'Earn Ways', icon: 'las la-coins' },
  { key: 'partners', label: 'Delivery Partners', icon: 'las la-motorcycle' },
  { key: 'catering', label: 'Catering', icon: 'las la-concierge-bell' },
]

/* Each list tab is the same table + modal driven by this spec:
   which endpoints to call, which columns to show, which fields to edit. */
const RESOURCES = {
  promotions: {
    title: 'Home Banners',
    noun: 'banner',
    icon: 'las la-bullhorn',
    emptyHint: 'Banners shown in the app home carousel appear here.',
    api: {
      list: contentApi.listPromotions,
      create: contentApi.createPromotion,
      update: contentApi.updatePromotion,
      remove: contentApi.deletePromotion,
      toggle: contentApi.togglePromotionStatus,
    },
    label: (r) => r.title,
    columns: [
      { label: 'Banner', render: (r) => <MediaCell image={r.image_url} title={r.title} sub={r.promo_key} fallback="las la-bullhorn" /> },
      { label: 'Description', render: (r) => <span className="text-muted">{r.description || '—'}</span> },
      { label: 'CTA', render: (r) => (r.cta_text ? <span className="badge badge-info">{r.cta_text} → {r.cta_destination || '—'}</span> : <span className="text-muted">—</span>) },
      { label: 'Brand', render: (r) => (r.brand_key ? <span className="badge badge-pistachio">{r.brand_key}</span> : <span className="text-muted">All brands</span>) },
      { label: 'Window', render: (r) => <span className="text-muted" style={{ fontSize: 12 }}>{formatDate(r.start_date)} → {formatDate(r.end_date)}</span> },
    ],
    fields: [
      { name: 'promo_key', label: 'Promo key', required: true, half: true, placeholder: 'summer-2026' },
      { name: 'title', label: 'Title', required: true, half: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'image_url', label: 'Banner image', type: 'image' },
      { name: 'background_color', label: 'Background colour', type: 'color', half: true, placeholder: '#F4E7D3' },
      { name: 'brand_key', label: 'Brand key', hint: 'blank = all brands', half: true },
      { name: 'cta_text', label: 'CTA text', half: true, placeholder: 'Order now' },
      { name: 'cta_destination', label: 'CTA destination', half: true, placeholder: 'MenuScreen' },
      { name: 'start_date', label: 'Start date', type: 'date', half: true },
      { name: 'end_date', label: 'End date', type: 'date', half: true },
      { name: 'sort_order', label: 'Sort order', type: 'number', half: true, default: 0 },
      { name: 'is_active', label: 'Active', type: 'checkbox', default: true },
    ],
  },

  tiers: {
    title: 'Membership Tiers',
    noun: 'tier',
    icon: 'las la-medal',
    emptyHint: 'Loyalty tiers guests climb as they earn points.',
    api: {
      list: contentApi.listTiers,
      create: contentApi.createTier,
      update: contentApi.updateTier,
      remove: contentApi.deleteTier,
    },
    label: (r) => r.name,
    columns: [
      {
        label: 'Tier',
        render: (r) => (
          <div className="cell-user">
            <span className="avatar" style={{ background: r.color || 'var(--surface-soft)' }}><i className="las la-medal" /></span>
            <div className="cu-meta"><b>{r.name}</b><span>{r.tier_key}</span></div>
          </div>
        ),
      },
      { label: 'Threshold', render: (r) => <b>{Number(r.min_points || 0).toLocaleString()} pts</b> },
      { label: 'Description', render: (r) => <span className="text-muted">{r.description || '—'}</span> },
      { label: 'Benefits', render: (r) => <span className="text-muted">{(r.benefits || []).length} listed</span> },
    ],
    fields: [
      { name: 'tier_key', label: 'Tier key', required: true, half: true, placeholder: 'gold' },
      { name: 'name', label: 'Name', required: true, half: true },
      { name: 'min_points', label: 'Minimum points', type: 'number', required: true, half: true, hint: 'no two tiers may share a threshold' },
      { name: 'color', label: 'Colour', type: 'color', half: true },
      { name: 'icon_key', label: 'Icon key', half: true, placeholder: 'medal' },
      { name: 'sort_order', label: 'Sort order', type: 'number', half: true, default: 0 },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'benefits', label: 'Benefits', type: 'list', hint: 'one per line' },
      { name: 'is_active', label: 'Active', type: 'checkbox', default: true },
    ],
  },

  'earn-ways': {
    title: 'Ways to Earn',
    noun: 'earn way',
    icon: 'las la-coins',
    emptyHint: 'The point-earning actions listed in the app loyalty screen.',
    api: {
      list: contentApi.listEarnWays,
      create: contentApi.createEarnWay,
      update: contentApi.updateEarnWay,
      remove: contentApi.deleteEarnWay,
      toggle: contentApi.toggleEarnWayStatus,
    },
    label: (r) => r.title,
    columns: [
      {
        label: 'Earn way',
        render: (r) => (
          <div className="cell-user">
            <span className="avatar"><i className="las la-coins" /></span>
            <div className="cu-meta"><b>{r.title}</b><span>{r.earn_key}</span></div>
          </div>
        ),
      },
      { label: 'Points', render: (r) => (r.points != null ? <b>{Number(r.points).toLocaleString()} pts</b> : <span className="text-muted">—</span>) },
      { label: 'Description', render: (r) => <span className="text-muted">{r.description || '—'}</span> },
      { label: 'CTA', render: (r) => (r.cta_text ? <span className="badge badge-info">{r.cta_text} → {r.cta_destination || '—'}</span> : <span className="text-muted">—</span>) },
    ],
    fields: [
      { name: 'earn_key', label: 'Earn key', required: true, half: true, placeholder: 'refer-a-friend' },
      { name: 'title', label: 'Title', required: true, half: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      { name: 'points', label: 'Points', type: 'number', half: true },
      { name: 'icon_key', label: 'Icon key', half: true, placeholder: 'gift' },
      { name: 'cta_text', label: 'CTA text', half: true },
      { name: 'cta_destination', label: 'CTA destination', half: true },
      { name: 'sort_order', label: 'Sort order', type: 'number', half: true, default: 0 },
      { name: 'is_active', label: 'Active', type: 'checkbox', default: true },
    ],
  },

  partners: {
    title: 'Delivery Partners',
    noun: 'partner',
    icon: 'las la-motorcycle',
    emptyHint: 'Third-party delivery apps linked from the app.',
    api: {
      list: contentApi.listDeliveryPartners,
      create: contentApi.createDeliveryPartner,
      update: contentApi.updateDeliveryPartner,
      remove: contentApi.deleteDeliveryPartner,
      toggle: contentApi.toggleDeliveryPartnerStatus,
    },
    label: (r) => r.name,
    columns: [
      { label: 'Partner', render: (r) => <MediaCell image={r.logo_url} title={r.name} sub={r.partner_key} fallback="las la-motorcycle" /> },
      { label: 'Deep link', render: (r) => <span className="text-muted" style={{ fontSize: 12 }}>{r.deep_link || '—'}</span> },
      { label: 'Web URL', render: (r) => (r.web_url ? <a href={r.web_url} target="_blank" rel="noreferrer">{r.web_url}</a> : <span className="text-muted">—</span>) },
      { label: 'Brand', render: (r) => (r.brand_key ? <span className="badge badge-pistachio">{r.brand_key}</span> : <span className="text-muted">All brands</span>) },
    ],
    fields: [
      { name: 'partner_key', label: 'Partner key', required: true, half: true, placeholder: 'talabat' },
      { name: 'name', label: 'Name', required: true, half: true },
      { name: 'logo_url', label: 'Logo', type: 'image' },
      { name: 'deep_link', label: 'Deep link', half: true, placeholder: 'talabat://restaurant/123' },
      { name: 'web_url', label: 'Web URL', half: true, placeholder: 'https://…' },
      { name: 'brand_key', label: 'Brand key', hint: 'blank = all brands', half: true },
      { name: 'sort_order', label: 'Sort order', type: 'number', half: true, default: 0 },
      { name: 'is_active', label: 'Active', type: 'checkbox', default: true },
    ],
  },
}

function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}
function toDateInput(value) {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10)
}

function MediaCell({ image, title, sub, fallback }) {
  return (
    <div className="cell-user">
      <span className="avatar" style={{ overflow: 'hidden', padding: 0 }}>
        {image
          ? <img src={assetUrl(image)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.display = 'none' }} />
          : <i className={fallback} />}
      </span>
      <div className="cu-meta"><b>{title}</b><span>{sub}</span></div>
    </div>
  )
}

export default function Content() {
  const { user } = useAuth()
  const canEdit = canManage(user, 'settings')
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'promotions'

  return (
    <div className="anim-fade-in">
      <PageHeader
        crumb={['System']}
        title="App Content"
        subtitle="Home banners, membership tiers, earn ways, delivery partners and the catering page — these promotions are marketing banners, not the checkout discount codes on the Promo Codes page"
      />

      <div style={{ display: 'flex', gap: 8, margin: '4px 0 18px', flexWrap: 'wrap' }}>
        {TABS.map((t) => (
          <button key={t.key} className={`btn btn-sm ${tab === t.key ? 'btn-ink' : 'btn-outline'}`}
            onClick={() => setParams(t.key === 'promotions' ? {} : { tab: t.key })}>
            <i className={t.icon} /> {t.label}
          </button>
        ))}
      </div>

      {tab === 'catering'
        ? <CateringTab canEdit={canEdit} />
        : <ResourceTab key={tab} spec={RESOURCES[tab]} canEdit={canEdit} />}
    </div>
  )
}

/* ---- Generic list tab (promotions / tiers / earn ways / partners) ---- */
function ResourceTab({ spec, canEdit }) {
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const res = await spec.api.list({ page, limit: PAGE_SIZE, sortBy: 'sort_order', sortOrder: 'ASC' })
      setRows(res.data || [])
      setPagination(res.pagination || null)
    } catch (err) {
      setError(err.apiMessage || `Could not load ${spec.title.toLowerCase()}.`)
      setRows([])
    } finally { setLoading(false) }
  }, [spec, page])

  useEffect(() => { load() }, [load])

  const toggle = async (row) => {
    setBusyId(row.id)
    try { await spec.api.toggle(row.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not change the status.') }
    finally { setBusyId(null) }
  }

  const remove = async (row) => {
    if (!window.confirm(`Delete "${spec.label(row)}"? This cannot be undone.`)) return
    setBusyId(row.id)
    try { await spec.api.remove(row.id); await load() }
    catch (err) { setError(err.apiMessage || `Could not delete this ${spec.noun}.`) }
    finally { setBusyId(null) }
  }

  const total = pagination?.total ?? rows.length
  const colSpan = spec.columns.length + (canEdit ? 3 : 2)

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <h3>{total} {spec.title}</h3>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline btn-sm" onClick={load} disabled={loading}><i className="las la-sync" /> Refresh</button>
          {canEdit && <button className="btn btn-primary btn-sm" onClick={() => setEditing({})}><i className="las la-plus" /> New</button>}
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
            <tr>
              {spec.columns.map((c) => <th key={c.label}>{c.label}</th>)}
              <th>Order</th>
              <th>Status</th>
              {canEdit && <th></th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={colSpan}><div className="empty-state"><div className="spinner" /><p>Loading…</p></div></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={colSpan}><div className="empty-state"><div className="es-ic"><i className={spec.icon} /></div><h4>Nothing here yet</h4><p>{spec.emptyHint}</p></div></td></tr>
            ) : (
              rows.map((row) => {
                const busy = busyId === row.id
                return (
                  <tr key={row.id}>
                    {spec.columns.map((c) => <td key={c.label}>{c.render(row)}</td>)}
                    <td className="text-muted">{row.sort_order ?? 0}</td>
                    <td><span className={`badge ${row.is_active ? 'badge-success' : 'badge-neutral'} dot`}>{row.is_active ? 'Active' : 'Inactive'}</span></td>
                    {canEdit && (
                      <td>
                        <div className="row-actions">
                          {spec.api.toggle && (
                            <button className="btn btn-xs btn-outline" disabled={busy} onClick={() => toggle(row)}>
                              <i className={row.is_active ? 'las la-toggle-on' : 'las la-toggle-off'} /> {row.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                          <button className="icon-btn" title="Edit" disabled={busy} onClick={() => setEditing(row)}><i className="las la-pen" /></button>
                          <button className="icon-btn" title="Delete" disabled={busy} onClick={() => remove(row)}><i className="las la-trash" /></button>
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

      {!loading && rows.length > 0 && pagination && (
        <div className="table-foot">
          <span className="tf-info">Page {pagination.page} of {pagination.totalPages} · {total} items</span>
          <div className="pagination">
            <button disabled={!pagination.hasPrevPage} onClick={() => setPage((p) => Math.max(1, p - 1))}><i className="las la-angle-left" /></button>
            <button className="active">{pagination.page}</button>
            <button disabled={!pagination.hasNextPage} onClick={() => setPage((p) => p + 1)}><i className="las la-angle-right" /></button>
          </div>
        </div>
      )}

      {editing && <ResourceModal spec={spec} row={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />}
    </div>
  )
}

/* ---- Generic create/edit modal built from spec.fields ---- */
function initialValue(field, row) {
  const raw = row[field.name]
  switch (field.type) {
    case 'checkbox': return raw !== undefined && raw !== null ? !!raw : field.default ?? false
    case 'number': return raw ?? (field.default ?? '')
    case 'date': return toDateInput(raw)
    case 'list': return Array.isArray(raw) ? raw.join('\n') : (raw || '')
    default: return raw ?? ''
  }
}

function payloadValue(field, value) {
  switch (field.type) {
    case 'checkbox': return !!value
    case 'number': return value === '' || value === null ? null : Number(value)
    case 'list': return String(value).split('\n').map((s) => s.trim()).filter(Boolean)
    default: return value === '' ? null : value
  }
}

function ResourceModal({ spec, row, onClose, onSaved }) {
  const isNew = !row.id
  const [form, setForm] = useState(() =>
    Object.fromEntries(spec.fields.map((f) => [f.name, initialValue(f, row)])),
  )
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    const missing = spec.fields.find((f) => f.required && (form[f.name] === '' || form[f.name] === null || form[f.name] === undefined))
    if (missing) { setErr(`${missing.label} is required.`); return }

    setSaving(true)
    try {
      const payload = Object.fromEntries(spec.fields.map((f) => [f.name, payloadValue(f, form[f.name])]))
      if (isNew) await spec.api.create(payload)
      else await spec.api.update(row.id, payload)
      onSaved()
    } catch (error) {
      setErr(error.apiMessage || `Could not save this ${spec.noun}.`)
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h3>{isNew ? `New ${spec.noun}` : `Edit ${spec.label(row) || spec.noun}`}</h3>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>
        <div className="modal-body form-row form-row-2">
          {err && <div className="alert alert-danger" style={{ gridColumn: '1 / -1' }}><i className="las la-exclamation-circle" /> {err}</div>}
          {spec.fields.map((f) => (
            <div key={f.name} style={{ gridColumn: f.half ? 'auto' : '1 / -1' }}>
              <Field field={f} value={form[f.name]} onChange={(v) => set(f.name, v)} />
            </div>
          ))}
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : isNew ? 'Create' : 'Save Changes'}</button>
        </div>
      </form>
    </div>
  )
}

function Field({ field, value, onChange }) {
  const label = <label>{field.label}{field.hint && <span className="text-muted"> ({field.hint})</span>}</label>

  if (field.type === 'image') {
    return <ImageUploadField label={field.label} hint={field.hint} value={value} onChange={onChange} />
  }
  if (field.type === 'checkbox') {
    return (
      <label className="checkbox-label">
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
        <span>{field.label}</span>
      </label>
    )
  }
  if (field.type === 'textarea' || field.type === 'list') {
    return (
      <div className="form-group">
        {label}
        <textarea className="form-control" rows={field.type === 'list' ? 4 : 2} value={value} onChange={(e) => onChange(e.target.value)}
          placeholder={field.type === 'list' ? 'One per line' : field.placeholder} />
      </div>
    )
  }
  if (field.type === 'color') {
    return (
      <div className="form-group">
        {label}
        <div style={{ display: 'flex', gap: 8 }}>
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#ffffff'}
            onChange={(e) => onChange(e.target.value)}
            style={{ width: 44, height: 38, padding: 2, border: '1px solid var(--border)', borderRadius: 8, background: 'transparent' }} />
          <input className="form-control" value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder || '#RRGGBB'} />
        </div>
      </div>
    )
  }
  return (
    <div className="form-group">
      {label}
      <input
        className="form-control"
        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
        value={value ?? ''}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

/* ---- Catering: one editable document, not a list ----
   The PUT replaces the whole document, so the form always posts every
   field back — sending a partial payload would wipe the rest. */
const EMPTY_CATERING = {
  description: '', rating: '', rating_count: '',
  images: [], features: [], testimonials: [], faqs: [],
}

function CateringTab({ canEdit }) {
  const [form, setForm] = useState(EMPTY_CATERING)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError(''); setSaved('')
    try {
      const res = await contentApi.getCateringContent()
      const d = res.data || {}
      setForm({
        description: d.description || '',
        rating: d.rating ?? '',
        rating_count: d.rating_count ?? '',
        images: Array.isArray(d.images) ? d.images : [],
        features: Array.isArray(d.features) ? d.features : [],
        testimonials: Array.isArray(d.testimonials) ? d.testimonials : [],
        faqs: Array.isArray(d.faqs) ? d.faqs : [],
      })
    } catch (err) {
      setError(err.apiMessage || 'Could not load the catering content.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setSaved('') }
  const setRow = (key, i, value) => set(key, form[key].map((r, idx) => (idx === i ? value : r)))
  const addRow = (key, blank) => set(key, [...form[key], blank])
  const removeRow = (key, i) => set(key, form[key].filter((_, idx) => idx !== i))

  const save = async (e) => {
    e.preventDefault()
    setError(''); setSaved('')
    setSaving(true)
    try {
      // Whole-document replace — every field goes back on every save.
      const payload = {
        description: form.description || '',
        rating: form.rating === '' ? null : Number(form.rating),
        rating_count: form.rating_count === '' ? null : Number(form.rating_count),
        images: form.images.filter((u) => String(u).trim()),
        features: form.features.map((f) => String(f).trim()).filter(Boolean),
        testimonials: form.testimonials
          .filter((t) => (t.name || '').trim() || (t.quote || '').trim())
          .map((t) => ({ name: t.name || '', quote: t.quote || '', rating: t.rating === '' || t.rating == null ? null : Number(t.rating) })),
        faqs: form.faqs.filter((f) => (f.q || '').trim() || (f.a || '').trim()).map((f) => ({ q: f.q || '', a: f.a || '' })),
      }
      await contentApi.updateCateringContent(payload)
      await load() // re-read so the form shows exactly what the server kept
      setSaved('Catering content saved.')
    } catch (err) {
      setError(err.apiMessage || 'Could not save the catering content.')
    } finally { setSaving(false) }
  }

  if (loading) return <div className="empty-state"><div className="spinner" /><p>Loading catering content…</p></div>

  return (
    <form className="section-card" onSubmit={save}>
      <div className="section-head">
        <h3>Catering Page</h3>
        <span className="text-muted" style={{ fontSize: 12 }}>Saving replaces the whole document.</span>
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <i className="las la-exclamation-circle" /> {error}
          <button type="button" className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
        </div>
      )}
      {saved && <div className="alert alert-success" style={{ marginBottom: 16 }}><i className="las la-check-circle" /> {saved}</div>}

      <div style={{ display: 'grid', gap: 16 }}>
        <div className="form-group">
          <label>Description</label>
          <textarea className="form-control" rows={4} value={form.description} disabled={!canEdit}
            onChange={(e) => set('description', e.target.value)} placeholder="What the catering service offers…" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, maxWidth: 380 }}>
          <div className="form-group">
            <label>Rating</label>
            <input type="number" step="0.1" min="0" max="5" className="form-control" value={form.rating} disabled={!canEdit} onChange={(e) => set('rating', e.target.value)} />
          </div>
          <div className="form-group">
            <label>Rating count</label>
            <input type="number" min="0" className="form-control" value={form.rating_count} disabled={!canEdit} onChange={(e) => set('rating_count', e.target.value)} />
          </div>
        </div>

        {/* Images */}
        <RepeatSection title="Gallery images" icon="las la-images" canEdit={canEdit} onAdd={() => addRow('images', '')}>
          {form.images.length === 0 && <EmptyRow text="No images yet." />}
          {form.images.map((url, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <ImageUploadField label={`Image ${i + 1}`} value={url} onChange={(v) => setRow('images', i, v)} />
              </div>
              {canEdit && <button type="button" className="icon-btn" title="Remove" style={{ marginTop: 26 }} onClick={() => removeRow('images', i)}><i className="las la-trash" /></button>}
            </div>
          ))}
        </RepeatSection>

        {/* Features */}
        <RepeatSection title="Features" icon="las la-check-double" canEdit={canEdit} onAdd={() => addRow('features', '')}>
          {form.features.length === 0 && <EmptyRow text="No features yet." />}
          {form.features.map((f, i) => (
            <div key={i} style={{ display: 'flex', gap: 8 }}>
              <input className="form-control" value={f} disabled={!canEdit} placeholder="Full-service setup" onChange={(e) => setRow('features', i, e.target.value)} />
              {canEdit && <button type="button" className="icon-btn" title="Remove" onClick={() => removeRow('features', i)}><i className="las la-trash" /></button>}
            </div>
          ))}
        </RepeatSection>

        {/* Testimonials */}
        <RepeatSection title="Testimonials" icon="las la-quote-right" canEdit={canEdit} onAdd={() => addRow('testimonials', { name: '', quote: '', rating: 5 })}>
          {form.testimonials.length === 0 && <EmptyRow text="No testimonials yet." />}
          {form.testimonials.map((t, i) => (
            <div key={i} className="repeat-row">
              <div style={{ display: 'grid', gap: 8 }}>
                <input className="form-control" value={t.name || ''} disabled={!canEdit} placeholder="Guest name" onChange={(e) => setRow('testimonials', i, { ...t, name: e.target.value })} />
                <textarea className="form-control" rows={2} value={t.quote || ''} disabled={!canEdit} placeholder="What they said" onChange={(e) => setRow('testimonials', i, { ...t, quote: e.target.value })} />
              </div>
              <input type="number" min="0" max="5" step="0.5" className="form-control" value={t.rating ?? ''} disabled={!canEdit} placeholder="Rating" onChange={(e) => setRow('testimonials', i, { ...t, rating: e.target.value })} />
              {canEdit && <button type="button" className="icon-btn" title="Remove" onClick={() => removeRow('testimonials', i)}><i className="las la-trash" /></button>}
            </div>
          ))}
        </RepeatSection>

        {/* FAQs */}
        <RepeatSection title="FAQs" icon="las la-question-circle" canEdit={canEdit} onAdd={() => addRow('faqs', { q: '', a: '' })}>
          {form.faqs.length === 0 && <EmptyRow text="No FAQs yet." />}
          {form.faqs.map((f, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'start' }}>
              <div style={{ display: 'grid', gap: 8 }}>
                <input className="form-control" value={f.q || ''} disabled={!canEdit} placeholder="Question" onChange={(e) => setRow('faqs', i, { ...f, q: e.target.value })} />
                <textarea className="form-control" rows={2} value={f.a || ''} disabled={!canEdit} placeholder="Answer" onChange={(e) => setRow('faqs', i, { ...f, a: e.target.value })} />
              </div>
              {canEdit && <button type="button" className="icon-btn" title="Remove" onClick={() => removeRow('faqs', i)}><i className="las la-trash" /></button>}
            </div>
          ))}
        </RepeatSection>
      </div>

      {canEdit && (
        <div className="row-actions" style={{ marginTop: 20, borderTop: '1px solid var(--border)', paddingTop: 16, justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={saving}>Discard changes</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving…' : 'Save Catering Content'}</button>
        </div>
      )}
    </form>
  )
}

function RepeatSection({ title, icon, canEdit, onAdd, children }) {
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 14 }}>
      <div className="flex-between" style={{ marginBottom: 12 }}>
        <b style={{ fontSize: 14, color: 'var(--ink)' }}><i className={icon} /> {title}</b>
        {canEdit && <button type="button" className="btn btn-outline btn-sm" onClick={onAdd}><i className="las la-plus" /> Add</button>}
      </div>
      <div style={{ display: 'grid', gap: 12 }}>{children}</div>
    </div>
  )
}

function EmptyRow({ text }) {
  return <p className="text-muted" style={{ fontSize: 13, margin: 0 }}>{text}</p>
}
