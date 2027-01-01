// Makes the emails Supabase sends (Authentication > Emails) from the same
// design as the rest. Run `node emails/supabase/build.js`, then paste each
// file into its template in Supabase. {{ .Something }} is filled in by Supabase.
const fs = require('fs')
const path = require('path')
const { p, small, button, rows, design } = require('../../netlify/lib/emailDesign')

const LINK = '{{ .ConfirmationURL }}'
const IGNORE = "Didn't ask for this? You can ignore it. Nothing will change."
const EXPIRES = "This link works once and doesn't last long. If it stops working, ask for a new one on the site."
const footer = [{ text: 'Stuck? Email', label: 'cjhappy@coachespaycoaches.org', url: 'mailto:cjhappy@coachespaycoaches.org' }]

const TEMPLATES = [
  ['Confirm sign up', 'Confirm your email to get started', { picture: 'confirm', headline: 'Confirm your email', preview: 'One tap and your account is ready.', body: [
    p("You're almost in. Tap the button to turn on your account."), button('Confirm My Email', LINK), small(EXPIRES, 12), small("Didn't sign up? You can ignore this email.") ] }],
  ['Reset password', 'Reset your password', { picture: 'reset', headline: 'Reset your password', preview: 'Tap the button to pick a new one.', body: [
    p('Tap the button to pick a new password.'), button('Pick a New Password', LINK), small(EXPIRES, 12), small("Didn't ask for this? You can ignore it. Your password stays the same.") ] }],
  ['Change email address', 'Confirm your new email', { picture: 'change', headline: 'Confirm new email', preview: 'Tap to finish changing your email.', body: [
    p('You asked to change the email on your account.'), rows([['From', '{{ .Email }}'], ['To', '{{ .NewEmail }}']]), button('Confirm the Change', LINK), small('We may send this to both addresses. If you got two emails, tap the button in each one.', 12), small(IGNORE) ] }],
  ['Magic link', 'Your log in link', { picture: 'login', headline: 'Your log in link', preview: 'Tap to log in.', body: [
    p('Tap the button to log in.'), button('Log In', LINK), small(EXPIRES, 12), small(IGNORE) ] }],
  ['Invite user', "You're invited to Coaches Pay Coaches", { picture: 'welcome', headline: 'Welcome to the team', preview: 'Tap to set up your account.', body: [
    p("You've been invited to Coaches Pay Coaches, where coaches share practice plans, drills and playbooks."), button('Set Up My Account', LINK), small("Weren't expecting this? You can ignore it.") ] }],
  ['Reauthentication', 'Your code: {{ .Token }}', { picture: 'code', headline: 'Your code', preview: 'Enter this on the site.', body: [
    p('Enter this code on the site to keep going.'), rows([['Your code', '{{ .Token }}', true]]), small("Never share this code. We won't ask you for it.", 12), small(IGNORE) ] }],
]

module.exports = TEMPLATES.map(([name, subject, parts]) => ({ name, subject, html: design({ ...parts, footer }).html }))

if (require.main === module) {
  for (const t of module.exports) fs.writeFileSync(path.join(__dirname, t.name + '.html'), t.html)
  console.log(module.exports.map(t => `${t.name}: ${t.subject}`).join('\n'))
}
