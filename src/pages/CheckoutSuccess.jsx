import { Helmet } from 'react-helmet-async'
import { useState, useEffect } from 'react'
import { useSearchParams, useNavigate, Link } from 'react-router-dom'
import SiteNav from '../components/SiteNav'
import { DrawnTile } from '../components/BrandMarks'
import { openFile, requestFile } from '../lib/download'
import { authPath } from '../lib/authPath'

const linkStyle = { color: 'var(--navy)', fontWeight: 700, textDecoration: 'underline' }

// Where guests land after paying. The file is available right here, checked
// against Stripe, so a late or lost email never leaves them without it.
export default function CheckoutSuccess() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const sessionId = searchParams.get('session_id')
  const [order, setOrder] = useState(null)
  const [error, setError] = useState(null)
  const [opening, setOpening] = useState(false)

  useEffect(() => {
    if (!sessionId) return
    requestFile({ sessionId }).then(setOrder).catch(err => setError(err.message))
  }, [sessionId])

  // Links are short-lived, so a new one is made for each click
  async function handleDownload(index = 0) {
    setOpening(true)
    setError(null)
    try {
      await openFile(async () => (await requestFile({ sessionId })).files[index].url)
    } catch (err) {
      setError(err.message)
    }
    setOpening(false)
  }

  return (
    <div className="page-body cream-page">
      <Helmet><title>Thank You | Coaches Pay Coaches</title><meta name="robots" content="noindex" /></Helmet>
      <SiteNav active="marketplace" />
      <div style={{ padding: '4rem 5%', maxWidth: '560px', margin: '0 auto', textAlign: 'center' }}>
        <div className="cpc-card" style={{ padding: '3rem 2rem' }}>
          <DrawnTile mark={!sessionId || (error && !order) ? 'play' : 'check'} />
          <h1 style={{ fontFamily: 'var(--font-sub)', fontWeight: 900, fontSize: '1.6rem', textTransform: 'uppercase', color: 'var(--navy)', marginBottom: '1rem' }}>
            {!sessionId ? 'Nothing Here Yet' : error && !order ? 'Check Your Email' : 'Purchase Complete!'}
          </h1>
          {!sessionId ? (
            <p className="muted" style={{ fontSize: '.95rem', lineHeight: 1.7, marginBottom: '1.5rem' }}>
              This page confirms a checkout. Looking for something you bought? <Link to="/find-order" style={linkStyle}>Get your download link</Link>.
            </p>
          ) : (
            <>
              {order?.title && <p style={{ color: 'var(--navy)', fontWeight: 700, marginBottom: '1.25rem' }}>{order.title}</p>}
              {!order && !error && <p className="muted" role="status" style={{ marginBottom: '1.5rem' }}>Getting your file...</p>}
              {order?.files?.length > 1 && order.files.map((f, i) => (
                <button key={i} className="btn btn-green" style={{ width: '100%', justifyContent: 'space-between', textTransform: 'none', marginBottom: '.75rem' }} onClick={() => handleDownload(i)} disabled={opening}>
                  <span style={{ textAlign: 'left' }}>{f.title}</span><span>Download</span>
                </button>
              ))}
              {order && !(order.files?.length > 1) && (
                <button className="btn btn-green" style={{ width: '100%', justifyContent: 'center', marginBottom: '1.25rem' }} onClick={() => handleDownload()} disabled={opening}>
                  {opening ? 'Opening...' : 'Download Now'}
                </button>
              )}
              {error && <p role="alert" className="auth-error" style={{ marginBottom: '1.25rem' }}>{error}.</p>}
              <p className="muted" style={{ fontSize: '.9rem', lineHeight: 1.7, marginBottom: '1.25rem' }}>
                We're also emailing you a link that works for 30 days. If it doesn't arrive, <Link to="/find-order" style={linkStyle}>send it again</Link>.
              </p>
              <p className="muted" style={{ fontSize: '.85rem', lineHeight: 1.6, marginBottom: '2rem' }}>
                <Link to={authPath({ signup: true, next: '/purchases' })} style={linkStyle}>Create a free account</Link> with the same email to keep this in your library.
              </p>
            </>
          )}
          <button className="btn btn-ghost-dark" onClick={() => navigate('/marketplace')}>Browse the Marketplace →</button>
        </div>
      </div>
    </div>
  )
}
