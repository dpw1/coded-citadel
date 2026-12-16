import SptModal from './SptModal'

export default function SptCheckoutModal({
  open,
  plan,
  phase,
  planLabel,
  receiptEmail,
  manualLicense,
  manualBusy,
  manualError,
  checkoutError,
  checkoutButtonLabel,
  checkoutButtonPending,
  onReceiptEmail,
  onManualLicense,
  onClose,
  onDone,
  onStartCheckout,
  onManualRedeem,
}) {
  if (!open || !plan) return null

  const ready = phase === 'ready'
  const needEmail = phase === 'need_email'
  const showCheckoutCta = !ready

  return (
    <SptModal
      onClose={ready ? onDone : onClose}
      titleId="spt-checkout-title"
      size="checkout"
    >
      {ready ? (
        <div className="CC__spt-checkout__ready">
          <h3 id="spt-checkout-title" className="CC__spt-checkout__title">
            Purchase complete
          </h3>
          <p className="CC__spt-checkout__success">License enabled</p>
          <p className="CC__spt-checkout__copy">
            {planLabel} is active on this device. You can close this and keep browsing.
          </p>
          <button type="button" className="CC__btn CC__btn--primary CC__spt-checkout__done" onClick={onDone}>
            Got it
          </button>
        </div>
      ) : (
        <div className="CC__spt-checkout__waiting">
          <h3 id="spt-checkout-title" className="CC__spt-checkout__title">
            {needEmail ? 'Add a receipt email' : `Subscribe to ${plan === 'pro' ? 'Pro' : 'Plus'}`}
          </h3>

          {needEmail ? (
            <>
              <p className="CC__spt-checkout__copy">
                Stripe needs an email for your receipt. It can differ from your alert email.
              </p>
              <label className="CC__spt-hint" htmlFor="spt-checkout-receipt-email">
                Receipt email
              </label>
              <input
                id="spt-checkout-receipt-email"
                className="CC__input"
                type="email"
                required
                value={receiptEmail}
                onChange={(e) => onReceiptEmail(e.target.value)}
                placeholder="you@email.com"
                autoFocus
              />
            </>
          ) : null}

          <ol className="CC__spt-checkout__steps">
            <li>Proceed to the checkout</li>
            <li>Once it&apos;s completed, paste the license key below</li>
          </ol>

          {checkoutError ? <p className="CC__spt-checkout__error">{checkoutError}</p> : null}

          {showCheckoutCta ? (
            <>
              <button
                type="button"
                className={`CC__btn CC__btn--primary CC__spt-checkout__open-stripe${
                  checkoutButtonPending ? ' CC__spt-checkout__open-stripe--pending' : ''
                }`}
                onClick={onStartCheckout}
                disabled={manualBusy || checkoutButtonPending}
                aria-busy={checkoutButtonPending}
              >
                {checkoutButtonPending ? (
                  <span className="CC__spt-checkout__btn-spinner" aria-hidden="true" />
                ) : null}
                <span>{checkoutButtonLabel}</span>
              </button>
              <p className="CC__spt-checkout__trust">No login | Safe checkout via Stripe</p>
            </>
          ) : null}

          <hr className="CC__spt-checkout__divider" />
          <div className="CC__spt-checkout__manual">
            <label className="CC__spt-hint" htmlFor="spt-checkout-manual-license">
              License key
            </label>
            <div className="CC__spt-checkout__manual-row">
              <input
                id="spt-checkout-manual-license"
                className="CC__input"
                type="text"
                value={manualLicense}
                onChange={(e) => onManualLicense(e.target.value)}
                placeholder="SPT-…"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                className="CC__btn CC__btn--outline"
                onClick={onManualRedeem}
                disabled={manualBusy || checkoutButtonPending}
              >
                {manualBusy ? 'Checking…' : 'Redeem'}
              </button>
            </div>
            {manualError ? <p className="CC__spt-checkout__error">{manualError}</p> : null}
          </div>
          <small className="CC__spt-checkout__help">Need any help? codedCitadel@gmail.com</small>
        </div>
      )}
    </SptModal>
  )
}