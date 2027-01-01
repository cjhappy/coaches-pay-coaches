// The navy top of Browse and Coaches: what this page is, and a search box
// that stands out
export default function PageTop({ title, text, search, onSearch, label, placeholder, children }) {
  return (
    <header className="page-top">
      <h1>{title}</h1>
      <p>{text}</p>
      {children}
      {onSearch && <div className="nav-search" role="search" aria-label={label}>
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input type="search" aria-label={label} placeholder={placeholder} value={search} onChange={e => onSearch(e.target.value)} />
      </div>}
    </header>
  )
}
