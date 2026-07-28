/* Admin - Dish modifier groups (Flavour / Size / Spice / Sides pickers).

   A group belongs to one menu item and owns its options. Sending `options`
   on create or update replaces the whole option set for that group.
   The single-option endpoints all return the refreshed parent group. */
import client from './client.js'

export function listGroups(menuItemId) {
  return client.get(`/api/admin/menu/${menuItemId}/modifiers`)
}
export function createGroup(menuItemId, payload) {
  return client.post(`/api/admin/menu/${menuItemId}/modifiers`, payload)
}
export function getGroup(groupId) {
  return client.get(`/api/admin/modifiers/${groupId}`)
}
export function updateGroup(groupId, payload) {
  return client.put(`/api/admin/modifiers/${groupId}`, payload)
}
export function deleteGroup(groupId) {
  return client.delete(`/api/admin/modifiers/${groupId}`)
}

export function addOption(groupId, payload) {
  return client.post(`/api/admin/modifiers/${groupId}/options`, payload)
}
export function updateOption(optionId, payload) {
  return client.put(`/api/admin/modifier-options/${optionId}`, payload)
}
export function deleteOption(optionId) {
  return client.delete(`/api/admin/modifier-options/${optionId}`)
}
