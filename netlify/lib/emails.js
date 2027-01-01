const { SITE, firstName, p, small, heading, linkLine, button, quote, rows, steps, design } = require('./emailDesign')

const money = amount => '$' + Number(amount).toFixed(2)
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`
const quantity = d => d.quantity > 1 ? `${d.listingTitle} (${d.quantity} copies)` : d.listingTitle
const HELP = { text: 'Stuck? Just reply to this email.' }
const NO_REPLY = { text: "Replies to this email don't reach the coach. Please reply on the site." }
const news = d => [{ text: 'You asked for news from CPC.', label: 'Stop these emails', url: d.unsubscribeUrl }, { text: `Coaches Pay Coaches, ${d.address}` }]
const stop = url => ({ text: "Don't want these?", label: 'Turn off these emails', url })

// Each takes the details and returns { subject, html, text }. `help` is true
// when a reply should come to us.
const EMAILS = {
  welcome: d => ({
    help: true,
    subject: 'Welcome to Coaches Pay Coaches',
    ...design({
      picture: 'welcome', headline: 'Welcome to the team', preview: "Here's how to get your first sale, in three steps.",
      body: [
        p(`Hi ${firstName(d.sellerName)}, we're glad you're here. Somewhere a coach needs the plan you already have.`),
        p("**First, turn on your account.** We sent you another email with a link to tap. Can't find it? Look in spam."),
        heading('Then do these three things'),
        steps([
          ['Post something.', 'Use a plan you already have. Simple ones help new youth coaches the most.'],
          ['Connect your bank.', 'Then buyers can see your paid listings, and you can get paid.'],
          ['Tell coaches.', 'Send your link to three coaches you know.'],
        ]),
        button('Post My First Resource', SITE + '/seller?new=1'),
        small('We attached our Getting Started Guide. It shows every step with pictures.'),
      ],
      footer: [HELP],
    }),
  }),

  sale: d => ({
    help: true,
    subject: `You made a sale: ${quantity(d)}`,
    ...design({
      picture: 'sale', headline: 'You made a sale', preview: `You earned ${money(d.amountSeller)}.`,
      body: [
        p(`Nice work, ${firstName(d.sellerName)}. Another coach just bought your resource.`),
        rows([['Resource', quantity(d)], ['They paid', money(d.amountTotal)], ['You earned', money(d.amountSeller), true]]),
        button('Open My Store', SITE + '/seller'),
        small('Stripe sends the money to your bank account.'),
      ],
      footer: [HELP],
    }),
  }),

  purchase: d => {
    const many = d.downloads
    return {
      help: true,
      subject: `Your file is ready: ${d.listingTitle}`,
      ...design({
        picture: 'purchase', headline: 'Your file is ready', preview: `Download ${d.listingTitle}.`,
        body: [
          p(`Thanks${d.buyerName ? ', ' + firstName(d.buyerName) : ''}! ${many ? 'Your files are' : 'Your file is'} ready to download.`),
          many ? many.map(f => [p(`**${f.title}**`, 10), button('Download', f.url)]) : button('Download My File', d.buyerDownloadUrl || SITE + '/purchases'),
          rows([['Resource', quantity(d)], ['You paid', money(d.amountTotal), true]]),
          d.isTeam && p('Your team license lets you share this with your whole coaching staff.'),
          d.isGuest && [
            small(`${many ? 'These links work' : 'This link works'} for 30 days, so save a copy.`, 8),
            linkLine('Lost it later? ', 'Get a new link', SITE + '/find-order'),
            linkLine('Want to keep everything in one place? ', 'Make a free account', SITE + '/auth', ' with this same email.'),
          ],
          !d.isGuest && small('You can also find it any time in My Library.'),
        ],
        footer: [HELP],
      }),
    }
  },

  downloads: d => ({
    help: true,
    subject: 'Your download links',
    ...design({
      picture: 'downloads', headline: 'Your downloads', preview: 'New links for everything you bought.',
      body: [
        p('Here are new links for everything you bought. They work for 30 days, so save a copy of each file.'),
        d.items.map(i => [p(`**${i.title}**`, 10), button('Download', i.url)]),
        small("Didn't ask for this? You can ignore it."),
      ],
      footer: [HELP],
    }),
  }),

  message: d => ({
    subject: `New message from ${d.senderName}`,
    stop: d.unsubscribeUrl,
    ...design({
      picture: 'message', headline: 'You got a message', preview: d.preview,
      body: [
        p(`**${d.senderName}** sent you a message${d.listingTitle ? ` about **${d.listingTitle}**` : ''}.`),
        quote(d.preview),
        button('Read and Reply', SITE + '/messages?convo=' + encodeURIComponent(d.conversationId)),
      ],
      footer: [NO_REPLY, stop(d.unsubscribeUrl)],
    }),
  }),

  comment: d => ({
    subject: `New comment on ${d.listingTitle}`,
    stop: d.unsubscribeUrl,
    ...design({
      picture: 'comment', headline: 'New comment', preview: d.commentText,
      body: [
        p(`**${d.commenterName || 'A coach'}** commented on **${d.listingTitle}**.`),
        quote(d.commentText),
        button('See It and Reply', SITE + '/listing/' + encodeURIComponent(d.listingId)),
      ],
      footer: [NO_REPLY, stop(d.unsubscribeUrl)],
    }),
  }),

  file_update: d => ({
    subject: `New version: ${d.listingTitle}`,
    stop: d.unsubscribeUrl,
    ...design({
      picture: 'update', headline: 'A newer version', preview: `${d.listingTitle} was updated. It's free for you.`,
      body: [
        p(`${d.sellerName} added a new version of **${d.listingTitle}**. You already bought it, so it's free for you.`),
        d.note && quote(d.note),
        button('Open My Library', SITE + '/purchases'),
      ],
      footer: [stop(d.unsubscribeUrl)],
    }),
  }),

  recap: d => {
    const stats = [
      d.is_seller && ['You earned', money(d.earnings), true],
      d.is_seller && ['Sales', d.sales],
      d.is_seller && ['Times your listings were viewed', d.views],
      (d.is_seller || d.followers > 0) && ['New followers', d.followers],
      d.reviews > 0 && ['New reviews', d.reviews],
      d.comments > 0 && ['New comments', d.comments],
    ].filter(Boolean)
    const quiet = !stats.length && !d.unread && !d.new_listings.length
    return {
      subject: d.sales > 0 ? `Your week: ${count(d.sales, 'sale', 'sales')}, ${money(d.earnings)} earned` : 'Your week on Coaches Pay Coaches',
      stop: d.unsubscribeUrl,
      ...design({
        picture: 'recap', headline: 'Your week', preview: d.sales > 0 ? `${count(d.sales, 'sale', 'sales')} and ${money(d.earnings)} earned.` : "Here's what happened this week.",
        body: [
          p(quiet ? `Hi ${firstName(d.name)}, it was a quiet week. Nothing new to report.` : `Hi ${firstName(d.name)}, here's your week.`),
          stats.length > 0 && rows(stats),
          d.top_listing && p(`Your most viewed listing was **${d.top_listing}**.`),
          d.unread > 0 && [p(`You have **${count(d.unread, 'unread message', 'unread messages')}**.`, 12), button('Read Messages', SITE + '/messages')],
          d.new_listings.length > 0 && [heading('New from coaches you follow'), d.new_listings.map(l => linkLine('', l.title, SITE + '/listing/' + encodeURIComponent(l.id), ` by ${l.coach}`))],
          button(d.is_seller ? 'Open My Store' : 'Open My Dashboard', SITE + (d.is_seller ? '/seller' : '/dashboard')),
        ],
        footer: [{ text: 'You turned on the weekly recap.' }, stop(d.unsubscribeUrl)],
      }),
    }
  },

  // Someone without an account asked for news. Nothing else is sent until they tap this.
  list_confirm: d => ({
    help: true,
    subject: 'Tap to confirm your email',
    ...design({
      picture: 'confirm', headline: 'Confirm your email', preview: 'One tap and you get new plans and CPC news.',
      body: [
        p('You asked for new plans and news from Coaches Pay Coaches. Tap the button so we know this address is yours.'),
        button('Yes, Send Me News', d.confirmUrl),
        small("Didn't ask for this? Ignore it, and you won't hear from us again."),
      ],
      footer: [HELP],
    }),
  }),

  // Follow-ups, only for people who asked for news
  find_plan: d => ({
    help: true, stop: d.unsubscribeUrl,
    subject: 'Need something for your next practice?',
    ...design({
      picture: 'plan', headline: 'Find your first plan', preview: 'Three quick ways to find one that fits your team.',
      body: [
        p(`Hi ${firstName(d.name)}, here are three quick ways to find a plan that fits your team.`),
        steps([
          ['Pick your sport.', 'Then tap how old your athletes are.'],
          ['Read what you get.', 'Every listing says what is in it. Some are free.'],
          ['Ask.', "Can't find it? Post a request, and any coach can answer."],
        ]),
        button('See the Plans', SITE + '/marketplace?' + new URLSearchParams({ ...(d.sport && { sport: d.sport }), utm_source: 'email-first-plan' })),
        linkLine('Or ', 'ask for a plan', SITE + '/requests?new=1&utm_source=email-first-plan', '.'),
      ],
      footer: [HELP, ...news(d)],
    }),
  }),

  first_post: d => {
    const open = d.spots_left > 0
    return {
      help: true, stop: d.unsubscribeUrl,
      subject: open ? `${count(d.spots_left, 'spot', 'spots')} left to be an Original Coach` : 'Post one plan you already have',
      ...design({
        picture: open ? 'original' : 'notes', headline: open ? 'Be an Original Coach' : 'Notes work too', preview: 'Post one plan you already have.',
        body: [
          p(`Hi ${firstName(d.name)}, somewhere a parent just got handed a whistle and has practice on Tuesday. The plan you already run is what they need.`),
          open && p(`**The first 50 coaches to post become Original Coaches.** You keep the badge for good. ${count(d.spots_left, 'spot is', 'spots are')} left.`),
          p('Pick one plan, upload it, and set a price or make it free. Photos of a handwritten one work too.'),
          button('Post My First Plan', SITE + '/seller?new=1&utm_source=email-first-post'),
          open && linkLine('', "See who's already in", SITE + '/original?utm_source=email-first-post'),
        ],
        footer: [HELP, ...news(d)],
      }),
    }
  },

  use_notes: d => ({
    help: true, stop: d.unsubscribeUrl,
    subject: 'Your handwritten plan counts',
    ...design({
      picture: 'notes', headline: 'Notes work too', preview: 'Take a few photos and we make the file.',
      body: [
        p(`Hi ${firstName(d.name)}, you don't need anything fancy to post on CPC.`),
        steps([
          ['Grab a practice plan you wrote by hand.', 'Any one that worked.'],
          ['Take photos of it.', 'Our form turns them into one PDF.'],
          ['Post it.', 'Free or paid, it helps a coach who has nothing.'],
        ]),
        button('Post My Notes', SITE + '/seller?new=1&utm_source=email-notes'),
        small('Stuck on something? Reply and tell us where. CJ and Chris read these.'),
      ],
      footer: [HELP, ...news(d)],
    }),
  }),

  // The next two also go to CJ and Chris
  order_alert: d => ({
    subject: d.test ? 'Test: order alerts are working' : `Order problem: ${d.listingTitle || 'a purchase'}`,
    ...design({
      picture: 'alert', headline: d.test ? 'Order alerts are working' : 'Check this order', preview: d.test ? 'This is only a test.' : 'A buyer may not have their file.',
      body: d.test ? [p("**This is only a test.** You'll get an email like this if a buyer pays and their order or download email fails.")] : [
        p("Someone paid, but finishing their order failed. Stripe keeps trying for up to three days. **Check with the buyer if they don't have their file.**"),
        rows([['Resource', d.listingTitle], ['Buyer', d.buyerEmail], ['Paid', d.amount], ['Problem', d.problem]]),
        d.paymentId && button('Open in Stripe', 'https://dashboard.stripe.com/payments/' + encodeURIComponent(d.paymentId)),
      ],
    }),
  }),

  dispute: d => ({
    help: !d.isAdmin,
    subject: `Payment disputed: ${d.listingTitle}`,
    ...design({
      picture: 'dispute', headline: 'Payment disputed', preview: `A buyer disputed ${money(d.amount)}.`,
      body: [
        p(d.isAdmin ? `A buyer asked their bank to take back a payment for one of **${d.sellerName}**'s listings.` : `A buyer asked their bank to take back a payment for your listing. Stripe may hold the money while the bank decides.`),
        rows([['Listing', d.listingTitle], ['Amount', money(d.amount), true], ['Reason given', (d.reason || 'not given').replace(/_/g, ' ')]]),
        p(d.isAdmin ? "**Answer this in Stripe soon.** There's a deadline, and it shows on the dispute." : "You don't need to do anything right now. If the buyer contacted you, reply to this email and tell us what they said."),
        d.isAdmin && button('Open Stripe Disputes', 'https://dashboard.stripe.com/disputes'),
      ],
      footer: d.isAdmin ? [] : [HELP],
    }),
  }),
}

module.exports = { EMAILS }
