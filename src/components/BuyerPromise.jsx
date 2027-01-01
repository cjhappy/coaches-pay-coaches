// What a buyer wants to know right before paying. This only repeats what the
// refund policy already says, so change both together.
export default function BuyerPromise() {
  return (
    <ul className="buyer-promise">
      <li><strong>Get it right away.</strong> Download it now. We email you a link too.</li>
      <li><strong>Pay safely.</strong> Stripe handles your card. We never see it.</li>
      <li><strong>File broken, or not what it said?</strong> Email us within 7 days and <a className="text-link" href="/refunds" target="_blank" rel="noopener noreferrer">we'll look into it</a>.</li>
    </ul>
  )
}
