import { useCallback, useEffect, useState } from 'react'
import { money } from '../../config/app.js'
import * as modApi from '../../api/modifiers.js'

/* Dish modifier groups — the Flavour / Size / Spice / Sides pickers guests
   see on the dish detail screen. A group owns its options; sending `options`
   on create or update replaces that group's whole option set. */

const blankOption = () => ({
  option_key: '', label: '', extra_price: '', calories: '',
  is_default: false, is_available: true, sort_order: '',
})

const slug = (v) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export default function ModifiersModal({ dish, canEdit, onClose }) {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [editing, setEditing] = useState(null) // {} for new, group object for edit

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await modApi.listGroups(dish.id)
      setGroups(res.data || [])
    } catch (err) {
      setError(err.apiMessage || 'Could not load modifier groups.')
      setGroups([])
    } finally {
      setLoading(false)
    }
  }, [dish.id])

  useEffect(() => { load() }, [load])

  const removeGroup = async (g) => {
    if (!window.confirm(`Delete the "${g.label || g.group_key}" group? All of its options go with it.`)) return
    setBusyId(g.id)
    try { await modApi.deleteGroup(g.id); await load() }
    catch (err) { setError(err.apiMessage || 'Could not delete the group.') }
    finally { setBusyId(null) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h3>Modifiers</h3>
            <div className="text-muted" style={{ fontSize: 12.5, marginTop: 2 }}>{dish.name}</div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}><i className="las la-times" /></button>
        </div>

        {editing ? (
          <GroupEditor
            menuItemId={dish.id}
            group={editing}
            onCancel={() => setEditing(null)}
            onSaved={() => { setEditing(null); load() }}
          />
        ) : (
          <>
            <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
              {error && (
                <div className="alert alert-danger" style={{ marginBottom: 0 }}>
                  <i className="las la-exclamation-circle" /> {error}
                  <button className="btn btn-sm btn-outline" style={{ marginLeft: 'auto' }} onClick={load}>Retry</button>
                </div>
              )}

              {loading ? (
                <div className="empty-state"><div className="spinner" /><p>Loading modifier groups…</p></div>
              ) : groups.length === 0 ? (
                <div className="empty-state">
                  <div className="es-ic"><i className="las la-sliders-h" /></div>
                  <h4>No modifier groups</h4>
                  <p>Add a group like Size, Spice level or Sides so guests can customise this dish.</p>
                </div>
              ) : (
                groups.map((g) => {
                  const busy = busyId === g.id
                  const options = g.options || []
                  return (
                    <div className="card card-pad" key={g.id}>
                      <div className="flex-between" style={{ gap: 10, flexWrap: 'wrap' }}>
                        <div>
                          <b style={{ color: 'var(--ink)' }}>{g.label || g.group_key}</b>
                          <div className="text-muted" style={{ fontSize: 11.5, marginTop: 3 }}>
                            {g.group_key} · {g.selection_type === 'multi' ? 'Multi-select' : 'Single select'}
                            {g.is_required ? ' · Required' : ' · Optional'}
                            {g.selection_type === 'multi' && ` · pick ${g.min_select ?? 0}–${g.max_select ?? '∞'}`}
                          </div>
                        </div>
                        {canEdit && (
                          <div className="row-actions">
                            <button className="icon-btn" title="Edit group" disabled={busy} onClick={() => setEditing(g)}><i className="las la-pen" /></button>
                            <button className="icon-btn" title="Delete group" disabled={busy} onClick={() => removeGroup(g)}><i className="las la-trash" /></button>
                            {busy && <i className="las la-spinner la-spin" />}
                          </div>
                        )}
                      </div>

                      {options.length === 0 ? (
                        <div className="text-muted" style={{ fontSize: 12, marginTop: 12 }}>No options in this group yet.</div>
                      ) : (
                        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 12 }}>
                          {options.map((o) => (
                            <span key={o.id || o.option_key} className="badge"
                              style={{ padding: '6px 11px', fontSize: 12, border: '1px solid var(--border)',
                                background: o.is_available === false ? 'var(--surface-soft)' : 'var(--surface)',
                                color: o.is_available === false ? 'var(--text-tertiary)' : 'var(--text-secondary)' }}>
                              {o.is_default && <i className="las la-star" style={{ marginRight: 4 }} />}
                              {o.label || o.option_key}
                              {Number(o.extra_price) > 0 && <b style={{ marginLeft: 5, color: 'var(--ink)' }}>+{money(o.extra_price)}</b>}
                              {o.is_available === false && ' · off'}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
            <div className="modal-foot">
              <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Close</button>
              {canEdit && (
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({})}>
                  <i className="las la-plus" /> New Group
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/* ---- Create / edit one group and its whole option set ---- */
function GroupEditor({ menuItemId, group, onCancel, onSaved }) {
  const isNew = !group.id
  const [form, setForm] = useState({
    group_key: group.group_key || '',
    label: group.label || '',
    selection_type: group.selection_type === 'multi' ? 'multi' : 'single',
    is_required: !!group.is_required,
    min_select: group.min_select ?? '',
    max_select: group.max_select ?? '',
    sort_order: group.sort_order ?? '',
  })
  const [options, setOptions] = useState(
    (group.options || []).map((o) => ({
      id: o.id,
      option_key: o.option_key || '',
      label: o.label || '',
      extra_price: o.extra_price ?? '',
      calories: o.calories ?? '',
      is_default: !!o.is_default,
      is_available: o.is_available !== false,
      sort_order: o.sort_order ?? '',
    })),
  )
  const [saving, setSaving] = useState(false)
  const [busyOpt, setBusyOpt] = useState(null)
  const [err, setErr] = useState('')

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const setOpt = (i, k, v) => setOptions((list) => list.map((o, idx) => (idx === i ? { ...o, [k]: v } : o)))

  const onLabel = (v) => {
    set('label', v)
    if (isNew) set('group_key', slug(v))
  }

  /* Existing options are dropped through the API so the change sticks even if
     the group form is never saved — the endpoint hands back the refreshed
     parent group, so the editor reloads its rows from that. */
  const removeOption = async (i) => {
    const o = options[i]
    if (!o.id) { setOptions((list) => list.filter((_, idx) => idx !== i)); return }
    if (!window.confirm(`Remove the "${o.label || o.option_key}" option?`)) return
    setBusyOpt(o.id)
    setErr('')
    try {
      const res = await modApi.deleteOption(o.id)
      const parent = res.data || {}
      setOptions((parent.options || []).map((x) => ({
        id: x.id,
        option_key: x.option_key || '',
        label: x.label || '',
        extra_price: x.extra_price ?? '',
        calories: x.calories ?? '',
        is_default: !!x.is_default,
        is_available: x.is_available !== false,
        sort_order: x.sort_order ?? '',
      })))
    } catch (error) {
      setErr(error.apiMessage || 'Could not remove the option.')
    } finally {
      setBusyOpt(null)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (!form.group_key.trim()) { setErr('Group key is required and must be unique for this dish.'); return }
    if (options.some((o) => !o.option_key.trim())) { setErr('Every option needs an option key.'); return }
    setSaving(true)
    try {
      const payload = {
        group_key: form.group_key.trim(),
        label: form.label || undefined,
        selection_type: form.selection_type,
        is_required: form.is_required,
        ...(form.min_select !== '' && { min_select: Number(form.min_select) }),
        ...(form.max_select !== '' && { max_select: Number(form.max_select) }),
        ...(form.sort_order !== '' && { sort_order: Number(form.sort_order) }),
        options: options.map((o, i) => ({
          option_key: o.option_key.trim(),
          label: o.label || undefined,
          extra_price: o.extra_price === '' ? 0 : Number(o.extra_price),
          ...(o.calories !== '' && { calories: Number(o.calories) }),
          is_default: o.is_default,
          is_available: o.is_available,
          sort_order: o.sort_order === '' ? i : Number(o.sort_order),
        })),
      }
      if (isNew) await modApi.createGroup(menuItemId, payload)
      else await modApi.updateGroup(group.id, payload)
      onSaved()
    } catch (error) {
      setErr(error.apiMessage || 'Could not save the group.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="modal-body" style={{ display: 'grid', gap: 14 }}>
        {err && <div className="alert alert-danger" style={{ marginBottom: 0 }}><i className="las la-exclamation-circle" /> {err}</div>}

        <div className="form-row form-row-2">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Label</label>
            <input className="form-control" value={form.label} onChange={(e) => onLabel(e.target.value)} placeholder="Spice level" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Group key</label>
            <input className="form-control" value={form.group_key} onChange={(e) => set('group_key', e.target.value)} required />
            <div className="text-muted" style={{ fontSize: 11.5, marginTop: 6 }}>Must be unique for this dish.</div>
          </div>
        </div>

        <div className="form-row form-row-4">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Selection</label>
            <select className="form-control" value={form.selection_type} onChange={(e) => set('selection_type', e.target.value)}>
              <option value="single">Single</option>
              <option value="multi">Multi</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Min select</label>
            <input type="number" min="0" className="form-control" value={form.min_select} onChange={(e) => set('min_select', e.target.value)} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Max select</label>
            <input type="number" min="0" className="form-control" value={form.max_select} onChange={(e) => set('max_select', e.target.value)} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Sort order</label>
            <input type="number" min="0" className="form-control" value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
          </div>
        </div>

        <label className="checkbox-label">
          <input type="checkbox" checked={form.is_required} onChange={(e) => set('is_required', e.target.checked)} />
          <span>Guests must pick from this group</span>
        </label>

        <div>
          <div className="flex-between" style={{ marginBottom: 8, gap: 10 }}>
            <b style={{ fontSize: 13, color: 'var(--ink)' }}>Options ({options.length})</b>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setOptions((l) => [...l, blankOption()])}>
              <i className="las la-plus" /> Add Option
            </button>
          </div>
          <div className="alert" style={{ background: 'var(--surface-soft)', color: 'var(--text-secondary)', marginBottom: 12 }}>
            <i className="las la-info-circle" /> Saving replaces this group's entire option set with the rows below — anything removed here is deleted.
          </div>

          {options.length === 0 ? (
            <div className="text-muted" style={{ fontSize: 12.5 }}>No options yet. Add at least one so guests have something to choose.</div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {options.map((o, i) => (
                <div className="card card-pad" key={o.id || `new-${i}`} style={{ padding: 12 }}>
                  <div className="form-row form-row-2 form-row-tight">
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Option key</label>
                      <input className="form-control" value={o.option_key} onChange={(e) => setOpt(i, 'option_key', e.target.value)}
                        placeholder="mild" required />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Label</label>
                      <input className="form-control" value={o.label} onChange={(e) => setOpt(i, 'label', e.target.value)} placeholder="Mild" />
                    </div>
                  </div>
                  <div className="form-row form-row-3 form-row-tight" style={{ marginTop: 10 }}>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Extra price</label>
                      <input type="number" step="0.01" min="0" className="form-control" value={o.extra_price} onChange={(e) => setOpt(i, 'extra_price', e.target.value)} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Calories</label>
                      <input type="number" min="0" className="form-control" value={o.calories} onChange={(e) => setOpt(i, 'calories', e.target.value)} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label>Sort order</label>
                      <input type="number" min="0" className="form-control" value={o.sort_order} onChange={(e) => setOpt(i, 'sort_order', e.target.value)} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 18, alignItems: 'center', marginTop: 12, flexWrap: 'wrap' }}>
                    <label className="checkbox-label">
                      <input type="checkbox" checked={o.is_default} onChange={(e) => setOpt(i, 'is_default', e.target.checked)} />
                      <span>Default</span>
                    </label>
                    <label className="checkbox-label">
                      <input type="checkbox" checked={o.is_available} onChange={(e) => setOpt(i, 'is_available', e.target.checked)} />
                      <span>Available</span>
                    </label>
                    <button type="button" className="icon-btn" title="Remove option" style={{ marginLeft: 'auto' }}
                      disabled={busyOpt === o.id} onClick={() => removeOption(i)}>
                      <i className="las la-trash" />
                    </button>
                    {busyOpt === o.id && <i className="las la-spinner la-spin" />}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="modal-foot">
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel} disabled={saving}>Back</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
          {saving ? 'Saving…' : isNew ? 'Create Group' : 'Save Group'}
        </button>
      </div>
    </form>
  )
}
