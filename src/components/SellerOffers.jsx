import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { getBundles, money } from '../lib/bundles'
import { sellerEarnings } from '../lib/buyable'

const readable = error => error?.code === 'P0001' ? error.message
  : error?.code === '23505' ? 'You already have a code with that name.'
  : 'That did not save. Please try again.'
const siteUrl = 'https://coachespaycoaches.org'

function BundleForm({ bundle, listings, onDone, onCancel }) {
  const [title, setTitle] = useState(bundle?.title || '')
  const [description, setDescription] = useState(bundle?.description || '')
  const [price, setPrice] = useState(bundle?.price ?? '')
  const [picked, setPicked] = useState(bundle?.items.map(l => l.id) || [])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const total = listings.filter(l => picked.includes(l.id)).reduce((sum, l) => sum + Number(l.price), 0)
  const amount = Number(price)
  const priceOk = amount >= 3 && amount < total
  const toggle = id => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const { error } = await supabase.rpc('save_bundle', { p_id: bundle?.id || null, p_title: title, p_description: description, p_price: amount, p_listings: picked })
    setSaving(false)
    if (error) setError(readable(error))
    else onDone()
  }

  return (
    <form className="offer-form" onSubmit={handleSubmit}>
      <div>
        <label className="form-label" htmlFor="bundle-title">Bundle name</label>
        <input id="bundle-title" className="form-input" required minLength={3} maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="Complete Youth Season Pack" />
      </div>
      <fieldset className="pick-list">
        <legend className="form-label">Pick 2 to 10 listings</legend>
        {listings.map(l => (
          <label key={l.id}><input type="checkbox" checked={picked.includes(l.id)} disabled={!picked.includes(l.id) && picked.length >= 10} onChange={() => toggle(l.id)} /><span>{l.title}</span><span className="muted">{Number(l.price) === 0 ? 'Free' : money(l.price)}</span></label>
        ))}
      </fieldset>
      <div>
        <label className="form-label" htmlFor="bundle-price">Bundle price</label>
        <input id="bundle-price" className="form-input" style={{ maxWidth: '180px' }} type="number" min="3" step="0.01" required value={price} onChange={e => setPrice(e.target.value)} placeholder="0.00" />
        <p className="muted offer-hint">
          {picked.length < 2 ? 'Pick your listings first.' : !price ? `Separately these cost ${money(total)}. Charge less than that.`
            : priceOk ? `Buyers save ${money(total - amount)}. You'll earn ${money(sellerEarnings(amount))} per sale.`
            : `It has to be at least $3.00 and less than ${money(total)}.`}
        </p>
      </div>
      <div>
        <label className="form-label" htmlFor="bundle-details">Description (optional)</label>
        <textarea id="bundle-details" className="form-input" rows={2} maxLength={600} value={description} onChange={e => setDescription(e.target.value)} style={{ resize: 'vertical' }} />
      </div>
      {error && <p role="alert" className="auth-error">{error}</p>}
      <div style={{ display: 'flex', gap: '10px' }}>
        <button className="btn btn-green" disabled={saving || picked.length < 2 || !priceOk}>{saving ? 'Saving...' : bundle ? 'Save Bundle' : 'Create Bundle'}</button>
        <button type="button" className="btn btn-ghost-dark" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function CodeForm({ listings, onDone, onCancel }) {
  const { user } = useAuth()
  const [form, setForm] = useState({ code: '', percent: '20', listing: '', uses: '', ends: '' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }))

  const covered = listings.filter(l => Number(l.price) > 0 && (!form.listing || l.id === form.listing))
  const reduced = l => Number(l.price) * (100 - Number(form.percent)) / 100
  const tooCheap = covered.filter(l => reduced(l) < 3)

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    const { error } = await supabase.from('discount_codes').insert({
      seller_id: user.id, code: form.code, percent_off: Number(form.percent), listing_id: form.listing || null,
      max_uses: form.uses ? Number(form.uses) : null,
      expires_at: form.ends ? new Date(form.ends + 'T23:59:59').toISOString() : null, // the end of that day, their time
    })
    setSaving(false)
    if (error) setError(readable(error))
    else onDone()
  }

  return (
    <form className="offer-form" onSubmit={handleSubmit}>
      <div className="form-pair">
        <div>
          <label className="form-label" htmlFor="code-name">Code</label>
          <input id="code-name" className="form-input" required pattern="[A-Z0-9]{3,20}" title="3 to 20 letters and numbers" maxLength={20} value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') }))} placeholder="SUMMER20" />
        </div>
        <div>
          <label className="form-label" htmlFor="code-percent">Percent off</label>
          <input id="code-percent" className="form-input" type="number" required min="5" max="90" step="1" value={form.percent} onChange={set('percent')} />
        </div>
        <div>
          <label className="form-label" htmlFor="code-listing">Works on</label>
          <select id="code-listing" className="form-input" value={form.listing} onChange={set('listing')}>
            <option value="">All my listings</option>
            {listings.filter(l => Number(l.price) > 0).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label" htmlFor="code-uses">Use limit (optional)</label>
          <input id="code-uses" className="form-input" type="number" min="1" max="10000" step="1" value={form.uses} onChange={set('uses')} placeholder="No limit" />
        </div>
        <div>
          <label className="form-label" htmlFor="code-ends">Last day (optional)</label>
          <input id="code-ends" className="form-input" type="date" min={new Date().toLocaleDateString('en-CA')} value={form.ends} onChange={set('ends')} />
        </div>
      </div>
      {tooCheap.length > 0 && Number(form.percent) >= 5 && (
        <p className="offer-hint" style={{ color: '#8a5a09', fontWeight: 600 }}>
          {tooCheap.length === covered.length ? 'This code would bring every price under $3.00, so it would not work. Use a smaller discount.' : `It won't work on ${tooCheap.map(l => l.title).join(', ')}, because the price would drop under $3.00.`}
        </p>
      )}
      {error && <p role="alert" className="auth-error">{error}</p>}
      <div style={{ display: 'flex', gap: '10px' }}>
        <button className="btn btn-green" disabled={saving || !covered.length || tooCheap.length === covered.length}>{saving ? 'Saving...' : 'Create Code'}</button>
        <button type="button" className="btn btn-ghost-dark" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  )
}

