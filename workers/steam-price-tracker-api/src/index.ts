import type { Env } from './env'
import { corsHeaders, jsonResponse } from './cors'
import {
  handleConfirm,
  handleCreateAlert,
  handleDeleteAlert,
  handleUpdateAlert,
  handleListAlerts,
  handleManageLink,
  handleRearm,
  handleResend,
  handleUnsubscribe,
} from './alerts'
import { handleAdmin } from './admin'
import { runCron } from './cron'
import { cachedJson, getPrice, getSteamTwoYearLow, resolveQuery, searchStore } from './steam/client'
import { fetchWishlist } from './steam/wishlist'
import { handleEntitlement } from './entitlement-route'
import {
  handleStripeCheckoutCreate,
  handleStripeCheckoutFulfill,
  handleStripeLicenseSync,
  handleStripePortal,
  handleStripeWebhook,
} from './stripe'

function ccFrom(request: Request, url: URL) {
  const q = url.searchParams.get('cc')
  if (q) return q.toUpperCase().slice(0, 2)
  return (request.cf?.country as string | undefined) || 'US'
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin')
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) })
    }
    const url = new URL(request.url)
    let path = url.pathname.replace(/\/+$/, '') || '/'
    if (path.startsWith('/steam-price-tracker')) {
      path = path.replace(/^\/steam-price-tracker/, '') || '/'
    }

    try {
      if (path === '/' && request.method === 'GET') {
        return jsonResponse({ ok: true, service: 'steam-price-tracker-api' }, 200, origin)
      }
      if (path === '/v1/health' && request.method === 'GET') {
        let host = ''
        try {
          host = new URL(env.SUPABASE_URL_STEAM_PRICE_TRACKER || '').host
        } catch {
          host = ''
        }
        return jsonResponse(
          {
            ok: true,
            supabaseHost: host,
            hasServiceRole: Boolean(env.SUPABASE_SERVICE_ROLE_STEAM_PRICE_TRACKER),
            hasResend: Boolean(env.RESEND_API_KEY_STEAM_PRICE_TRACKER),
          },
          200,
          origin,
        )
      }
      if (path === '/v1/search' && request.method === 'GET') {
        const q = url.searchParams.get('q') || ''
        const cc = ccFrom(request, url)
        if (q.length < 2) return jsonResponse({ items: [] }, 200, origin)
        const cacheReq = new Request(url.toString(), request)
        const items = await cachedJson(cacheReq, 600, () => searchStore(env, q, cc))
        return jsonResponse({ items }, 200, origin)
      }

      if (path === '/v1/low' && request.method === 'GET') {
        const appid = Number(url.searchParams.get('appid'))
        const cc = ccFrom(request, url)
        if (!appid) return jsonResponse({ error: 'appid required' }, 400, origin)
        const cacheReq = new Request(url.toString(), request)
        const low = await cachedJson(cacheReq, 21600, () => getSteamTwoYearLow(env, appid, cc))
        return jsonResponse({ low }, 200, origin)
      }

      if (path === '/v1/price' && request.method === 'GET') {
        const appid = Number(url.searchParams.get('appid'))
        const cc = ccFrom(request, url)
        if (!appid) return jsonResponse({ error: 'appid required' }, 400, origin)
        const cacheReq = new Request(url.toString(), request)
        const price = await cachedJson(cacheReq, 300, () => getPrice(env, appid, cc))
        return jsonResponse({ price }, 200, origin)
      }

      if (path === '/v1/resolve' && request.method === 'GET') {
        const q = url.searchParams.get('url') || url.searchParams.get('q') || ''
        const cc = ccFrom(request, url)
        const items = await resolveQuery(env, q, cc)
        return jsonResponse({ items }, 200, origin)
      }

      if (path === '/v1/wishlist' && request.method === 'GET') {
        const q = url.searchParams.get('url') || url.searchParams.get('q') || ''
        const cc = ccFrom(request, url)
        const cacheReq = new Request(url.toString(), request)
        try {
          const items = await cachedJson(cacheReq, 300, () => fetchWishlist(env, q, cc))
          return jsonResponse({ items }, 200, origin)
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Could not load that wishlist.'
          const status = /paste|private|no games/i.test(message) ? 400 : 502
          return jsonResponse({ error: message, items: [] }, status, origin)
        }
      }

      if (path === '/v1/alerts' && request.method === 'POST') {
        try {
          return await handleCreateAlert(request, env, origin)
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err)
          console.log('[spt] create-alert', detail)
          return jsonResponse({ error: 'Could not save that alert.' }, 500, origin)
        }
      }
      if (path === '/v1/alerts' && request.method === 'GET') {
        return handleListAlerts(url, env, origin)
      }
      if (path === '/v1/manage-link' && request.method === 'POST') {
        return handleManageLink(request, env, origin)
      }
      if (path === '/v1/entitlement' && request.method === 'POST') {
        return handleEntitlement(request, env, origin)
      }
      if (path === '/v1/alerts/resend' && request.method === 'POST') {
        return handleResend(request, env, origin)
      }
      const alertMatch = path.match(/^\/v1\/alerts\/([0-9a-f-]+)$/i)
      if (alertMatch && request.method === 'DELETE') {
        return handleDeleteAlert(alertMatch[1], url, env, origin)
      }
      if (alertMatch && request.method === 'PATCH') {
        return handleUpdateAlert(alertMatch[1], request, url, env, origin)
      }
      const rearm = path.match(/^\/v1\/alerts\/([0-9a-f-]+)\/rearm$/i)
      if (rearm && request.method === 'POST') {
        return handleRearm(rearm[1], url, env, origin)
      }
      if (path === '/v1/confirm' && request.method === 'GET') {
        return handleConfirm(url, env)
      }
      if (path === '/v1/unsubscribe' && request.method === 'GET') {
        return handleUnsubscribe(url, env)
      }
      if (path === '/stripe/checkout-create' && request.method === 'POST') {
        try {
          return await handleStripeCheckoutCreate(request, env, origin)
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err)
          console.log('[spt] stripe checkout-create', detail)
          return jsonResponse({ ok: false, error: detail }, 500, origin)
        }
      }
      if (path === '/stripe/checkout-fulfill' && request.method === 'POST') {
        try {
          return await handleStripeCheckoutFulfill(request, env, origin)
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err)
          console.log('[spt] stripe fulfill', detail)
          return jsonResponse({ ok: false, error: detail }, 500, origin)
        }
      }
      if (path === '/stripe/license-sync' && request.method === 'POST') {
        return handleStripeLicenseSync(request, env, origin)
      }
      if (path === '/stripe/portal' && request.method === 'POST') {
        try {
          return await handleStripePortal(request, env, origin)
        } catch (err) {
          const detail = err instanceof Error ? err.message : String(err)
          console.log('[spt] stripe portal', detail)
          return jsonResponse({ ok: false, error: detail }, 500, origin)
        }
      }
      if (path === '/stripe/webhook' && request.method === 'POST') {
        return handleStripeWebhook(request, env, origin)
      }
      if (path.startsWith('/v1/admin')) {
        return handleAdmin(request, env, origin, path)
      }

      return jsonResponse({ error: 'Not found' }, 404, origin)
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      console.log('[spt] error', detail)
      return jsonResponse({ error: 'Server error' }, 500, origin)
    }
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(runCron(env))
  },
}
