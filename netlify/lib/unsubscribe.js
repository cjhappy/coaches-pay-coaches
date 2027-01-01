const crypto = require('crypto')
const { SITE_URL } = require('./email')

// Signed so the link works without logging in, but only for that person
const sign = (userId, kind) =>
  crypto.createHmac('sha256', process.env.INTERNAL_FUNCTION_SECRET).update(`unsubscribe:${userId}:${kind}`).digest('hex')

const KINDS = { message_emails: 'message emails', comment_emails: 'comment emails', update_emails: 'emails about new versions', weekly_recap: 'the weekly recap', news_emails: 'news from CPC', list: 'news from CPC' }

function unsubscribeUrl(userId, kind) {
  return `${SITE_URL}/.netlify/functions/unsubscribe?u=${userId}&k=${kind}&t=${sign(userId, kind)}`
}

function isValid(userId, kind, token) {
  if (!KINDS[kind] || !/^[0-9a-f]{64}$/.test(token || '')) return false
  return crypto.timingSafeEqual(Buffer.from(sign(userId, kind), 'hex'), Buffer.from(token, 'hex'))
}

// For people without an account: proves the address is theirs
const confirmUrl = listId => `${SITE_URL}/.netlify/functions/confirm-list?u=${listId}&t=${sign(listId, 'confirm_list')}`
const isConfirm = (listId, token) => /^[0-9a-f]{64}$/.test(token || '') && crypto.timingSafeEqual(Buffer.from(sign(listId, 'confirm_list'), 'hex'), Buffer.from(token, 'hex'))

module.exports = { confirmUrl, isConfirm, KINDS, unsubscribeUrl, isValid }
