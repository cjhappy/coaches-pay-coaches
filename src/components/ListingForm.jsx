import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { sellerEarnings } from '../lib/buyable'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/imageCompress'
import { SPORTS, CATEGORIES } from '../lib/catalog'
import { AGES, LEVELS, INSIDE } from '../lib/highlights'
import PreviewPicker from './PreviewPicker'


const TITLE_LIMIT = 100
const DESCRIPTION_LIMIT = 1000
const THUMBNAIL_MAX_MB = 5
const FILE_MAX_MB = 100
const BLOCKED_EXTENSIONS = ['exe', 'bat', 'cmd', 'sh', 'app', 'msi', 'scr', 'com', 'vbs', 'js', 'jar', 'apk', 'dmg']

// The new file is already saved by now, so a failure here never loses it
async function announceUpdate(listingId, note) {
  try {
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/.netlify/functions/announce-update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token}` },
      body: JSON.stringify({ listingId, note }),
    })
    if (!res.ok) throw new Error()
    return await res.json()
  } catch {
    return { failed: true }
  }
}

// Several can be picked
function Pills({ label, options, value, onChange }) {
  return (
    <fieldset className="pick-pills">
      <legend className="form-label">{label}</legend>
      {options.map(o => <button key={o} type="button" aria-pressed={value.includes(o)} onClick={() => onChange(value.includes(o) ? value.filter(v => v !== o) : options.filter(x => x === o || value.includes(x)))}>{o}</button>)}
    </fieldset>
  )
}

export default function ListingForm({ listing, onSave, onCancel }) {
  const { user, profile } = useAuth()
  const [title, setTitle] = useState(listing?.title || '')
  const [description, setDescription] = useState(listing?.description || '')
  const [price, setPrice] = useState(listing?.price ?? '')
  const [teamPrice, setTeamPrice] = useState(listing?.team_price ?? '')
  const [sport, setSport] = useState(listing?.sport || '')
  const [category, setCategory] = useState(listing?.category || '')
  const [file, setFile] = useState(null)
  const [thumbnail, setThumbnail] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [tellBuyers, setTellBuyers] = useState(true)
  const [updateNote, setUpdateNote] = useState('')
  const [facts, setFacts] = useState({ ages: [], inside: [], level: '', time: '', players: '', equipment: '', ...listing?.highlights })
  const setFact = (key, value) => setFacts(f => ({ ...f, [key]: value }))
  const [preview, setPreview] = useState(null) // null until something changes

  function validatePrice(val) {
    const num = parseFloat(val)
    if (isNaN(num)) return 'Please enter a valid price.'
    if (num > 0 && num < 3) return 'Paid listings must be at least $3.00. Set price to $0 to list for free.'
    return null
  }

  async function handleThumbnailChange(e) {
    const f = e.target.files[0]
    if (!f) return
    if (!f.type.startsWith('image/')) {
      setError('Thumbnail must be an image file.')
      e.target.value = ''
      return
    }
    if (f.size > THUMBNAIL_MAX_MB * 1024 * 1024) {
      setError(`Thumbnail must be under ${THUMBNAIL_MAX_MB}MB.`)
      e.target.value = ''
      return
    }
    setError(null)
    const compressed = await compressImage(f, { maxDimension: 800, quality: 0.82 })
    setThumbnail(compressed)
  }

  function handleFileChange(e) {
    const f = e.target.files[0]
    if (!f) return
    const ext = f.name.split('.').pop().toLowerCase()
    if (BLOCKED_EXTENSIONS.includes(ext)) {
      setError('That file type is not allowed for security reasons. Upload a document, PDF, image, video, or archive instead.')
      e.target.value = ''
      return
    }
    if (f.size > FILE_MAX_MB * 1024 * 1024) {
      setError(`File must be under ${FILE_MAX_MB}MB.`)
      e.target.value = ''
      return
    }
    setError(null)
    setFile(f)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)

    const priceError = validatePrice(price)
    if (priceError) { setError(priceError); return }
    if (teamPriceInvalid) { setError('The team license has to cost more than a single copy.'); return }

    setLoading(true)

    try {
      let file_url = listing?.file_url || ''
      let file_name = listing?.file_name || ''
      let thumbnail_url = listing?.thumbnail_url || null

      if (file) {
        const ext = file.name.split('.').pop()
        const path = `${user.id}/${Date.now()}.${ext}`
        const { error: uploadError } = await supabase.storage
          .from('listings-files')
          .upload(path, file)
        if (uploadError) throw uploadError
        file_url = path
        file_name = file.name
      }

      if (thumbnail) {
        const ext = thumbnail.name.split('.').pop()
        const path = `${user.id}/${Date.now()}.${ext}`
        const { error: thumbError } = await supabase.storage
          .from('listings-thumbnails')
          .upload(path, thumbnail, { cacheControl: '31536000' })
        if (thumbError) throw thumbError
        const { data: { publicUrl } } = supabase.storage
          .from('listings-thumbnails')
          .getPublicUrl(path)
        thumbnail_url = publicUrl
      }

      // A picture that fails to upload never stops the listing from saving
      let previews = preview ? [] : listing?.previews || []
      for (const [i, shot] of (preview?.previews || []).entries()) {
        if (typeof shot === 'string') { previews.push(shot); continue }
        const path = `${user.id}/preview-${Date.now()}-${i}.jpg`
        const { error: previewError } = await supabase.storage.from('listings-thumbnails').upload(path, shot.blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (previewError) { console.error('Could not save a preview:', previewError.message); continue }
        previews.push(supabase.storage.from('listings-thumbnails').getPublicUrl(path).data.publicUrl)
      }
      // A new file that isn't a PDF has no page count
      const pages = file ? preview?.pages : preview?.pages || facts.pages
      const highlights = Object.fromEntries(Object.entries({ ...facts, pages })
        .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
        .filter(([, value]) => Array.isArray(value) ? value.length : value))

      const payload = {
        seller_id: user.id,
        title,
        description,
        price: parseFloat(price) || 0,
        team_price: priceNum >= 3 && teamPrice !== '' ? parseFloat(teamPrice) : null,
        sport,
        category,
        file_url,
        file_name,
        thumbnail_url,
        highlights,
        previews,
        updated_at: new Date().toISOString()
      }

      if (listing?.id) {
        const { error: updateError } = await supabase
          .from('listings')
          .update(payload)
          .eq('id', listing.id)
        if (updateError) throw updateError
      } else {
        const { data: created, error: insertError } = await supabase
          .from('listings')
          .insert(payload)
          .select()
          .single()
        if (insertError) throw insertError
        onSave({ created })
        return
      }

      onSave({ update: file && tellBuyers ? await announceUpdate(listing.id, updateNote) : null })
      return
    } catch (err) {
      setError(err.message)
    }

    setLoading(false)
  }

  const priceNum = parseFloat(price)
  const priceInvalid = priceNum > 0 && priceNum < 3
  const teamPriceInvalid = priceNum >= 3 && teamPrice !== '' && !(parseFloat(teamPrice) > priceNum && parseFloat(teamPrice) <= 10000)
  const willBeHidden = priceNum >= 3 && !profile?.stripe_charges_enabled

  return (
    <div className="cpc-card" style={{ padding: '2rem', marginBottom: '2rem' }}>
      <div style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.3rem', textTransform: 'uppercase', marginBottom: '1.5rem' }}>
        {listing ? 'Edit Listing' : 'New Listing'}
      </div>
      <form onSubmit={handleSubmit}>
        <div className="listing-form-grid">

          <div style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Title *</label>
            <input className="form-input" value={title} onChange={e => setTitle(e.target.value.slice(0, TITLE_LIMIT))} maxLength={TITLE_LIMIT} placeholder="e.g. Motion Offense System for Youth Basketball" required />
            <p className="muted" style={{ fontSize: '.75rem', marginTop: '4px' }}>{title.length}/{TITLE_LIMIT}</p>
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Description *</label>
            <textarea className="form-input" value={description} onChange={e => setDescription(e.target.value.slice(0, DESCRIPTION_LIMIT))} maxLength={DESCRIPTION_LIMIT} placeholder="Describe what coaches get from this resource..." required rows={4} style={{ resize: 'vertical' }} />
            <p className="muted" style={{ fontSize: '.75rem', marginTop: '4px' }}>{description.length}/{DESCRIPTION_LIMIT}</p>
          </div>

          <div>
            <label className="form-label">Sport *</label>
            <select className="form-input" value={sport} onChange={e => setSport(e.target.value)} required>
              <option value="">Select a sport</option>
              {SPORTS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div>
            <label className="form-label">Category *</label>
            <select className="form-input" value={category} onChange={e => setCategory(e.target.value)} required>
              <option value="">Select a category</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="form-label">Price (USD)</label>
            <input
              className="form-input"
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={e => setPrice(e.target.value)}
              placeholder="0.00"
              required
              style={{ borderColor: priceInvalid ? '#b91c1c' : undefined }}
            />
            {priceInvalid ? (
              <p style={{ color: '#b91c1c', fontSize: '.78rem', marginTop: '4px' }}>
                Paid listings must be at least $3.00. Set to $0 to list for free.
              </p>
            ) : (
              <p style={{ color: 'var(--muted-on-cream)', fontSize: '.78rem', marginTop: '4px' }}>
                {priceNum >= 3
                  ? <><strong style={{ color: 'var(--navy)' }}>You'll earn ${sellerEarnings(priceNum).toFixed(2)}</strong> per sale after our 12% + $0.99 fee.</>
                  : 'Enter $0 for a free listing, or $3.00 minimum for paid.'}
              </p>
            )}
            {willBeHidden && (
              <p role="status" style={{ background: 'var(--yellow-dim)', border: '1.5px solid var(--navy)', borderRadius: '8px', padding: '.6rem .75rem', color: 'var(--navy)', fontSize: '.8rem', marginTop: '8px', lineHeight: 1.5 }}>
                <strong>This won't show on the marketplace until you connect Stripe.</strong> You can still save it now.
              </p>
            )}
          </div>

          {priceNum >= 3 && (
            <div>
              <label className="form-label" htmlFor="team-price">Team license price (optional)</label>
              <input id="team-price" className="form-input" type="number" min="0" step="0.01" value={teamPrice} onChange={e => setTeamPrice(e.target.value)} placeholder="Leave empty for none" />
              <p style={{ color: teamPriceInvalid ? '#b91c1c' : 'var(--muted-on-cream)', fontSize: '.78rem', marginTop: '4px', lineHeight: 1.5 }}>
                {teamPriceInvalid ? `It has to be more than $${priceNum.toFixed(2)}.`
                  : teamPrice !== '' ? <>You'll earn ${sellerEarnings(parseFloat(teamPrice)).toFixed(2)} per team license.</>
                  : 'Lets one buyer share the file with their whole coaching staff.'}
              </p>
            </div>
          )}

          <div>
            <label className="form-label">Thumbnail Image (optional)</label>
            <input className="form-input" type="file" accept="image/*" onChange={handleThumbnailChange} />
            <p className="muted" style={{ fontSize: '.75rem', marginTop: '4px' }}>Up to {THUMBNAIL_MAX_MB}MB</p>
          </div>

          <div style={{ gridColumn: '1 / -1' }}>
            <label className="form-label">Resource File * {listing && '(leave empty to keep current file)'}</label>
            <input className="form-input" type="file" onChange={handleFileChange} required={!listing} />
            <p className="muted" style={{ fontSize: '.75rem', marginTop: '4px' }}>Up to {FILE_MAX_MB}MB — documents, PDFs, images, videos, and archives only</p>
            {listing?.file_name && <p style={{ color: 'var(--muted-on-cream)', fontSize: '.8rem', marginTop: '4px' }}>Current: {listing.file_name}</p>}
            {listing && file && (
              <div className="update-box">
                <p>Everyone who bought this gets the new file for free.</p>
                <label className="found-toggle" style={{ margin: 0 }}><input type="checkbox" checked={tellBuyers} onChange={e => setTellBuyers(e.target.checked)} /> Tell past buyers</label>
                {tellBuyers && <input className="form-input" aria-label="What changed" value={updateNote} onChange={e => setUpdateNote(e.target.value)} maxLength={200} placeholder="What changed? (optional)" />}
              </div>
            )}
          </div>

          <PreviewPicker file={file} listing={listing} onChange={setPreview} />

          <div className="listing-facts">
            <h3>Highlights <span className="muted">(optional, but listings with details are easier to buy)</span></h3>
            <Pills label="Ages" options={AGES} value={facts.ages} onChange={v => setFact('ages', v)} />
            <Pills label="What's inside" options={INSIDE} value={facts.inside} onChange={v => setFact('inside', v)} />
            <div className="fact-fields">
              <label className="form-label">Skill level
                <select className="form-input" value={facts.level} onChange={e => setFact('level', e.target.value)}><option value="">Not set</option>{LEVELS.map(l => <option key={l}>{l}</option>)}</select>
              </label>
              {[['time', 'Time to run', '60 minutes, or 8 weeks'], ['players', 'Players', '8 to 15'], ['equipment', 'Equipment', '2 hoops, cones, a ball each']].map(([key, label, example]) => (
                <label key={key} className="form-label">{label}
                  <input className="form-input" value={facts[key]} maxLength={60} placeholder={'e.g. ' + example} onChange={e => setFact(key, e.target.value)} />
                </label>
              ))}
            </div>
          </div>

        </div>

        {error && <p className="auth-error">{error}</p>}

        <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
          <button type="submit" className="btn btn-green" disabled={loading || preview?.busy || priceInvalid || teamPriceInvalid}>
            {preview?.busy ? 'Making Preview...' : loading ? 'Saving...' : listing ? 'Save Changes →' : 'Publish Listing →'}
          </button>
          <button type="button" className="btn btn-ghost-dark" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>
  )
}