function CopyLink({ url, label = 'Copy link' }) {
  const [copied, setCopied] = useState(false)
  return <button type="button" className="link-button" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { prompt('Copy this link', url) } }}>{copied ? 'Copied' : label}</button>
}

function codeState(code, uses) {
  if (!code.active) return 'Off'
  if (code.expires_at && new Date(code.expires_at) <= new Date()) return 'Expired'
  if (code.max_uses && uses >= code.max_uses) return 'Used up'
  return null
}

// The seller's bundles and discount codes
export default function SellerOffers({ listings, sales, canSell }) {
  const { user } = useAuth()
  const [bundles, setBundles] = useState(null)
  const [codes, setCodes] = useState(null)
  const [bundleForm, setBundleForm] = useState(null) // 'new' or a bundle
  const [codeForm, setCodeForm] = useState(false)
  const [error, setError] = useState(null)

  const loadBundles = () => getBundles({ sellerId: user.id }).then(setBundles).catch(() => setError("Couldn't load your bundles. Refresh the page to try again."))
  const loadCodes = () => supabase.from('discount_codes').select('*').order('created_at', { ascending: false })
    .then(({ data, error }) => error ? setError("Couldn't load your codes. Refresh the page to try again.") : setCodes(data))
  useEffect(() => { loadBundles(); loadCodes() }, [])

  async function run(action, reload) {
    setError(null)
    const { error } = await action
    if (error) setError(readable(error))
    else reload()
  }
  const usesOf = code => sales.filter(s => s.discount_code_id === code.id).length
  const titleOf = id => listings.find(l => l.id === id)?.title || 'one listing'
  const hasPaid = listings.some(l => Number(l.price) > 0)

  return (
    <div className="offers">
      {!canSell && <p className="request-note"><strong>Connect your bank first.</strong> Bundles and codes only work once you can take payments.</p>}
      {error && <p role="alert" className="auth-error">{error}</p>}

      <section className="cpc-card">
        <div className="offer-head">
          <div><h2 className="shelf-title">Bundles</h2><p className="muted">Sell several listings together for one lower price.</p></div>
          {!bundleForm && listings.length >= 2 && hasPaid && <button className="btn btn-green" onClick={() => setBundleForm('new')}>New Bundle</button>}
        </div>
        {bundleForm && <BundleForm key={bundleForm.id || 'new'} bundle={bundleForm === 'new' ? null : bundleForm} listings={listings} onDone={() => { setBundleForm(null); loadBundles() }} onCancel={() => setBundleForm(null)} />}
        {bundles?.length === 0 && !bundleForm && <p className="muted offer-hint">{listings.length >= 2 && hasPaid ? 'No bundles yet.' : 'You need at least two listings, and one of them paid, to make a bundle.'}</p>}
        {bundles?.map(b => (
          <div key={b.id} className="offer-row">
            <div>
              <Link className="text-link" to={'/bundle/' + b.id}>{b.title}</Link>
              <p className="muted">{b.items.length} listings, {money(b.price)}{b.saves > 0 && `, saves ${money(b.saves)}`}</p>
              {canSell && !b.forSale && <p style={{ color: '#8a5a09', fontWeight: 600 }}>Hidden. {b.items.length < 2 ? 'It needs at least two listings.' : 'It no longer costs less than buying separately.'}</p>}
            </div>
            <div className="offer-actions">
              {b.forSale && <CopyLink url={`${siteUrl}/bundle/${b.id}`} />}
              <button className="link-button" onClick={() => setBundleForm(b)}>Edit</button>
              <button className="link-button danger" onClick={() => confirm('Delete this bundle? Your listings stay, and past buyers keep their files.') && run(supabase.from('bundles').delete().eq('id', b.id), loadBundles)}>Delete</button>
            </div>
          </div>
        ))}
      </section>

      <section className="cpc-card">
        <div className="offer-head">
          <div><h2 className="shelf-title">Discount codes</h2><p className="muted">Buyers type the code before they pay. You cover the discount.</p></div>
          {!codeForm && hasPaid && <button className="btn btn-green" onClick={() => setCodeForm(true)}>New Code</button>}
        </div>
        {codeForm && <CodeForm listings={listings} onDone={() => { setCodeForm(false); loadCodes() }} onCancel={() => setCodeForm(false)} />}
        {codes?.length === 0 && !codeForm && <p className="muted offer-hint">{hasPaid ? 'No codes yet.' : 'You need a paid listing to make a code.'}</p>}
        {codes?.map(c => {
          const uses = usesOf(c), state = codeState(c, uses)
          return (
            <div key={c.id} className="offer-row">
              <div>
                <strong className="code-name">{c.code}</strong> {state && <span className="tag">{state}</span>}
                <p className="muted">
                  {c.percent_off}% off {c.listing_id ? titleOf(c.listing_id) : 'all your listings'}. Used {uses}{c.max_uses ? ` of ${c.max_uses}` : ''} {uses === 1 && !c.max_uses ? 'time' : 'times'}{c.expires_at ? `. Ends ${new Date(c.expires_at).toLocaleDateString()}` : ''}.
                </p>
              </div>
              <div className="offer-actions">
                <button className="link-button" onClick={() => run(supabase.from('discount_codes').update({ active: !c.active }).eq('id', c.id), loadCodes)}>{c.active ? 'Turn off' : 'Turn on'}</button>
                <button className="link-button danger" onClick={() => confirm(`Delete ${c.code}?`) && run(supabase.from('discount_codes').delete().eq('id', c.id), loadCodes)}>Delete</button>
              </div>
            </div>
          )
        })}
        <p className="muted offer-hint">Codes don't work on bundles.</p>
      </section>
    </div>
  )
}
