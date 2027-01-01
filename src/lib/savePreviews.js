import { supabase } from './supabase'

// Puts preview pictures online and returns their addresses. One that fails is
// left out, because a missing picture should never stop anything else.
export async function uploadPreviews(userId, shots) {
  const urls = []
  for (const [i, shot] of shots.entries()) {
    const path = `${userId}/preview-${Date.now()}-${i}.jpg`
    const { error } = await supabase.storage.from('listings-thumbnails').upload(path, shot.blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
    if (error) console.error('Could not save a preview:', error.message)
    else urls.push(supabase.storage.from('listings-thumbnails').getPublicUrl(path).data.publicUrl)
  }
  return urls
}

export const needsPreview = l => /\.pdf$/i.test(l.file_name || l.file_url || '') && !l.previews?.length

// Makes the previews for a listing that's already posted, from its own file
export async function addPreviews(listing) {
  const { data, error } = await supabase.storage.from('listings-files').createSignedUrl(listing.file_url, 300)
  if (error) throw error
  const res = await fetch(data.signedUrl)
  if (!res.ok) throw new Error('file ' + res.status)
  const { openPdf, makePreview, defaultPages } = await import('./preview')
  const pdf = await openPdf(await res.blob())
  const shots = []
  for (const number of defaultPages(pdf.numPages)) shots.push(await makePreview(pdf, number))
  const previews = await uploadPreviews(listing.seller_id, shots)
  shots.forEach(s => URL.revokeObjectURL(s.url))
  if (!previews.length) throw new Error('no preview was saved')
  const changes = { previews, highlights: { ...listing.highlights, pages: pdf.numPages }, ...(!listing.thumbnail_url && { thumbnail_url: previews[0] }) }
  pdf.destroy()
  const { error: saveError } = await supabase.from('listings').update(changes).eq('id', listing.id)
  if (saveError) throw saveError
  return changes
}
