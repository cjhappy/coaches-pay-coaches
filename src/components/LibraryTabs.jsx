import { Link } from 'react-router-dom'

// What you bought and what you saved, side by side
export default function LibraryTabs({ on }) {
  return (
    <div className="store-tabs library-tabs" role="group" aria-label="My Library">
      <Link to="/purchases" aria-current={on === 'bought' ? 'page' : undefined}>Bought</Link>
      <Link to="/saved" aria-current={on === 'saved' ? 'page' : undefined}>Saved</Link>
    </div>
  )
}
