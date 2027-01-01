import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { compressImage } from '../lib/imageCompress'
import Avatar from './Avatar'

const MAX_SIZE_MB = 30 // phone photos are big, and it's shrunk before it's uploaded

export default function AvatarUploader() {
  const { profile, setProfile } = useAuth()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)

  async function handleUpload(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    if (!file.type.startsWith('image/')) { setError('Please choose a picture (JPG, PNG or GIF).'); return }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) { setError(`That picture is over ${MAX_SIZE_MB}MB. Please choose a smaller one.`); return }

    setUploading(true)
    try {
      const compressed = await compressImage(file, { maxDimension: 500, quality: 0.85 })
      const path = profile.id + '/avatar.' + compressed.name.split('.').pop()
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, compressed, { upsert: true, cacheControl: '31536000' })
      if (uploadError) throw uploadError
      // The file name never changes, so the address has to, or browsers keep the old photo
      const avatar_url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?t=' + Date.now()
      const { error: saveError } = await supabase.from('profiles').update({ avatar_url }).eq('id', profile.id)
      if (saveError) throw saveError
      setProfile(prev => ({ ...prev, avatar_url }))
    } catch (err) {
      console.error('Photo upload failed:', err?.message)
      setError('That did not upload. Please try again.')
    }
    setUploading(false)
  }

  return (
    <div className="photo-row">
      <Avatar url={profile?.avatar_url} name={profile?.full_name} size={76} radius={16} />
      <div>
        <h2 className="card-title">Profile photo</h2>
        <label className="btn btn-ghost-dark photo-button">
          {uploading ? 'Uploading...' : profile?.avatar_url ? 'Change Photo' : 'Add Photo'}
          <input type="file" accept="image/*" className="sr-only" onChange={handleUpload} disabled={uploading} />
        </label>
        {error && <p role="alert" className="auth-error" style={{ margin: '8px 0 0' }}>{error}</p>}
      </div>
    </div>
  )
}
