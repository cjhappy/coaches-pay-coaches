import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { sellerEarnings } from '../lib/buyable'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/imageCompress'
import { SPORTS, CATEGORIES } from '../lib/catalog'
import { AGES, LEVELS, INSIDE } from '../lib/highlights'
import { titleFromFile, guessCategory, starterDescription, readPrice, plainError } from '../lib/listingHelp'
import PreviewPicker from './PreviewPicker'
import { ListingPlaceholder } from './BrandMarks'

const TITLE_LIMIT = 100
const DESCRIPTION_LIMIT = 1000
const PICTURE_MAX_MB = 30 // it's shrunk before it's uploaded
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
      <legend className="post-label">{label}</legend>
      {options.map(o => <button key={o} type="button" aria-pressed={value.includes(o)} onClick={() => onChange(value.includes(o) ? value.filter(v => v !== o) : options.filter(x => x === o || value.includes(x)))}>{o}</button>)}
    </fieldset>
  )
}

// What's been typed for a new listing, kept on this device until it's posted
const draftKey = id => 'cpc-draft-' + id
function readDraft(id) {
  try { return JSON.parse(localStorage.getItem(draftKey(id))) } catch { return null }
}
function writeDraft(id, draft) {
  try { draft ? localStorage.setItem(draftKey(id), JSON.stringify(draft)) : localStorage.removeItem(draftKey(id)) } catch { /* storage is off */ }
}

const STEPS = ['Your file', 'The basics', 'Tell coaches about it', 'Set a price', 'Check it and post']
const EMPTY_FACTS = { ages: [], inside: [], level: '', time: '', players: '', equipment: '' }
const QUICK_PRICES = [3, 5, 10, 15, 25]
const mb = size => size < 1024 * 1024 ? Math.max(1, Math.round(size / 1024)) + ' KB' : (size / 1024 / 1024).toFixed(1) + ' MB'

