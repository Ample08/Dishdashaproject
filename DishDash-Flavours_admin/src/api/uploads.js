/* Admin - Uploads. Shared image endpoint for dish, brand and banner images.
   Returns a public `url` to store in whichever *_url column you own. */
import client from './client.js'

/** @param {File} file jpeg/png/webp/gif, max 10 MB */
export function uploadImage(file) {
  const fd = new FormData()
  fd.append('file', file)
  return client.post('/api/admin/uploads', fd, {
    headers: { 'Content-Type': undefined },
  })
}

export function deleteUpload(url) {
  return client.delete('/api/admin/uploads', { data: { url } })
}

/** Uploaded URLs are server-relative — prefix them for <img src>. */
export function assetUrl(url) {
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  return `${client.defaults.baseURL}${url}`
}
