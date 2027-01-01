// The look shared by every email we send. Emails are built from small pieces
// (p, button, rows...), and each piece makes both the designed version and a
// plain text one. The plain one helps emails stay out of spam.
//
// Email apps ignore most modern CSS, so this sticks to tables and inline
// styles on purpose. The headline is a picture (public/email) because email
// apps can't load our fonts; its alt text shows when pictures are blocked.
const SITE = 'https://coachespaycoaches.org'
const NAVY = '#0D3247', YELLOW = '#FDFB54', CREAM = '#D2D1C4', GRAY = '#46565F'
const FONT = "font-family:Archivo,'Helvetica Neue',Helvetica,Arial,sans-serif;"

const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const firstName = name => String(name || '').trim().split(/\s+/)[0] || 'Coach'

// **bold** is the only formatting inside text. Everything else is escaped.
const rich = text => esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
const plain = text => String(text ?? '').replace(/\*\*(.+?)\*\*/g, '$1')

const row = (html, text, gap = 20) => ({ html: `<tr><td style="padding:0 0 ${gap}px;${FONT}color:${NAVY};">${html}</td></tr>`, text })

const p = (text, gap) => row(`<p style="margin:0;font-size:17px;line-height:1.55;">${rich(text)}</p>`, plain(text), gap)
const small = (text, gap) => row(`<p style="margin:0;font-size:15px;line-height:1.55;color:${GRAY};">${rich(text)}</p>`, plain(text), gap)
const heading = text => row(`<h2 style="margin:0;font-size:19px;line-height:1.35;font-weight:800;">${esc(text)}</h2>`, String(text).toUpperCase(), 10)

// A sentence with one link in it
const linkLine = (before, label, url, after = '') => row(`<p style="margin:0;font-size:15px;line-height:1.55;color:${GRAY};">${esc(before)}<a href="${esc(url)}" style="color:${NAVY};font-weight:700;">${esc(label)}</a>${esc(after)}</p>`, `${before}${label}${after.replace(/\.$/, "")}: ${url}`)

const button = (label, url, gap = 24) => row(`<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${YELLOW}" style="background:${YELLOW};border:2px solid ${NAVY};border-radius:8px;"><a href="${esc(url)}" style="display:inline-block;padding:14px 30px;${FONT}font-size:17px;line-height:22px;font-weight:800;color:${NAVY};text-decoration:none;">${esc(label)}</a></td></tr></table>`, `${label}: ${url}`, gap)

// What someone wrote, kept apart from our own words
const quote = text => row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#F1F0E9" style="background:#F1F0E9;border-left:5px solid ${YELLOW};border-radius:4px;padding:16px 18px;${FONT}font-size:17px;line-height:1.55;color:${NAVY};white-space:pre-line;word-break:break-word;">${esc(text)}</td></tr></table>`, `"${text}"`, 24)

// [label, value, big?] lines, like a receipt
const rows = list => {
  const kept = list.filter(r => r && r[1] !== undefined && r[1] !== null && r[1] !== '')
  return row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:2px solid ${NAVY};">${kept.map(([label, value, big]) => `<tr><td valign="top" style="padding:12px 12px 12px 0;border-bottom:1px solid ${CREAM};${FONT}font-size:16px;line-height:1.4;color:${GRAY};white-space:nowrap;">${esc(label)}</td><td align="right" valign="top" style="padding:12px 0;border-bottom:1px solid ${CREAM};${FONT}font-size:${big ? 22 : 16}px;line-height:1.3;font-weight:${big ? 800 : 600};color:${NAVY};word-break:break-word;">${esc(value)}</td></tr>`).join('')}</table>`, kept.map(([label, value]) => `${label}: ${value}`).join('\n'), 26)
}

const steps = list => row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${list.map(([title, text], i) => `<tr><td width="52" valign="top" style="padding:0 0 18px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="34" height="34" align="center" valign="middle" bgcolor="${YELLOW}" style="width:34px;height:34px;background:${YELLOW};border:2px solid ${NAVY};border-radius:19px;${FONT}font-size:17px;line-height:34px;font-weight:800;color:${NAVY};">${i + 1}</td></tr></table></td><td valign="top" style="padding:4px 0 18px;${FONT}font-size:17px;line-height:1.5;color:${NAVY};"><strong>${esc(title)}</strong><br>${esc(text)}</td></tr>`).join('')}</table>`, list.map(([title, text], i) => `${i + 1}. ${title} ${text}`).join('\n'), 8)

// picture: a file in public/email. preview: the gray line inboxes show next to the subject.
function design({ picture, headline, preview, body, footer = [] }) {
  const blocks = body.flat(Infinity).filter(Boolean)
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(headline)}</title>
<style>@media (max-width:520px){.cpc-pad{padding-left:22px!important;padding-right:22px!important}.cpc-out{padding:0!important}}</style></head>
<body style="margin:0;padding:0;background:${CREAM};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preview)}${'&#8199;&#847; '.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${CREAM}" style="background:${CREAM};"><tr><td align="center" class="cpc-out" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td bgcolor="${NAVY}" style="background:${NAVY};"><a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/email/${picture}.png" width="600" alt="${esc(headline)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;background:${NAVY};${FONT}font-size:30px;line-height:1.3;font-weight:800;color:#FFFFFF;"></a></td></tr>
<tr><td class="cpc-pad" bgcolor="#FFFFFF" style="background:#FFFFFF;padding:32px 36px 14px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${blocks.map(b => b.html).join('')}</table></td></tr>
<tr><td class="cpc-pad" bgcolor="${NAVY}" style="background:${NAVY};padding:22px 36px;${FONT}font-size:14px;line-height:1.6;color:${CREAM};">${footer.map(f => `<p style="margin:0 0 8px;">${esc(f.text)}${f.url ? ` <a href="${esc(f.url)}" style="color:${YELLOW};">${esc(f.label)}</a>` : ''}</p>`).join('')}<p style="margin:0;"><strong style="color:#FFFFFF;">Learn. Share. Earn.</strong> &nbsp;<a href="${SITE}" style="color:${YELLOW};">coachespaycoaches.org</a></p></td></tr>
</table></td></tr></table></body></html>`
  const text = [headline, ...blocks.map(b => b.text), '--', ...footer.map(f => [f.text, f.label, f.url].filter(Boolean).join(' ')), `Coaches Pay Coaches\n${SITE}`].join('\n\n')
  return { html, text }
}

module.exports = { SITE, firstName, p, small, heading, linkLine, button, quote, rows, steps, design }
