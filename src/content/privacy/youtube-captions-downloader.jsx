export default function YoutubeCaptionsDownloaderPrivacyContent() {
  return (
    <>
      <section>
        <p>
          This Privacy Policy explains how <strong>Bulk Export YT Video Transcripts</strong> (“the
          Extension”, “we”, “us”, or “our”) handles information when you install and use it in
          Chrome.
        </p>
        <p>
          By installing or using the Extension, you agree to this Privacy Policy. If you do not
          agree, please uninstall the Extension.
        </p>
      </section>

      <section>
        <h2>1. Overview</h2>
        <p>
          Bulk Export YT Video Transcripts helps you export transcripts and captions from YouTube{' '}
          <strong>channel</strong> videos and Shorts that you already have access to in your browser.
          The Extension runs entirely on <strong>youtube.com</strong>. We do not operate a backend
          server, account system, analytics, or advertising network for this Extension.
        </p>
      </section>

      <section>
        <h2>2. Information we do not collect</h2>
        <p>We do not intentionally collect, transmit to our servers, sell, or rent:</p>
        <ul>
          <li>Your name, email address, postal address, or phone number</li>
          <li>Payment or password information</li>
          <li>A separate developer account or login</li>
          <li>Your general browsing history outside YouTube</li>
          <li>
            Captions, channel catalogs, or export files you create (we never receive copies of these)
          </li>
        </ul>
        <p>There is no developer-hosted database of your activity.</p>
      </section>

      <section>
        <h2>3. Information processed locally</h2>
        <p>
          To provide its features, the Extension may process and store data only on your device (in
          your Chrome profile):
        </p>
        <ul>
          <li>
            <strong>Export format preferences</strong> (readable text / SRT) —{' '}
            <code>chrome.storage.sync</code> (<code>ytcd_export_formats</code>)
          </li>
          <li>
            <strong>Last Videos / Shorts / Both tab</strong> — <code>chrome.storage.local</code>
          </li>
          <li>
            <strong>Per-channel video lists and pager state</strong> —{' '}
            <code>chrome.storage.local</code> (<code>ytcd_catalog_*</code>) so repeat exports and
            “load more” work after reload
          </li>
          <li>
            <strong>Fetched captions (cache)</strong> — <code>chrome.storage.local</code> to avoid
            refetching when you export again
          </li>
        </ul>
        <p>
          This data includes public YouTube metadata you would see on a channel page (titles, URLs,
          views, publish labels) and caption text you choose to fetch for export. It stays in your
          browser unless you remove it.
        </p>
      </section>

      <section>
        <h2>4. How we use information</h2>
        <p>Information processed by the Extension is used only to:</p>
        <ul>
          <li>Show the Download captions control and export modal on YouTube channel pages</li>
          <li>List videos and Shorts for the channel you opened</li>
          <li>Fetch captions for videos you select</li>
          <li>Build download or clipboard exports (JSON, TXT, CSV, Excel-compatible)</li>
          <li>Pause, resume, or cancel an in-progress batch export</li>
          <li>Restore cached catalogs when you reopen the modal</li>
        </ul>
        <p>
          We do not use your data for advertising, creditworthiness, profiling, or unrelated
          analytics.
        </p>
      </section>

      <section>
        <h2>5. Network requests and third parties</h2>
        <p>
          The Extension communicates only with <strong>YouTube</strong> (
          <code>https://www.youtube.com/</code>) using your existing browser session (Innertube and
          timedtext requests on pages you visit). It does not send caption or catalog data to the
          developer.
        </p>
        <p>
          YouTube is operated by Google. Your use of YouTube is subject to{' '}
          <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">
            Google&apos;s Privacy Policy
          </a>{' '}
          and YouTube&apos;s terms.
        </p>
        <p>The Extension does not:</p>
        <ul>
          <li>
            Load or execute remote JavaScript for core functionality (Manifest V3; code ships in the
            package)
          </li>
          <li>Contact other websites or developer servers during normal operation</li>
        </ul>
        <p>
          If you click links in the UI (for example, a video title opening on YouTube), those
          requests are between you and YouTube.
        </p>
      </section>

      <section>
        <h2>6. Permissions</h2>
        <p>The Extension requests only what it needs:</p>
        <ul>
          <li>
            <strong>storage</strong> — save preferences and local catalog/caption cache
          </li>
          <li>
            <strong>unlimitedStorage</strong> — large channel catalogs and cached transcripts may
            exceed Chrome&apos;s default storage quota
          </li>
          <li>
            <strong>Host access to youtube.com</strong> — inject UI on channel pages and perform
            catalog/caption fetches in your session
          </li>
        </ul>
        <p>
          There is no background service worker, <code>tabs</code> permission, or broad{' '}
          <code>&lt;all_urls&gt;</code> access.
        </p>
      </section>

      <section>
        <h2>7. Where data is stored and retention</h2>
        <p>All Extension-managed data remains in Chrome extension storage on your device until you:</p>
        <ul>
          <li>Clear extension data for this Extension in Chrome settings</li>
          <li>Use Refresh in the modal to replace a cached catalog</li>
          <li>Uninstall the Extension</li>
        </ul>
        <p>Uninstalling removes locally stored extension data from your browser profile.</p>
      </section>

      <section>
        <h2>8. Your choices</h2>
        <ul>
          <li>Choose which videos to export (or select none)</li>
          <li>Export to a file or copy to the clipboard</li>
          <li>Refresh cached channel data</li>
          <li>Remove the Extension and its stored data at any time</li>
        </ul>
      </section>

      <section>
        <h2>9. Children&apos;s privacy</h2>
        <p>
          The Extension is not directed to children under 13, and we do not knowingly collect
          personal information from children.
        </p>
      </section>

      <section>
        <h2>10. Security</h2>
        <p>
          We design the Extension so that export workflows and cached data remain local to your
          browser. No storage or transmission method is perfectly secure, but we do not intentionally
          collect sensitive personal information through this Extension.
        </p>
      </section>

      <section>
        <h2>11. International users</h2>
        <p>
          The Extension runs locally in your browser. If you use YouTube, Google may process data
          according to your location and Google&apos;s policies.
        </p>
      </section>

      <section>
        <h2>12. Changes to this policy</h2>
        <p>
          We may update this Privacy Policy from time to time. When we do, we will revise the “Last
          updated” date on this page. Continued use of the Extension after changes means you accept
          the updated policy.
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

      <p className="CC__privacy__end">Bulk Export YT Video Transcripts · Chrome Web Store extension</p>
    </>
  )
}