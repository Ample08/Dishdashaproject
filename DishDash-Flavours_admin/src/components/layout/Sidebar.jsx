import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { APP_SHORT } from '../../config/app.js'
import { navFor, can } from '../../config/roles.js'
import { useAuth } from '../../context/AuthContext.jsx'
import * as ordersApi from '../../api/orders.js'

const REFRESH_MS = 60000

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth()
  const nav = navFor(user)

  // Live count of orders still waiting on the kitchen. This used to be derived
  // from the mock dataset, so the badge never changed.
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    if (!can(user, 'orders')) return undefined

    let cancelled = false
    const load = () => {
      ordersApi
        .listOrders({ status: 'new', limit: 1 })
        .then((res) => {
          if (!cancelled) setPendingCount(res.pagination?.total ?? 0)
        })
        .catch(() => {
          // A badge is not worth surfacing an error for — leave the last count.
        })
    }

    load()
    const id = setInterval(load, REFRESH_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [user])

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      <div className="sidebar-logo">
        <NavLink to="/dashboard" className="logo-mark" onClick={onClose}>
          <img src="/app-icon.jpeg" alt="logo" />
        </NavLink>
        <div className="logo-text">
          <b>{APP_SHORT}</b>
          <span>Admin Suite</span>
        </div>
      </div>

      <div className="sidebar-scope">
        <span className="scope-badge"><i className={user.roleMeta.icon} /></span>
        <div className="scope-meta">
          <b>{user.roleMeta.name}</b>
          <span>{user.scopeLabel}</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {nav.map((item, i) =>
          item.section ? (
            <div className="nav-section-label" key={`s-${i}`}>{item.section}</div>
          ) : item.children ? (
            <NavGroup key={item.label} item={item} onClose={onClose} pendingCount={pendingCount} />
          ) : (
            <NavLink
              key={item.label}
              to={item.path}
              end
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <i className={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ),
        )}
      </nav>
    </aside>
  )
}

function NavGroup({ item, onClose, pendingCount }) {
  const location = useLocation()
  const onBase = item.children.some((c) => c.path.split('?')[0] === location.pathname)
  const [open, setOpen] = useState(onBase)

  return (
    <>
      <button
        type="button"
        className={`nav-link nav-group ${open ? 'open' : ''} ${onBase ? 'active' : ''}`}
        onClick={() => setOpen((p) => !p)}
      >
        <i className={item.icon} />
        <span>{item.label}</span>
        {item.badge === 'live' && pendingCount > 0 && <span className="nav-badge">{pendingCount}</span>}
        <i className="las la-angle-right nav-arrow" />
      </button>
      {open && (
        <div className="nav-submenu">
          {item.children.map((child) => (
            <NavLink
              key={child.label}
              to={child.path}
              end
              className={({ isActive }) => `nav-link sub ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <span>{child.label}</span>
            </NavLink>
          ))}
        </div>
      )}
    </>
  )
}
