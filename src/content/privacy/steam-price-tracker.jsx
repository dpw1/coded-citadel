export default function SteamPriceTrackerPrivacyContent() {
  return (
    <>
      <section>
        <p>
          This Privacy Policy explains how <strong>Steam Price Tracker</strong> (“the Tool,” “we,” “us”)
          handles information when you use the website tool at codedcitadel.com published by{' '}
          <strong>CodedCitadel</strong>.
        </p>
      </section>
      <section>
        <h2>1. Summary</h2>
        <ul>
          <li>We do not sell your data or use it for advertising.</li>
          <li>
            We store the email address you provide, the Steam game you chose to watch, your store
            region, and the price or discount target.
          </li>
          <li>
            We send a confirmation email, then at most one alert email when the condition is met,
            plus a manage-link email if you request it.
          </li>
          <li>The public site never talks to our database directly. Requests go through our API.</li>
        </ul>
      </section>
      <section>
        <h2>2. What we collect</h2>
        <p>
          Email address, Steam app id, country/currency for the price check, alert thresholds,
          confirmation tokens, and operational logs (for example whether a price check succeeded).
          If you subscribe, Stripe also receives the email and payment details you enter on Checkout.
          This site stores a billing device id and license grant in the browser only on the Steam
          Price Tracker pages. Cloudflare may see your IP for abuse control and Turnstile bot checks
          on the website form.
        </p>
      </section>
      <section>
        <h2>3. How we use it</h2>
        <p>
          To create and confirm your alert, poll public Steam store prices, email you when the
          condition matches, and let you manage or delete alerts. We do not share emails with Steam
          or advertisers.
        </p>
      </section>
      <section>
        <h2>4. Retention</h2>
        <p>
          Triggered alerts stay visible for a limited time so you can watch again. You can delete an
          alert or unsubscribe from everything via links in every email. Unsubscribing stops further
          mail.
        </p>
      </section>
      <section>
        <h2>5. Processors</h2>
        <p>
          Hosting and the API run on Cloudflare. Data is stored in a dedicated Supabase Postgres
          project. Email is sent through Resend. Paid plans are processed by Stripe. Steam price
          data is fetched from public Steam (and optionally IsThereAnyDeal) endpoints.
        </p>
      </section>
      <section>
        <h2>6. Contact</h2>
        <p>
          Questions: <a href="mailto:CodedCitadel@gmail.com">CodedCitadel@gmail.com</a>
        </p>
      </section>
    </>
  )
}
