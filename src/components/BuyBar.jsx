import { useState, useEffect } from 'react'

// On phones the price box sits below the description, so this keeps the
// price and a way to buy on screen until that box is reached.
export default function BuyBar({ target, listing }) {
  const [hidden, setHidden] = useState(true)
  useEffect(() => {
    if (!target.current || !('IntersectionObserver' in window)) return
    const watch = new IntersectionObserver(([e]) => setHidden(e.isIntersecting || e.boundingClientRect.top < 0), { rootMargin: '0px 0px -130px 0px' })
    watch.observe(target.current)
    return () => watch.disconnect()
  }, [listing.id])
  if (hidden) return null
  const free = Number(listing.price) === 0
  return (
    <div className="buy-bar">
      <span><strong>{free ? 'Free' : '$' + Number(listing.price).toFixed(2)}</strong><small>{free ? 'No account needed' : 'Instant download'}</small></span>
      <button type="button" className="btn btn-green" onClick={() => target.current.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{free ? 'Get It Free' : 'Buy Now'}</button>
    </div>
  )
}
