// A listing's picture, always shown whole. Whatever space is left around it
// is filled with a soft, blurred copy, so any shape looks right.
export default function Cover({ listing, big }) {
  const url = listing.thumbnail_url
  return (
    <div className={'cover' + (big ? ' big' : '') + (url ? '' : ' none')}>
      {url && <span aria-hidden="true" style={{ backgroundImage: `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")` }} />}
      <img src={url || '/cpc-icon-play.svg'} alt={big && url ? listing.title : ''} loading={big ? 'eager' : 'lazy'} decoding="async" />
    </div>
  )
}
