// A small page in our colors, for links in emails that work without logging in
const page = (statusCode, title, body) => ({
  statusCode,
  headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  body: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>
<body style="margin:0;padding:48px 20px;background:#D2D1C4;color:#0D3247;font-family:Arial,sans-serif;">
<div style="max-width:440px;margin:0 auto;background:#fff;border:2px solid #0D3247;border-radius:12px;padding:32px;">
<img src="/cpc-logo-wide.svg" alt="Coaches Pay Coaches" width="220"><h1 style="font-size:22px;margin:24px 0 12px;">${title}</h1>${body}</div></body></html>`,
})

module.exports = { page }
