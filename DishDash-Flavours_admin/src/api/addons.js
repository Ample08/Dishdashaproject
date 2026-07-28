/* Admin - Add-ons & extras (Extra Cheese, Garlic Dip…).
   A null brand_key means the add-on is offered across every brand. */
import client from './client.js'

export function listAddons(params = {}) {
  return client.get('/api/admin/addons', { params })
}
export function getAddon(id) {
  return client.get(`/api/admin/addons/${id}`)
}
export function createAddon(payload) {
  return client.post('/api/admin/addons', payload)
}
export function updateAddon(id, payload) {
  return client.put(`/api/admin/addons/${id}`, payload)
}
export function deleteAddon(id) {
  return client.delete(`/api/admin/addons/${id}`)
}
export function toggleAddonStatus(id) {
  return client.patch(`/api/admin/addons/${id}/toggle-status`)
}
