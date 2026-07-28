/* Admin - Promo codes (checkout discounts) and their redemption ledger.
   Not to be confused with content.js promotions, which are home banners. */
import client from './client.js'

export function listPromos(params = {}) {
  return client.get('/api/admin/promos', { params })
}
export function getPromo(id) {
  return client.get(`/api/admin/promos/${id}`)
}
export function createPromo(payload) {
  return client.post('/api/admin/promos', payload)
}
export function updatePromo(id, payload) {
  return client.put(`/api/admin/promos/${id}`, payload)
}
export function deletePromo(id) {
  return client.delete(`/api/admin/promos/${id}`)
}
export function togglePromoStatus(id) {
  return client.patch(`/api/admin/promos/${id}/toggle-status`)
}
export function listRedemptions(id, params = {}) {
  return client.get(`/api/admin/promos/${id}/redemptions`, { params })
}
