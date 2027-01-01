// Questions and answers for the About page. Search engines get the same words.
import { sellerEarnings } from './buyable.js'

const money = n => '$' + n.toFixed(2)
export const FEE_EXAMPLES = [5, 10, 20].map(price => ({ price: money(price), keep: money(sellerEarnings(price)) }))

export const FAQ = [
  { group: 'Finding a plan', items: [
    ['I\'ve never coached before. Is this for me?', 'Yes. Plenty of youth coaches are parents who just said yes. Pick your sport and how old your kids are, and look for plans marked "For youth teams."'],
    ['What can I find here?', 'Practice plans, drills, playbooks, season plans, strength programs and more. Most are PDFs you can print or open on your phone at practice.'],
    ['How do I get what I bought?', 'Right after you pay, you can download it. It stays in your account under Bought. If you paid without an account, we email you the link. If you lose it, use "Lost Your Download?" at the bottom of any page.'],
    ['Can I get a refund?', 'All sales are final, because files can\'t be handed back. If you were charged twice, or the file is broken or isn\'t what the listing said, email us within 7 days and we\'ll look at it.'],
    ['What if I can\'t find what I need?', 'Post a request. Any coach can answer it with a plan that fits.'],
  ] },
  { group: 'Selling yours', items: [
    ['What does it cost?', `Nothing to join and nothing to post. When something sells, we keep 12% plus $0.99, and the rest is yours. On a $20 plan, you keep ${money(sellerEarnings(20))}. Free listings cost you nothing.`],
    ['How do I get paid?', 'You connect your bank account through Stripe, the company that handles our payments. Your share of each sale goes to your Stripe account, and Stripe sends it to your bank.'],
    ['What can I post?', 'Anything you made yourself that helps another coach. A PDF works, or take photos of your notes and we\'ll turn them into a file. Please don\'t post pages from a book or another coach\'s work.'],
    ['Does it have to look professional?', 'No. Clear beats fancy. If you could hand it to an assistant coach and they could run practice from it, it\'s ready.'],
    ['Do I still own what I post?', 'Yes. You can change it or take it down whenever you want. Coaches who already bought it keep their copy.'],
  ] },
  { group: 'Trust', items: [
    ['What does Verified mean?', 'We\'ve talked with that coach ourselves.'],
    ['What is an Original Coach?', 'One of the first 50 coaches to post something here. They keep the badge for good.'],
    ['How do I reach a real person?', 'Email cjhappy@coachespaycoaches.org or cgiordano@coachespaycoaches.org. CJ and Chris read those themselves.'],
  ] },
]
