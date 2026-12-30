import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { touchVisit } from '../lib/track'
import { noteVisit } from '../lib/visitor'

// Starts or continues a visit on every page change. See lib/track.js.
export default function Analytics() {
  const { pathname } = useLocation()
  useEffect(() => { noteVisit(); touchVisit() }, [pathname])
  return null
}
