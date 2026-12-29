// Opens a file link that has to be fetched first. The tab is opened during
// the click itself, because Safari blocks tabs opened after a wait. If even
// that is blocked (some in-app browsers), the file opens in this tab.
export async function openFile(getUrl) {
  const tab = window.open('', '_blank')
  try {
    const url = await getUrl()
    if (tab && !tab.closed) {
      tab.opener = null
      tab.location.href = url
    } else {
      window.location.href = url
    }
  } catch (err) {
    tab?.close()
    throw err
  }
}

// body is { sessionId } for a paid checkout or { listingId } for a free listing
export async function requestFile(body) {
  const res = await fetch('/.netlify/functions/download', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Could not get the file')
  return data
}
