export const metadata = {
  title: 'Refund Policy · IntentDesk',
  description: 'Find out how to request a billing review for duplicate charges or missing Pro access and how to cancel future renewals.',
  alternates: { canonical: '/refunds' },
}
export default function Page() {
  return <><h1>Refund Policy</h1>
    <h2>Request a review</h2>
    <p>If you were charged twice, could not access Pro after payment or have another billing issue, <a href="/contact">send a request</a> with your checkout email, order ID and what happened. Never include payment card details.</p>
    <p>Dodo Payments reviews refunds case by case under its <a href="https://dodopayments.com/legal/buyer-terms">Buyer Terms</a>. Approval is not guaranteed. Your rights under applicable law remain in effect.</p>
    <h2>Stop future renewals</h2>
    <p>Use the billing portal in <a href="/settings">Settings</a> to cancel. Cancellation alone does not request a refund.</p>
  </>
}
