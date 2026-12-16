const ALLOWED = new Set([
  'https://codedcitadel.com',
  'https://www.codedcitadel.com',
])

export function originAllowed(origin: string | null): boolean {
  // file:// admin has Origin "null" or no Origin at all.
  if (!origin || origin === 'null') return true
  if (ALLOWED.has(origin)) return true
  try {
    const url = new URL(origin)
    return (
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
      (url.protocol === 'http:' || url.protocol === 'https:')
    )
  } catch {
    return false
  }
}

export function corsHeaders(origin: string | null): HeadersInit {
  // ACAO "null" is unreliable in Chromium for file://. Use * when there is no http origin.
  const allowed =
    !origin || origin === 'null'
      ? '*'
      : originAllowed(origin)
        ? origin
        : 'https://codedcitadel.com'
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Stripe-Signature',
    'Access-Control-Max-Age': '86400',
  }
}

export function jsonResponse(body: unknown, status: number, origin: string | null, extra: HeadersInit = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin), ...extra },
  })
}
