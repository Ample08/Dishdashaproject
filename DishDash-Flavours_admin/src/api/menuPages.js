/* Admin - Menu pages (uploaded menu images / PDFs).

   Create and update send multipart/form-data. The axios client sets a JSON
   content-type by default, so it is cleared here and the browser fills in the
   multipart boundary itself. */
import client from './client.js'

export function listMenuPages(params = {}) {
  return client.get('/api/admin/menu-pages', { params })
}
export function getMenuPage(id) {
  return client.get(`/api/admin/menu-pages/${id}`)
}

const multipart = { headers: { 'Content-Type': undefined } }

/** @param {{file?: File, title?: string, brand_key?: string, page_number?: number}} fields */
export function createMenuPage(fields) {
  return client.post('/api/admin/menu-pages', toFormData(fields), multipart)
}
export function updateMenuPage(id, fields) {
  return client.put(`/api/admin/menu-pages/${id}`, toFormData(fields), multipart)
}
export function deleteMenuPage(id) {
  return client.delete(`/api/admin/menu-pages/${id}`)
}
export function toggleMenuPageStatus(id) {
  return client.patch(`/api/admin/menu-pages/${id}/toggle-status`)
}

function toFormData(fields = {}) {
  const fd = new FormData()
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    fd.append(key, value)
  })
  return fd
}