// A new listing is one small step at a time. Editing shows everything at once.
export default function ListingForm({ listing, listings = [], onSave, onCancel }) {
  const { user, profile } = useAuth()
  const isNew = !listing
  const [draft, setDraft] = useState(() => isNew ? readDraft(user.id) : null)
  const first = listing || draft || {}
  const [step, setStep] = useState(0)
  const [title, setTitle] = useState(first.title || '')
  const [description, setDescription] = useState(first.description || '')
  const [price, setPrice] = useState(first.price == null ? '' : String(first.price))
  const [teamPrice, setTeamPrice] = useState(first.team_price == null ? '' : String(first.team_price))
  // Most coaches stick to one sport, so start from the last one they used
  const [sport, setSport] = useState(first.sport || (isNew && listings[0]?.sport) || '')
  const [category, setCategory] = useState(first.category || '')
  const [file, setFile] = useState(null)
  const [photos, setPhotos] = useState([]) // when the file is made from photos
  const [makingFile, setMakingFile] = useState(false)
  const [cover, setCover] = useState(null) // { file, url }
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null) // { field, text }
  const [tellBuyers, setTellBuyers] = useState(true)
  const [updateNote, setUpdateNote] = useState('')
  const [facts, setFacts] = useState({ ...EMPTY_FACTS, ...(listing?.highlights || draft?.facts) })
  const setFact = (key, value) => setFacts(f => ({ ...f, [key]: value }))
  const [preview, setPreview] = useState(null) // null until something changes
  const heading = useRef(null)
  const errorBox = useRef(null)
  const moved = useRef(false)
  const uploaded = useRef(new Map()) // files that already went up, so trying again is quick
  const guessed = useRef({})

  const typed = !!(title || description || price || category || facts.ages.length || facts.inside.length)
  useEffect(() => {
    if (isNew && typed) writeDraft(user.id, { title, description, price, team_price: teamPrice, sport, category, facts })
  }, [title, description, price, teamPrice, sport, category, facts])

  // Each step starts at the top, with its heading read out
  useEffect(() => {
    if (!moved.current) return
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [step])
  // A warning goes away once they change something
  useEffect(() => { setError(null) }, [title, description, price, teamPrice, sport, category])
  // Closing the page now would lose the upload
  useEffect(() => {
    if (!loading) return
    const warn = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [loading])
  useEffect(() => { if (error) errorBox.current?.scrollIntoView({ block: 'center' }) }, [error])

  const priceNum = readPrice(price)
  const teamNum = readPrice(teamPrice)
  const hasTeam = priceNum >= 3 && teamPrice.trim() !== ''
  const pages = file ? preview?.pages : preview?.pages || facts.pages
  const previewShot = preview?.previews?.[0]

  function goTo(next) {
    moved.current = true
    setError(null)
    setStep(next)
  }

  // ---- Files ----
  function takeFile(f) {
    const ext = f.name.split('.').pop().toLowerCase()
    if (BLOCKED_EXTENSIONS.includes(ext)) { setError({ field: 'file', text: "We can't take that kind of file. A PDF works best. Word, PowerPoint, pictures and videos work too." }); return false }
    if (f.size > FILE_MAX_MB * 1024 * 1024) { setError({ field: 'file', text: `That file is ${mb(f.size)}. The most we can take is ${FILE_MAX_MB} MB.` }); return false }
    if (!f.size) { setError({ field: 'file', text: 'That file is empty. Please pick another one.' }); return false }
    setError(null)
    setFile(f)
    if (isNew) {
      // Only fill what's empty or what we filled in ourselves last time
      const name = titleFromFile(f.name)
      if (!title || title === guessed.current.title) setTitle(name)
      const kind = guessCategory(name)
      if (!category || category === guessed.current.category) setCategory(kind)
      guessed.current = { title: name, category: kind }
    }
    return true
  }

  function handleFile(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (f && takeFile(f)) setPhotos([])
  }

  async function handlePhotos(e) {
    const added = [...e.target.files]
    e.target.value = ''
    if (!added.length) return
    setError(null)
    setMakingFile(true)
    try {
      const all = [...photos, ...added]
      const { photosToPdf } = await import('../lib/photosToPdf')
      const pdf = await photosToPdf(all, (title.trim() || 'Photos').replace(/[^\p{L}\p{N} ]+/gu, '').slice(0, 60) + '.pdf')
      if (takeFile(pdf)) setPhotos(all)
    } catch (err) {
      console.error('Could not make a PDF:', err?.message)
      setError({ field: 'file', text: "We couldn't read one of those photos. Please try taking it again." })
    }
    setMakingFile(false)
  }

  async function handleCover(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { setError({ field: 'cover', text: 'Please pick a picture for the cover.' }); return }
    if (f.size > PICTURE_MAX_MB * 1024 * 1024) { setError({ field: 'cover', text: 'That picture is too big. Please pick a smaller one.' }); return }
    setError(null)
    const small = await compressImage(f, { maxDimension: 800, quality: 0.82 })
    setCover({ file: small, url: URL.createObjectURL(small) })
  }

  // ---- Checking ----
  // The first thing missing on a step, said the way a person would say it
  function problem(n) {
    if (n === 0 && !file && isNew) return { field: 'file', text: 'Pick the file you want to share first.' }
    if (n === 1) {
      if (!title.trim()) return { field: 'title', text: 'Give it a name so coaches know what it is.' }
      if (!sport) return { field: 'sport', text: 'Pick a sport.' }
      if (!category) return { field: 'category', text: 'Pick what kind of resource it is.' }
    }
    if (n === 2 && !description.trim()) return { field: 'description', text: 'Write a sentence or two about it, or tap "Start it for me."' }
    if (n === 3) {
      if (price.trim() === '') return { field: 'price', text: 'Pick a price, or choose Free.' }
      if (isNaN(priceNum)) return { field: 'price', text: 'Type the price as a number, like 10 or 7.50.' }
      if (priceNum > 0 && priceNum < 3) return { field: 'price', text: 'The lowest price is $3. You can also make it free.' }
      if (priceNum > 10000) return { field: 'price', text: 'That price is too high. Please check it.' }
      if (hasTeam && !(teamNum > priceNum && teamNum <= 10000)) return { field: 'team-price', text: `The staff price has to be more than $${priceNum.toFixed(2)}.` }
    }
    return null
  }

  function showProblem(found) {
    setError(found)
    setTimeout(() => {
      const field = document.getElementById('listing-' + found.field)
      field?.closest('details')?.setAttribute('open', '')
      field?.focus({ preventScroll: true })
    }, 0)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (loading) return
    if (isNew && step < 4) {
      const found = problem(step)
      if (found) showProblem(found)
      else goTo(step + 1)
      return
    }
    for (const n of [0, 1, 2, 3]) {
      const found = problem(n)
      if (!found) continue
      if (isNew) goTo(n)
      showProblem(found)
      return
    }
    save()
  }

  // ---- Saving ----
  async function upload(bucket, path, data, options) {
    if (uploaded.current.has(data)) return uploaded.current.get(data)
    const { error: failed } = await supabase.storage.from(bucket).upload(path, data, options)
    if (failed) throw failed
    uploaded.current.set(data, path)
    return path
  }
  const pictureUrl = path => supabase.storage.from('listings-thumbnails').getPublicUrl(path).data.publicUrl

  async function save() {
    setError(null)
    setLoading(true)
    try {
      let file_url = listing?.file_url || ''
      let file_name = listing?.file_name || ''
      let thumbnail_url = listing?.thumbnail_url || null

      if (file) {
        file_url = await upload('listings-files', `${user.id}/${Date.now()}.${file.name.split('.').pop()}`, file)
        // A file made from photos takes the listing's name
        file_name = photos.length ? (title.replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Photos') + '.pdf' : file.name
      }

      // A preview that fails to upload never stops the listing from saving
      let previews = preview ? [] : listing?.previews || []
      for (const [i, shot] of (preview?.previews || []).entries()) {
        if (typeof shot === 'string') { previews.push(shot); continue }
        try {
          previews.push(pictureUrl(await upload('listings-thumbnails', `${user.id}/preview-${Date.now()}-${i}.jpg`, shot.blob, { contentType: 'image/jpeg', cacheControl: '31536000' })))
        } catch (err) { console.error('Could not save a preview:', err.message) }
      }

      if (cover) thumbnail_url = pictureUrl(await upload('listings-thumbnails', `${user.id}/${Date.now()}.${cover.file.name.split('.').pop()}`, cover.file, { cacheControl: '31536000' }))
      // With no cover of its own, a new listing shows its preview instead of a blank card
      else if (isNew && previews.length) thumbnail_url = previews[0]

      // A new file that isn't a PDF has no page count
      const highlights = Object.fromEntries(Object.entries({ ...facts, pages })
        .map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value])
        .filter(([, value]) => Array.isArray(value) ? value.length : value))

      const payload = {
        seller_id: user.id,
        title: title.trim(),
        description: description.trim(),
        price: priceNum,
        team_price: hasTeam ? teamNum : null,
        sport,
        category,
        file_url,
        file_name,
        thumbnail_url,
        highlights,
        previews,
        updated_at: new Date().toISOString()
      }

      if (listing) {
        const { error: updateError } = await supabase.from('listings').update(payload).eq('id', listing.id)
        if (updateError) throw updateError
        onSave({ update: file && tellBuyers ? await announceUpdate(listing.id, updateNote) : null })
      } else {
        const { data: created, error: insertError } = await supabase.from('listings').insert(payload).select().single()
        if (insertError) throw insertError
        writeDraft(user.id, null)
        onSave({ created })
      }
    } catch (err) {
      console.error('Listing did not save:', err?.message)
      setError({ field: 'save', text: plainError(err) })
      setLoading(false)
    }
  }

  function startOver() {
    writeDraft(user.id, null)
    setDraft(null)
    guessed.current = {}
    setTitle(''); setDescription(''); setPrice(''); setTeamPrice(''); setCategory(''); setFacts(EMPTY_FACTS)
    setFile(null); setPhotos([]); setCover(null); setPreview(null); goTo(0)
  }

  // ---- Pieces ----
  const show = n => !isNew || step === n
  const wrong = field => error?.field === field ? { 'aria-invalid': true, 'aria-describedby': 'listing-error' } : {}
  const problemAt = field => error?.field === field
    ? <p ref={errorBox} id="listing-error" role="alert" className="form-problem">{error.text}</p> : null
  const shotUrl = typeof previewShot === 'string' ? previewShot : previewShot?.url
  const coverUrl = cover?.url || listing?.thumbnail_url || (isNew ? shotUrl : null)
  const moreCount = ['level', 'time', 'players', 'equipment'].filter(k => facts[k]).length
  const hidden = priceNum >= 3 && !profile?.stripe_charges_enabled

  return (
    <form className={'cpc-card post-form' + (isNew ? '' : ' editing')} onSubmit={handleSubmit} noValidate>
      <div className="post-top">
        <span>{isNew ? `Step ${step + 1} of ${STEPS.length}` : 'Edit listing'}</span>
        <button type="button" className="link-button" onClick={() => onCancel({ kept: isNew && typed })} disabled={loading}>{isNew ? 'Close' : 'Cancel'}</button>
      </div>
      {isNew && <div className="setup-bar" aria-hidden="true">{STEPS.map((s, i) => <span key={s} className={i <= step ? 'on' : ''} />)}</div>}
      <h2 ref={heading} tabIndex={-1}>{isNew ? STEPS[step] : listing.title}</h2>

      {isNew && step === 0 && draft && !file && (
        <p className="post-note" role="status">Welcome back. We kept what you typed{draft.title ? <> for <strong>{draft.title}</strong></> : ''}. Just pick your file again. <button type="button" className="link-button" onClick={startOver}>Start over</button></p>
      )}

      {show(0) && (
        <section>
          {!isNew && <h3>File</h3>}
          {(file || listing?.file_name) && (
            <div className="file-picked">
              <span aria-hidden="true">✓</span>
              <div><strong>{photos.length ? `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}, made into one PDF` : file?.name || listing.file_name}</strong>{file && !photos.length && <small>{mb(file.size)}</small>}</div>
            </div>
          )}
          <div className="file-choices">
            <label className={'btn ' + (file || !isNew ? 'btn-ghost-dark' : 'btn-green') + ' pick-button'}>
              {file || !isNew ? 'Pick a Different File' : 'Pick a File'}
              <input id="listing-file" type="file" className="sr-only" onChange={handleFile} {...wrong('file')} />
            </label>
            <label className="btn btn-ghost-dark pick-button">
              {makingFile ? 'Working on it...' : photos.length ? 'Add Another Photo' : 'Take Photos of Paper'}
              <input type="file" accept="image/*" multiple className="sr-only" onChange={handlePhotos} disabled={makingFile} />
            </label>
          </div>
          {problemAt('file')}
          {isNew && !file && <p className="post-hint">A PDF works best. Word, PowerPoint, pictures and videos are fine too. Only have it on paper? Take photos and we'll turn them into a PDF.</p>}
          {listing && file && (
            <div className="update-box">
              <p>Everyone who bought this gets the new file for free.</p>
              <label className="found-toggle" style={{ margin: 0 }}><input type="checkbox" checked={tellBuyers} onChange={e => setTellBuyers(e.target.checked)} /> Tell past buyers</label>
              {tellBuyers && <input className="form-input" aria-label="What changed" value={updateNote} onChange={e => setUpdateNote(e.target.value)} maxLength={200} placeholder="What changed? (optional)" />}
            </div>
          )}
        </section>
      )}

      {show(1) && (
        <section>
          {!isNew && <h3>The basics</h3>}
          <label className="post-label" htmlFor="listing-title">What is it called?</label>
          <input id="listing-title" className="form-input" value={title} onChange={e => setTitle(e.target.value)} maxLength={TITLE_LIMIT} placeholder="Motion Offense for Youth Basketball" autoComplete="off" {...wrong('title')} />
          {problemAt('title')}
          <div className="post-pair">
            <div>
              <label className="post-label" htmlFor="listing-sport">Sport</label>
              <select id="listing-sport" className="form-input" value={sport} onChange={e => setSport(e.target.value)} {...wrong('sport')}>
                <option value="">Pick one</option>
                {SPORTS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              {problemAt('sport')}
            </div>
            <div>
              <label className="post-label" htmlFor="listing-category">What kind of resource?</label>
              <select id="listing-category" className="form-input" value={category} onChange={e => setCategory(e.target.value)} {...wrong('category')}>
                <option value="">Pick one</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              {problemAt('category')}
            </div>
          </div>
        </section>
      )}

      {show(2) && (
        <section>
          {!isNew && <h3>About it</h3>}
          <p className="post-hint youth-hint">Lots of coaches here are new and coach young kids. Tap every age this works for, so they can find it.</p>
          <Pills label="Who is it for?" options={AGES} value={facts.ages} onChange={v => setFact('ages', v)} />
          <Pills label="What's inside?" options={INSIDE} value={facts.inside} onChange={v => setFact('inside', v)} />
          <label className="post-label" htmlFor="listing-description">Describe it in your own words</label>
          {!description.trim() && <button type="button" className="btn btn-ghost-dark start-it" onClick={() => { setError(null); setDescription(starterDescription({ sport, category, ages: facts.ages, inside: facts.inside, pages })) }}>Start It for Me</button>}
          <textarea id="listing-description" className="form-input" value={description} onChange={e => setDescription(e.target.value)} maxLength={DESCRIPTION_LIMIT} rows={5} placeholder="What does it help with? How do you use it with your team?" {...wrong('description')} />
          {description.length > DESCRIPTION_LIMIT - 150 && <p className="post-hint">{DESCRIPTION_LIMIT - description.length} letters left</p>}
          {problemAt('description')}
          <details className="post-more">
            <summary>Add more details (optional){moreCount > 0 && `: ${moreCount} added`}</summary>
            <div className="fact-fields">
              <label className="post-label">Skill level
                <select className="form-input" value={facts.level} onChange={e => setFact('level', e.target.value)}><option value="">Not set</option>{LEVELS.map(l => <option key={l}>{l}</option>)}</select>
              </label>
              {[['time', 'Time to run', '60 minutes'], ['players', 'Players', '8 to 15'], ['equipment', 'Equipment', '2 hoops and cones']].map(([key, label, example]) => (
                <label key={key} className="post-label">{label}
                  <input className="form-input" value={facts[key]} maxLength={60} placeholder={example} onChange={e => setFact(key, e.target.value)} />
                </label>
              ))}
            </div>
          </details>
        </section>
      )}

      {show(3) && (
        <section>
          {!isNew && <h3>Price</h3>}
          <div className="price-picks" role="group" aria-label="Quick prices">
            <button type="button" aria-pressed={priceNum === 0} onClick={() => { setPrice('0'); setError(null) }}>Free</button>
            {QUICK_PRICES.map(p => <button key={p} type="button" aria-pressed={priceNum === p} onClick={() => { setPrice(String(p)); setError(null) }}>${p}</button>)}
          </div>
          <label className="post-label" htmlFor="listing-price">Or type your own price</label>
          <div className="price-box"><span aria-hidden="true">$</span><input id="listing-price" className="form-input" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} placeholder="10" autoComplete="off" {...wrong('price')} /></div>
          {problemAt('price')}
          {priceNum >= 3 && priceNum <= 10000 && <p className="you-earn">You keep <strong>${sellerEarnings(priceNum).toFixed(2)}</strong> each time it sells. <small>We keep 12% plus $0.99.</small></p>}
          {priceNum === 0 && <p className="you-earn">Anyone can download it for free. It's a good way to get known.</p>}
          {priceNum >= 3 && (
            <details className="post-more" open={!isNew && hasTeam ? true : undefined}>
              <summary>Add a price for a whole coaching staff (optional)</summary>
              <label className="post-label" htmlFor="listing-team-price">Staff price</label>
              <div className="price-box"><span aria-hidden="true">$</span><input id="listing-team-price" className="form-input" inputMode="decimal" value={teamPrice} onChange={e => setTeamPrice(e.target.value)} autoComplete="off" {...wrong('team-price')} /></div>
              <p className="post-hint">{hasTeam && teamNum > priceNum ? `You keep $${sellerEarnings(teamNum).toFixed(2)} each time.` : 'One buyer can then share the file with their whole staff.'}</p>
              {problemAt('team-price')}
            </details>
          )}
        </section>
      )}

      {show(4) && (
        <section>
          {isNew && (
            <div className="check-card">
              {coverUrl ? <img src={coverUrl} alt="" /> : <ListingPlaceholder height={110} />}
              <div>
                <strong>{title}</strong>
                <span>{sport} · {category}</span>
                <b>{priceNum === 0 ? 'Free' : '$' + (priceNum || 0).toFixed(2)}</b>
              </div>
              <p>{description}</p>
              <div className="check-edit">{[['Name', 1], ['Description', 2], ['Price', 3], ['File', 0]].map(([label, n]) => <button key={n} type="button" className="link-button" onClick={() => goTo(n)}>Change {label}</button>)}</div>
            </div>
          )}
          <div className="cover-row">
            {!isNew && coverUrl && <img src={coverUrl} alt="Current cover" />}
            <div>
              <h3>Cover picture <small>(optional)</small></h3>
              {isNew && !cover && coverUrl && <p className="post-hint">We used your preview. You can use your own picture instead.</p>}
              <label className="btn btn-ghost-dark pick-button small">{cover || listing?.thumbnail_url ? 'Change Cover' : 'Pick a Cover'}<input id="listing-cover" type="file" accept="image/*" className="sr-only" onChange={handleCover} /></label>
              {problemAt('cover')}
            </div>
          </div>
        </section>
      )}

      {/* Stays loaded on every step, so the preview is ready by the end */}
      <div hidden={!show(4)}><PreviewPicker file={file} listing={listing} onChange={setPreview} /></div>

      {show(4) && hidden && <p className="post-note bank-note">{isNew ? "To get paid, you'll connect a bank account next. Until then, only you can see this listing." : 'Connect your bank in My Store to show this to buyers.'}</p>}
      {show(4) && problemAt('save')}
      {loading && file && <p className="post-hint" role="status">Uploading your file. Keep this page open. Big files can take a few minutes.</p>}

      <div className="post-buttons">
        {isNew && step > 0 && <button type="button" className="btn btn-ghost-dark" onClick={() => goTo(step - 1)} disabled={loading}>Back</button>}
        {/* One thing to do at a time: nothing to go on to until there's a file */}
        {(!isNew || step > 0 || file) && <button type="submit" className="btn btn-green" disabled={loading || makingFile || (show(4) && preview?.busy)}>
          {isNew && step < 4 ? 'Next' : preview?.busy ? 'Making Preview...' : loading ? 'Saving...' : isNew ? (hidden ? 'Save My Listing' : 'Post My Listing') : 'Save Changes'}
        </button>}
      </div>
    </form>
  )
}
