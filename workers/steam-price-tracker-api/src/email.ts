import type { Env } from './env'
import { siteOrigin } from './env'

export function formatMoney(cents: number | null | undefined, currency: string) {
  if (cents == null) return '—'
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).format(cents / 100)
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`
  }
}

export function describeCondition(alert: {
  kind: string
  threshold_cents?: number | null
  threshold_percent?: number | null
  name?: string
  currency?: string
  initial_cents?: number | null
}) {
  const name = alert.name || 'this game'
  if (alert.kind === 'discount') {
    const pct = alert.threshold_percent ?? 0
    const under =
      alert.initial_cents != null
        ? formatMoney(Math.round(alert.initial_cents * (1 - pct / 100)), alert.currency || 'USD')
        : null
    return under
      ? `Email me when ${name} is at least ${pct}% off (under ${under})`
      : `Email me when ${name} is at least ${pct}% off`
  }
  return `Email me when ${name} is ${formatMoney(alert.threshold_cents ?? 0, alert.currency || 'USD')} or less`
}

export async function sendEmail(
  env: Env,
  opts: {
    to: string
    subject: string
    html: string
    text: string
    listUnsubscribe?: string
  },
) {
  const key = env.RESEND_API_KEY_STEAM_PRICE_TRACKER
  if (!key) {
    console.log('[spt] email skipped (no RESEND_API_KEY_STEAM_PRICE_TRACKER)', opts.to, opts.subject)
    return { id: 'dry-run' }
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.FROM_EMAIL_STEAM_PRICE_TRACKER,
      to: [opts.to],
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
      headers: opts.listUnsubscribe
        ? {
            'List-Unsubscribe': `<${opts.listUnsubscribe}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          }
        : undefined,
    }),
  })
  const body = (await res.json()) as { id?: string; message?: string }
  if (!res.ok) throw new Error(body.message || `resend ${res.status}`)
  return { id: body.id || '' }
}

function wrap(title: string, inner: string, origin: string) {
  return `<!doctype html><html><body style="font-family:Inter,Arial,sans-serif;background:#090b10;color:#fff;padding:24px">
  <div style="max-width:560px;margin:0 auto;background:#131824;padding:24px;border-radius:12px">
    <p style="color:#ff9900;font-weight:600;margin:0 0 8px">Coded Citadel</p>
    <h1 style="font-size:22px;margin:0 0 16px">${title}</h1>
    ${inner}
    <p style="color:#7a8599;font-size:13px;margin-top:24px">
      <a href="${origin}/tools/steam-price-tracker/alerts" style="color:#ff9900">Manage my alerts</a>
      · <a href="${origin}/my-alerts" style="color:#ff9900">my-alerts</a>
    </p>
  </div></body></html>`
}

export async function sendConfirmEmail(
  env: Env,
  to: string,
  confirmUrl: string,
  gameName: string,
) {
  const origin = siteOrigin(env)
  const html = wrap(
    'Confirm your price alert',
    `<p>Confirm that you want an email when <strong>${gameName}</strong> hits your target.</p>
     <p>The alert is <strong>not active yet</strong>.</p>
     <p><a href="${confirmUrl}" style="display:inline-block;background:#ff9900;color:#090b10;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:600">Confirm alert</a></p>`,
    origin,
  )
  return sendEmail(env, {
    to,
    subject: `Confirm your Steam alert for ${gameName}`,
    html,
    text: `Confirm your alert for ${gameName}: ${confirmUrl}\nThe alert is not active until you click.`,
  })
}

export async function sendManageLinkEmail(env: Env, to: string, manageUrl: string) {
  const origin = siteOrigin(env)
  const html = wrap(
    'Your alerts link',
    `<p>Open this link to see and change your Steam price alerts.</p>
     <p><a href="${manageUrl}" style="display:inline-block;background:#ff9900;color:#090b10;padding:10px 16px;border-radius:6px;text-decoration:none;font-weight:600">My alerts</a></p>`,
    origin,
  )
  return sendEmail(env, {
    to,
    subject: 'Your Steam Price Tracker alerts',
    html,
    text: `Manage your alerts: ${manageUrl}`,
  })
}

export async function sendTriggeredEmail(
  env: Env,
  opts: {
    to: string
    gameName: string
    condition: string
    priceLabel: string
    storeUrl: string
    rearmUrl: string
    deleteUrl: string
    manageUrl: string
    unsubscribeUrl: string
  },
) {
  const origin = siteOrigin(env)
  const html = wrap(
    `${opts.gameName} is ${opts.priceLabel}`,
    `<p>${opts.condition}</p>
     <p><a href="${opts.storeUrl}" style="display:inline-block;background:#ff9900;color:#090b10;padding:12px 18px;border-radius:6px;text-decoration:none;font-weight:700">View on Steam</a></p>
     <p><a href="${opts.rearmUrl}" style="color:#ff9900">Watch again</a> · <a href="${opts.deleteUrl}" style="color:#ff9900">Delete this alert</a></p>`,
    origin,
  )
  return sendEmail(env, {
    to: opts.to,
    subject: `${opts.gameName} is ${opts.priceLabel}`,
    html,
    text: `${opts.gameName} is ${opts.priceLabel}. ${opts.condition}\nSteam: ${opts.storeUrl}\nWatch again: ${opts.rearmUrl}\nDelete: ${opts.deleteUrl}\nManage: ${opts.manageUrl}`,
    listUnsubscribe: opts.unsubscribeUrl,
  })
}
