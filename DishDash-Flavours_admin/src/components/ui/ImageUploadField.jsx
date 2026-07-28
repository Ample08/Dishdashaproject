import { useRef, useState } from 'react'
import { uploadImage, assetUrl } from '../../api/uploads.js'

/* Image field with an upload button — uploads through the shared
   /api/admin/uploads endpoint and hands the returned url back to the form.
   The url stays editable by hand for images already hosted elsewhere. */
export default function ImageUploadField({ label = 'Image', value, onChange, hint }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // let the same file be re-picked after an error
    if (!file) return
    setErr('')
    setBusy(true)
    try {
      const res = await uploadImage(file)
      const url = res.data?.url || res.data
      if (!url) throw new Error('no url')
      onChange(url)
    } catch (error) {
      setErr(error.apiMessage || 'Could not upload the image.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="form-group">
      <label>{label} {hint && <span className="text-muted">({hint})</span>}</label>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        {value ? (
          <img
            src={assetUrl(value)}
            alt=""
            style={{ width: 62, height: 62, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)', flexShrink: 0 }}
            onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
          />
        ) : (
          <div style={{ width: 62, height: 62, borderRadius: 10, border: '1px dashed var(--border-strong, var(--border))', display: 'grid', placeItems: 'center', color: 'var(--text-tertiary)', flexShrink: 0 }}>
            <i className="las la-image" style={{ fontSize: 22 }} />
          </div>
        )}
        <div style={{ flex: 1, display: 'grid', gap: 8 }}>
          <input
            className="form-control"
            value={value || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/uploads/banner.jpg or https://…"
          />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => inputRef.current?.click()}>
              {busy ? <><i className="las la-spinner la-spin" /> Uploading…</> : <><i className="las la-upload" /> Upload</>}
            </button>
            {value && !busy && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onChange('')}>
                <i className="las la-times" /> Clear
              </button>
            )}
          </div>
          <input ref={inputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={pick} />
        </div>
      </div>
      {err && <div className="alert alert-danger" style={{ marginTop: 8 }}><i className="las la-exclamation-circle" /> {err}</div>}
    </div>
  )
}
