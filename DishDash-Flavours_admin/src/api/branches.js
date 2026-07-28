/* Admin - Branches. Full CRUD plus the two status toggles:
     is_active  hides the branch from the app entirely
     is_open    keeps it listed but stops it taking reservations */
import client from './client.js'

export function listBranches(params = {}) {
  return client.get('/api/admin/branches', { params })
}
export function getBranch(id) {
  return client.get(`/api/admin/branches/${id}`)
}
export function createBranch(payload) {
  return client.post('/api/admin/branches', payload)
}
export function updateBranch(id, payload) {
  return client.put(`/api/admin/branches/${id}`, payload)
}
export function deleteBranch(id) {
  return client.delete(`/api/admin/branches/${id}`)
}
/** field: 'is_active' (default) | 'is_open' */
export function toggleBranchStatus(id, field = 'is_active') {
  return client.patch(`/api/admin/branches/${id}/toggle-status`, { field })
}

/** Unpaginated list for branch dropdowns (staff scope, filters). */
export function listAllBranches() {
  return client.get('/api/admin/branches', { params: { limit: 100 } })
}
