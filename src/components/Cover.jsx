// A listing's picture, always shown whole. Whatever space is left around it
// is filled with a soft, blurred copy, so any shape looks right. A listing
// with no picture gets a cover made from its title and sport.
export default function Cover({ listing, big }) {
  const url = listing.thumbnail_url
  if (!url) return (
    <div className={'cover made' + (big ? ' big' : '')} aria-hidden="true">
      <div>
        <small>{listing.sport || 'Coaches Pay Coaches'}</small>
        <b className={listing.title?.length > 42 ? 'long' : undefined}>{listing.title}</b>
        <img src="/marks/play.svg" alt="" />
      </div>
    </div>
  )
  return (
    <div className={'cover' + (big ? ' big' : '')}>
      <span aria-hidden="true" style={{ backgroundImage: `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")` }} />
      <img src={url} alt={big ? listing.title : ''} loading={big ? 'eager' : 'lazy'} decoding="async" />
    </div>
  )
}
