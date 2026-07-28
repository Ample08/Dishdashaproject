import { useCallback, useEffect, useState } from 'react'
import * as pagesApi from '../../api/menuPages.js'
import { assetUrl } from '../../api/uploads.js'

const PAGE_SIZE = 12
const MAX_BYTES = 10 * 1024 * 1024
const ACCEPT = 'image/*,application/pdf'

const isPdf = (p) => p.file_type === 'pdf'

/** Shared guard — the backend also rejects these with a 400, this just saves a round-trip. */
function validateFile(file) {
  if (!file) return 'Choose a file to upload.'
  if (file.size > MAX_BYTES) return 'That file is larger than 10 MB.'
  const ok = file.type.startsWith('image/') || file.type === 'application/pdf'
  if (!ok) return 'Only images and PDF files are supported.'
  return ''
}

export default function MenuPagesTab({ brands, canEdit }) {
  const [pages, setPages] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [brand, setBrand] = useState('all')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [uploadOpen, setUploadOpen] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await pagesApi.listMenuPages({
        page, limit: PAGE_SIZE, sortBy: 'sort_order', sortOrder: 'asc',
        ...(brand !== 'all' && { brand }),
        ...(status !== 'all' && { status }),
        ...(query && { search: query }),
      })
      setPages(res.data || [])
      setPagination(res.pagination || null)
    } catch (err) {
      setError(err.apiMessage || 'Could not load menu pages.')
      setPages([])
    } finally {
      setLoading(false)
    }
  }, [page, brand, status, query])

  useEffect(() => { load() }, [load])

  const toggle = async (p) => {
    setBusyId(p.id)
    try { await pagesApi.toggleMenuPageStatus(p.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not change visibility.') }
    finally { setBusyId(null) }
  }

  const replaceFile = async (p, file) => {
    const bad = validateFile(file)
    if (bad) { setError(bad); return }
    setBusyId(p.id)
    setError('')
    try { await pagesApi.updateMenuPage(p.id, { file }); await load() }
    catch (err) { setError(err.apiMessage || 'Could not replace the file.') }
    finally { setBusyId(null) }
  }

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.title || `Page ${p.page_number}`}"? This cannot be undone.`)) return
    setBusyId(p.id)
    try { await pagesApi.deleteMenuPage(p.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not delete the page.') }
    finally { setBusyId(null) }
  }

  const total = pagination?.total ?? pages.length

  return (
    <>
      <div className="flex-between" style={{ marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', flex: '1 1 auto' }}>
          {brands.length > 1 && (
            <select className="form-control select-sm" value={brand} onChange={(e) => { setBrand(e.target.value); setPage(1) }}>
              <option value="all">All Brands</option>
              {brands.map((b) => <option key={b.id} value={b.brand_key}>{b.name}</option>)}
            </select>
          )}
          <select className="form-control select-sm" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
            <option value="all">All Statuses</option>
            <option value="active">Visible</option>
            <option value="inactive">Hidden</option>
          </select>
          <div className="table-search" style={{ flex: '1 1 200px' }}>
            <i className="las la-search" />
            <input placeholder="Search pages…" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        {canEdit && (
          <button className="btn btn-primary btn-sm" onClick={() => setUploadOpen(true)}>
            <i className="las la-upload" /> Upload Page
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-danger" style={{ marginBottom: 16 }}>
          <i className="las la-exclamation-circle" /> {error}
          <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
        </div>
      )}

      {loading ? (
        <div className="empty-state"><div className="spinner" /><p>Loading menu pages…</p></div>
      ) : pages.length === 0 ? (
        <div className="empty-state">
          <div className="es-ic"><i className="las la-book-open" /></div>
          <h4>No menu pages yet</h4>
          <p>Upload the printed menu as images or a PDF so guests can browse it in the app.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
          {pages.map((p) => {
            const busy = busyId === p.id
            const href = assetUrl(p.file_url)
            return (
              <div className="card" key={p.id} style={{ overflow: 'hidden', opacity: p.is_active === false ? 0.6 : 1 }}>
                <a href={href} target="_blank" rel="noreferrer" style={{ display: 'block', textDecoration: 'none' }}>
                  <div style={{ aspectRatio: '3 / 4', background: 'var(--surface-soft)', overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
                    {isPdf(p) ? (
                      <div style={{ textAlign: 'center', color: 'var(--text-tertiary)' }}>
                        <i className="las la-file-pdf" style={{ fontSize: 46, color: 'var(--danger)' }} />
                        <div style={{ fontSize: 12, marginTop: 6 }}>Open PDF</div>
                      </div>
                    ) : (
                      <img src={href} alt={p.title || `Page ${p.page_number}`} loading="lazy"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )}
                  </div>
                </a>
                <div style={{ padding: '10px 12px' }}>
                  <div className="flex-between" style={{ gap: 8 }}>
                    <b style={{ fontSize: 12.5, color: 'var(--ink)' }}>{p.title || `Page ${p.page_number}`}</b>
                    <span className="text-muted" style={{ fontSize: 11 }}>P{p.page_number}</span>
                  </div>
                  <div className="text-muted" style={{ fontSize: 11, marginTop: 3 }}>
                    {p.brand_key || 'All brands'} · {p.is_active === false ? 'Hidden' : 'Visible'}
                  </div>
                  {canEdit && (
                    <div className="row-actions" style={{ marginTop: 10 }}>
                      <button className="icon-btn" title={p.is_active === false ? 'Show in app' : 'Hide from app'}
                        disabled={busy} onClick={() => toggle(p)}>
                        <i className={p.is_active === false ? 'las la-toggle-off' : 'las la-toggle-on'} />
                      </button>
                      <label className="icon-btn" title="Replace file" style={{ cursor: busy ? 'default' : 'pointer' }}>
                        <i className="las la-sync" />
                        <input type="file" accept={ACCEPT} hidden disabled={busy}
                          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) replaceFile(p, f) }} />
                      </label>
                      <button className="icon-btn" title="Delete" disabled={busy} onClick={() => remove(p)}><i className="las la-trash" /></button>
                      {busy && <i className="las la-spinner la-spin" />}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && pages.length > 0 && pagination && (
        <div className="table-foot" style={{ marginTop: 18 }}>
          <span className="tf-info">Page {pagination.page} of {pagination.totalPages} · {total} menu pages</span>
          <div className="pagination">
            <button disabled={!pagination.hasPrevPage} onClick={() => setPage((p) => Math.max(1, p - 1))}><i className="las la-angle-left" /></button>
            <button className="active">{pagination.page}</button>
            <button disabled={!pagination.hasNextPage} onClick={() => setPage((p) => p + 1)}><i className="las la-angle-right" /></button>
          </div>
        </div>
      )}

      {uploadOpen && (
        <UploadModal
          brands={brands}
          onClose={() => setUploadOpen(false)}
          onSaved={() => { setUploadOpen(false); setPage(1); load() }}
        />
      )}
    </>
  )
}

/* ---- Upload a new menu page ---- */
function UploadModal({ brands, onClose, onSaved }) {
  const [file, setFile] = useState(null)
  const [form, setForm] = useState({
    title: '',
    brand_key: brands[0]?.brand_key || '',
    page_number: '',
    sort_order: '',
  })
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  const onPick = (f) => {
    const bad = validateFile(f)
    setErr(bad)
    setFile(bad ? null : f)
  }

  const submit = async (e) => {
    e.preventDefault()
    const bad = validateFile(file)
    if (bad) { setErr(bad); return }
    setErr('')
    setSaving(true)
    try {
      await pagesApi.createMenuPage({
        file,
        title: form.title || undefined,
        brand_key: form.brand_key || undefined,
        ...(form.page_number !== '' && { page_number: Number(form.page_number) }),
        ...(form.sort_order !== '' && { sort_order: Number(form.sort_order) }),
      })
      onSaved()
    } catch (error) {
      setErr(error.apiMessage || 'Could not upload the page.')
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <form className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h3>Upload Menu Page</h3>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>
        <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
          {err && <div className="alert alert-danger" style={{ marginBottom: 0 }}><i className="las la-exclamation-circle" /> {err}</div>}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>File</label>
            <input type="file" className="form-control" accept={ACCEPT}
              onChange={(e) => onPick(e.target.files?.[0] || null)} required />
            <div className="text-muted" style={{ fontSize: 11.5, marginTop: 6 }}>
              Images or PDF · maximum 10 MB.{file ? ` Selected: ${file.name}` : ''}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Title</label>
            <input className="form-control" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Starters & Mezze" />
          </div>

          <div className="form-row form-row-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Brand</label>
              <select className="form-control" value={form.brand_key} onChange={(e) => set('brand_key', e.target.value)}>
                <option value="">All brands</option>
                {brands.map((b) => <option key={b.id} value={b.brand_key}>{b.name}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Page number</label>
              <input type="number" min="1" className="form-control" value={form.page_number} onChange={(e) => set('page_number', e.target.value)} />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0, maxWidth: 160 }}>
            <label>Sort order</label>
            <input type="number" min="0" className="form-control" value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Uploading…' : 'Upload Page'}</button>
        </div>
      </form>
    </div>
  )
}
