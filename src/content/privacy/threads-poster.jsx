export default function ThreadsPosterPrivacyContent() {
  return (
    <>
      <section>
        <p>
          This Privacy Policy explains how <strong>Threads Schedule</strong> (“the Extension”, “we”, “us”,
          or “our”) handles information when you install and use it in Chrome.
        </p>
        <p>
          By installing or using the Extension, you agree to this Privacy Policy. If you do not agree,
          please uninstall the Extension.
        </p>
      </section>

      <section>
        <h2>1. Overview</h2>
        <p>
          Threads Schedule helps you plan and publish content on Threads by setting a posting cadence,
          viewing a calendar, bulk-scheduling posts, and syncing with Threads&apos; native scheduled drafts.
          The Extension runs only on <strong>threads.com</strong> and <strong>threads.net</strong>. We do
          not operate a developer backend, account system, analytics service, or advertising network for
          this Extension.
        </p>
      </section>

      <section>
        <h2>2. Information we do not collect</h2>
        <p>We do not intentionally collect, transmit to our servers, sell, or rent:</p>
        <ul>
          <li>Your name, email address, postal address, or phone number</li>
          <li>Your Threads or Instagram password or separate developer login</li>
          <li>Payment or financial information</li>
          <li>Your general browsing history outside Threads</li>
          <li>
            A copy of your scheduled posts, cadence, or calendar data on developer-hosted servers (we do
            not receive these)
          </li>
        </ul>
        <p>There is no developer-hosted database of your activity.</p>
      </section>

      <section>
        <h2>3. Information stored locally on your device</h2>
        <p>
          To provide its features, the Extension stores data in <code>chrome.storage.local</code> on
          your device (storage key <code>cc-threads-vm-v1</code>), including:
        </p>
        <ul>
          <li>
            <strong>Cadence settings</strong> - days per week, posts per day, first post time, interval,
            and optional jitter
          </li>
          <li>
            <strong>Your post queue</strong> - draft text, statuses (scheduled, waiting, posted, and
            similar), and planned publish times
          </li>
          <li>
            <strong>UI preferences</strong> - open tab, wizard steps, bulk import textarea content, and
            setup flags
          </li>
          <li>
            <strong>Cached Threads scheduled drafts</strong> - metadata from Threads used to show the
            calendar and the 25-draft cap
          </li>
          <li>
            <strong>Slot timestamps</strong> - times used to compute the next free cadence slot when
            scheduling from the composer
          </li>
        </ul>
        <p>
          On first use, if extension storage is empty, the Extension may copy existing data from the
          page&apos;s <code>localStorage</code> under the same key so prior local settings are preserved.
          This migration stays on your device.
        </p>
      </section>

      <section>
        <h2>4. Information processed in your browser (not sent to us)</h2>
        <p>While you use Threads, the Extension may:</p>
        <ul>
          <li>
            Read and update the Threads page (composer, scheduled posts UI, and related dialogs) to add
            scheduling controls and run scheduling workflows
          </li>
          <li>
            Call <strong>Threads&apos; own GraphQL APIs</strong> in the page context using your existing
            logged-in session (list, create, update, reschedule, or delete scheduled drafts)
          </li>
          <li>
            Read post text you enter in the Extension UI or composer when you choose to schedule or bulk
            schedule
          </li>
          <li>
            Use your browser&apos;s timezone (for example, to label times in the calendar footer)
          </li>
        </ul>
        <p>
          These requests go from your browser to Threads (Meta). We do not receive, log, or store your
          session tokens, drafts, or post content on any server we operate.
        </p>
      </section>

      <section>
        <h2>5. How we use information</h2>
        <p>Data processed by the Extension is used only to:</p>
        <ul>
          <li>Show the Schedule modal, calendars, cadence wizard, bulk schedule, waiting list, and history</li>
          <li>Schedule posts through Threads&apos; native scheduling where applicable</li>
          <li>Keep local queue state in sync with Threads scheduled drafts when you fetch or verify</li>
          <li>Remember your preferences between sessions</li>
        </ul>
        <p>
          We do not use your data for advertising, creditworthiness, profiling, or unrelated analytics.
        </p>
      </section>

      <section>
        <h2>6. Network requests and third parties</h2>
        <p>
          During normal use, scheduling and draft management communicate with <strong>Threads</strong>{' '}
          (<code>https://www.threads.com/</code> and <code>https://www.threads.net/</code>) using your
          existing browser session. Threads is operated by Meta Platforms, Inc. Your use of Threads is
          subject to Meta&apos;s privacy policies and terms.
        </p>
        <p>The Extension does not:</p>
        <ul>
          <li>Contact developer-operated servers during core scheduling features</li>
          <li>Load remote code for core functionality (Manifest V3; code ships in the package)</li>
          <li>Run on websites other than threads.com and threads.net</li>
        </ul>
        <p>
          This Extension is an independent, third-party tool and is not affiliated with, endorsed by,
          sponsored by, or officially connected with Instagram, Threads, or Meta Platforms, Inc.
        </p>
      </section>

      <section>
        <h2>7. Permissions</h2>
        <p>The Extension requests only what it needs:</p>
        <ul>
          <li>
            <strong>storage</strong> - save cadence, queue, UI state, and cached scheduled-draft metadata
            locally
          </li>
          <li>
            <strong>Host access to threads.com and threads.net</strong> - inject UI, interact with the
            Threads composer and scheduled posts screens, and perform GraphQL operations in your session
          </li>
        </ul>
        <p>
          There is no extension popup, no background service worker, and no broad{' '}
          <code>&lt;all_urls&gt;</code> access.
        </p>
      </section>

      <section>
        <h2>8. Retention and deletion</h2>
        <p>All Extension-managed data remains in your browser until you:</p>
        <ul>
          <li>Clear this Extension&apos;s data in Chrome settings</li>
          <li>Remove individual posts or reset state through the Extension UI where available</li>
          <li>Uninstall the Extension</li>
        </ul>
        <p>Uninstalling removes locally stored extension data from your Chrome profile.</p>
      </section>

      <section>
        <h2>9. Your choices</h2>
        <ul>
          <li>Choose what to schedule, bulk import, or keep in the waiting list</li>
          <li>Edit cadence or delete local queue entries</li>
          <li>Verify or reload scheduled drafts from Threads in the UI</li>
          <li>Uninstall the Extension and clear its data at any time</li>
        </ul>
      </section>

      <section>
        <h2>10. Children&apos;s privacy</h2>
        <p>
          The Extension is not directed to children under 13, and we do not knowingly collect personal
          information from children.
        </p>
      </section>

      <section>
        <h2>11. Security</h2>
        <p>
          We design the Extension so scheduling data and preferences remain local to your browser.
          No storage or transmission method is perfectly secure, but we do not intentionally collect
          sensitive personal information through this Extension.
        </p>
      </section>

      <section>
        <h2>12. Changes to this policy</h2>
        <p>
          We may update this Privacy Policy from time to time. When we do, we will revise the “Last
          updated” date on this page. Continued use of the Extension after changes means you accept the
          updated policy.
        </p>
      </section>

      <section>
        <h2>13. Contact</h2>
        <p>
          If you have questions or privacy concerns about this Extension, contact us at{' '}
          <a href="mailto:CodedCitadel@gmail.com">CodedCitadel@gmail.com</a> or visit{' '}
          <a href="https://codedcitadel.com">https://codedcitadel.com</a>.
        </p>
      </section>

      <p className="CC__privacy__end">Threads Schedule · Chrome Web Store extension</p>
    </>
  )
}