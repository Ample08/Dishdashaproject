/* Display metadata for the admin order lifecycle.
   Pure presentation — the statuses themselves come from the API
   (Order.admin_status: new | accepted | ready | collected | cancelled). */

export const orderStatusMeta = {
  new: { label: 'New', badge: 'badge-warning', icon: 'las la-hourglass-half' },
  accepted: { label: 'Accepted', badge: 'badge-info', icon: 'las la-fire' },
  ready: { label: 'Ready for Pickup', badge: 'badge-grape', icon: 'las la-shopping-bag' },
  collected: { label: 'Collected', badge: 'badge-success', icon: 'las la-check-circle' },
  cancelled: { label: 'Cancelled', badge: 'badge-danger', icon: 'las la-times-circle' },
}

/** Statuses that still need someone to act on them. */
export const ACTIVE_ORDER_STATUSES = ['new', 'accepted', 'ready']
