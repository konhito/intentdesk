export const metadata = {
  title: 'Privacy Policy · IntentDesk',
  description: 'Learn how IntentDesk stores workspace data, processes public posts and uses third-party services, and how to control your information.',
  alternates: { canonical: '/privacy' },
}
export default function Page() {
  return <><h1>Privacy Policy</h1>
    <h2>What we store</h2>
    <p>We use your account name, email, sign-in records and session cookies to keep your account accessible. Your browser stores workspace data locally. Signed-in workspaces also save searches, product details, public posts, notes and feedback on our servers.</p>
    <h2>How we use it</h2>
    <p>We use your search terms to query sources you select. AI analysis may send product information and public posts to OpenRouter and its model providers. Keep private customer data out of searches and prompts.</p>
    <p>Vercel hosts the app, Neon stores data, Resend delivers email and Dodo Payments processes billing. Google and GitHub handle sign-in when selected. Optional alerts send matches to your chosen channels.</p>
    <h2>Control your data</h2>
    <p>We record the dates your account opens the workspace to measure return visits. We store support messages and reply addresses to handle requests. Turn off digests in Monitor. For access, correction or deletion, <a href="/contact">contact us</a> from your account email. We may need to retain billing or security records.</p>
  </>
}
