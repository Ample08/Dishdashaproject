/* Admin - Flavours & Reviews endpoints */
import client from './client.js'

export function listFlavours(params = {}) {
  return client.get('/api/admin/flavours', { params })
}
export function createFlavour(payload) {
  return client.post('/api/admin/flavours', payload)
}
export function updateFlavour(id, payload) {
  return client.put(`/api/admin/flavours/${id}`, payload)
}
export function deleteFlavour(id) {
  return client.delete(`/api/admin/flavours/${id}`)
}
export function listReviews(params = {}) {
  return client.get('/api/admin/reviews', { params })
}

/* PDF exports stream a file rather than the JSON envelope. */
export function exportFlavoursPdf(params = {}) {
  return client.get('/api/admin/flavours/export/pdf', { params, responseType: 'blob' })
}
export function exportReviewsPdf(params = {}) {
  return client.get('/api/admin/reviews/export/pdf', { params, responseType: 'blob' })
}
