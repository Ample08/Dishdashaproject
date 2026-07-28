/* Admin - App content that used to be hardcoded in the mobile app:
   home banners, loyalty tiers, earn ways, delivery partners and the
   catering marketing document. */
import client from './client.js'

/* ---- Home promo banners ---- */
export function listPromotions(params = {}) {
  return client.get('/api/admin/promotions', { params })
}
export function createPromotion(payload) {
  return client.post('/api/admin/promotions', payload)
}
export function updatePromotion(id, payload) {
  return client.put(`/api/admin/promotions/${id}`, payload)
}
export function deletePromotion(id) {
  return client.delete(`/api/admin/promotions/${id}`)
}
export function togglePromotionStatus(id) {
  return client.patch(`/api/admin/promotions/${id}/toggle-status`)
}

/* ---- Loyalty tiers ---- */
export function listTiers(params = {}) {
  return client.get('/api/admin/loyalty/tiers', { params })
}
export function createTier(payload) {
  return client.post('/api/admin/loyalty/tiers', payload)
}
export function updateTier(id, payload) {
  return client.put(`/api/admin/loyalty/tiers/${id}`, payload)
}
export function deleteTier(id) {
  return client.delete(`/api/admin/loyalty/tiers/${id}`)
}

/* ---- Loyalty earn ways ---- */
export function listEarnWays(params = {}) {
  return client.get('/api/admin/loyalty/earn-ways', { params })
}
export function createEarnWay(payload) {
  return client.post('/api/admin/loyalty/earn-ways', payload)
}
export function updateEarnWay(id, payload) {
  return client.put(`/api/admin/loyalty/earn-ways/${id}`, payload)
}
export function deleteEarnWay(id) {
  return client.delete(`/api/admin/loyalty/earn-ways/${id}`)
}
export function toggleEarnWayStatus(id) {
  return client.patch(`/api/admin/loyalty/earn-ways/${id}/toggle-status`)
}

/* ---- Delivery partners ---- */
export function listDeliveryPartners(params = {}) {
  return client.get('/api/admin/delivery-partners', { params })
}
export function createDeliveryPartner(payload) {
  return client.post('/api/admin/delivery-partners', payload)
}
export function updateDeliveryPartner(id, payload) {
  return client.put(`/api/admin/delivery-partners/${id}`, payload)
}
export function deleteDeliveryPartner(id) {
  return client.delete(`/api/admin/delivery-partners/${id}`)
}
export function toggleDeliveryPartnerStatus(id) {
  return client.patch(`/api/admin/delivery-partners/${id}/toggle-status`)
}

/* ---- Catering marketing content (one editable document) ---- */
export function getCateringContent() {
  return client.get('/api/admin/catering-content')
}
export function updateCateringContent(payload) {
  return client.put('/api/admin/catering-content', payload)
}
