;(function () {
  const TOKEN_KEY = 'STEAM_PRICE_TRACKER_ADMIN_TOKEN'

  function apiBase() {
    return String(window.STEAM_PRICE_TRACKER_API_URL || '').replace(/\/+$/, '')
  }

  function supabaseUrl() {
    return String(window.STEAM_PRICE_TRACKER_SUPABASE_URL || '').replace(/\/+$/, '')
  }

  function bakedToken() {
    return String(window.STEAM_PRICE_TRACKER_ADMIN_TOKEN || '').trim()
  }

  function storedToken() {
    try {
      const local = localStorage.getItem(TOKEN_KEY)
      if (local) return local
      const session = sessionStorage.getItem(TOKEN_KEY)
      if (session) {
        localStorage.setItem(TOKEN_KEY, session)
        sessionStorage.removeItem(TOKEN_KEY)
        return session
      }
    } catch {
      /* file:// storage can throw */
    }
    return ''
  }

  function persistToken(value) {
    const v = String(value || '').trim()
    try {
      if (v) localStorage.setItem(TOKEN_KEY, v)
      else localStorage.removeItem(TOKEN_KEY)
      sessionStorage.removeItem(TOKEN_KEY)
    } catch {
      /* ignore */
    }
    return v
  }

  function token() {
    return bakedToken() || storedToken()
  }

  function toast(text) {
    if (typeof Toastify === 'function') {
      Toastify({ text, duration: 2400, gravity: 'bottom', position: 'right' }).showToast()
    }
  }

  function setStatus(text) {
    const status = document.getElementById('spt-status')
    if (status) status.textContent = text
  }

  function tokenSourceLabel() {
    if (bakedToken()) return 'Admin token is loaded from spt-admin-secrets.local.js (this machine, no expiry).'
    if (storedToken()) return 'Admin token is saved in this browser (localStorage, no expiry).'
    return 'Paste the Worker ADMIN_BEARER_TOKEN_STEAM_PRICE_TRACKER once. It is saved on this machine and does not expire.'
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  async function sptFetch(path, options = {}) {
    const t = token()
    if (!t) throw new Error('Add the admin token (local secrets file or the field below).')
    const res = await fetch(apiBase() + path, {
      ...options,
      headers: {
        Authorization: `Bearer ${t}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(body.error || res.statusText)
    return body
  }

  const groupsByEmail = new Map()
  let proEmails = new Set()

  function condition(row) {
    if (row.kind === 'discount') return `${row.threshold_percent ?? ''}% off`
    const cents = row.threshold_cents
    if (cents == null) return 'price'
    return `≤ ${(cents / 100).toFixed(2)}`
  }

  function timeAgo(iso) {
    if (!iso) return '—'
    const ms = Date.now() - Date.parse(iso)
    if (!Number.isFinite(ms) || ms < 0) return 'just now'
    const mins = Math.floor(ms / 60000)
    if (mins < 1) return 'just now'
    if (mins < 60) return `${mins} min ago`
    const hours = Math.floor(mins / 60)
    if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ago`
    const days = Math.floor(hours / 24)
    return `${days} day${days === 1 ? '' : 's'} ago`
  }

  function formatPrice(cents, currency) {
    if (cents == null) return '—'
    try {
      return new Intl.NumberFormat('en', { style: 'currency', currency: currency || 'USD' }).format(
        cents / 100,
      )
    } catch {
      return `${(cents / 100).toFixed(2)} ${currency || ''}`.trim()
    }
  }

  function latestCheck(rows) {
    let best = null
    for (const row of rows) {
      if (!row.last_checked_at) continue
      if (!best || Date.parse(row.last_checked_at) > Date.parse(best.last_checked_at)) best = row
    }
    return best
  }

  function closeGamesModal() {
    document.getElementById('spt-games-modal')?.setAttribute('hidden', '')
  }

  function openGamesModal(email) {
    const rows = groupsByEmail.get(email) || []
    const title = document.getElementById('spt-games-modal-title')
    const body = document.getElementById('spt-games-modal-body')
    const modal = document.getElementById('spt-games-modal')
    if (title) title.textContent = email
    if (body) {
      body.innerHTML = `<ul class="admin__spt-games-list">${rows
        .map((row) => {
          const name = row.apps?.name || `App ${row.appid}`
          const appid = row.appid
          const steamUrl = appid
            ? `https://store.steampowered.com/app/${encodeURIComponent(String(appid))}/`
            : ''
          const title = steamUrl
            ? `<a class="admin__spt-games-list__name" href="${escapeHtml(steamUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(name)}</a>`
            : `<strong>${escapeHtml(name)}</strong>`
          return `<li>
            ${title}
            <span>${escapeHtml(condition(row))} · ${escapeHtml(row.status)}</span>
            <span>${escapeHtml(row.currency || '—')} · ${escapeHtml(formatPrice(row.last_checked_cents, row.currency))}</span>
            <span>${escapeHtml(timeAgo(row.last_checked_at))}</span>
          </li>`
        })
        .join('')}</ul>`
    }
    modal?.removeAttribute('hidden')
  }

  async function loadAlerts() {
    const data = await sptFetch('/v1/admin/alerts')
    const tbody = document.getElementById('spt-alerts-body')
    if (!tbody) return
    tbody.replaceChildren()
    groupsByEmail.clear()
    for (const row of data.alerts || []) {
      if (row.status === 'deleted') continue
      const email = row.email || 'unknown'
      const list = groupsByEmail.get(email) || []
      list.push(row)
      groupsByEmail.set(email, list)
    }
    for (const [email, rows] of groupsByEmail) {
      const first = rows[0]
      const firstName = first?.apps?.name || `App ${first?.appid || ''}`
      const latest = latestCheck(rows)
      const currencies = [...new Set(rows.map((r) => r.currency).filter(Boolean))]
      const isPro = proEmails.has(String(email).toLowerCase())
      const gamesHtml =
        rows.length === 1
          ? escapeHtml(`${firstName} (${condition(first)}, ${first.status})`)
          : `<div class="admin__spt-games-cell">
              <span>${escapeHtml(firstName)}</span>
              <button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-spt-view-all="${escapeHtml(email)}">View all (${rows.length})</button>
            </div>`
      const tr = document.createElement('tr')
      tr.innerHTML = `<td>${escapeHtml(email)}</td>
        <td><span class="admin__users-pill ${isPro ? 'admin__users-pill--yes' : 'admin__users-pill--spt-no'}">${isPro ? 'yes' : 'no'}</span></td>
        <td>${gamesHtml}</td>
        <td class="spt-col-cc">${escapeHtml(currencies.join(', ') || '—')}</td>
        <td title="${escapeHtml(latest?.last_checked_at || '')}">${escapeHtml(timeAgo(latest?.last_checked_at))}</td>
        <td>${escapeHtml(formatPrice(latest?.last_checked_cents, latest?.currency))}</td>`
      tbody.appendChild(tr)
    }
  }

  async function loadWhitelist() {
    const data = await sptFetch('/v1/admin/whitelist')
    const tbody = document.getElementById('spt-whitelist-body')
    if (!tbody) return
    tbody.replaceChildren()
    proEmails = new Set((data.emails || []).map((row) => String(row.email || '').toLowerCase()))
    for (const row of data.emails || []) {
      const tr = document.createElement('tr')
      tr.innerHTML = `<td>${escapeHtml(row.email)}</td>
        <td><button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-spt-unwhitelist="${escapeHtml(row.email)}">Remove</button></td>`
      tbody.appendChild(tr)
    }
  }

  async function refresh() {
    try {
      if (!token()) {
        setStatus(tokenSourceLabel())
        return
      }
      setStatus('Loading…')
      await loadWhitelist()
      await loadAlerts()
      setStatus('Loaded. ' + tokenSourceLabel())
    } catch (e) {
      setStatus(String(e.message || e))
    }
  }

  function bindTokenField() {
    const input = document.getElementById('spt-admin-token')
    const current = token()
    if (input) {
      if (current) input.value = current
      const persistFromField = () => {
        persistToken(input.value)
        setStatus(tokenSourceLabel())
      }
      input.addEventListener('change', persistFromField)
      input.addEventListener('blur', persistFromField)
    }
    document.getElementById('spt-token-save')?.addEventListener('click', () => {
      const v = persistToken(document.getElementById('spt-admin-token')?.value)
      toast(v ? 'Token saved on this machine (does not expire)' : 'Token cleared')
      setStatus(tokenSourceLabel())
      if (v) void refresh()
    })
  }

  function bind() {
    const urlLabel = document.getElementById('spt-api-url-label')
    if (urlLabel) urlLabel.textContent = apiBase()
    const sbLabel = document.getElementById('spt-supabase-url-label')
    if (sbLabel) sbLabel.textContent = supabaseUrl()
    void fetch(apiBase() + '/v1/health')
      .then((res) => res.json())
      .then((data) => {
        const host = data.supabaseHost
        if (host && sbLabel) sbLabel.textContent = `https://${host}`
      })
      .catch(() => {})
    bindTokenField()
    setStatus(tokenSourceLabel())

    document.getElementById('spt-refresh')?.addEventListener('click', () => void refresh())
    document.getElementById('spt-cron')?.addEventListener('click', async () => {
      try {
        const r = await sptFetch('/v1/admin/cron', { method: 'POST' })
        toast(`Cron: ${r.appsPolled || 0} apps`)
        await refresh()
      } catch (e) {
        toast(String(e.message || e))
      }
    })
    document.getElementById('spt-whitelist-form')?.addEventListener('submit', async (e) => {
      e.preventDefault()
      const email = document.getElementById('spt-whitelist-email')?.value?.trim()
      try {
        await sptFetch('/v1/admin/whitelist', { method: 'POST', body: JSON.stringify({ email }) })
        document.getElementById('spt-whitelist-email').value = ''
        await loadWhitelist()
        toast('Added as Pro user')
      } catch (err) {
        toast(String(err.message || err))
      }
    })
    document.getElementById('spt-alerts-body')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-spt-view-all]')
      if (!btn) return
      openGamesModal(btn.dataset.sptViewAll)
    })
    document.getElementById('spt-games-modal-close')?.addEventListener('click', closeGamesModal)
    document.getElementById('spt-games-modal-backdrop')?.addEventListener('click', closeGamesModal)
    document.getElementById('spt-whitelist-body')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-spt-unwhitelist]')
      if (!btn) return
      try {
        await sptFetch('/v1/admin/whitelist', {
          method: 'DELETE',
          body: JSON.stringify({ email: btn.dataset.sptUnwhitelist }),
        })
        await loadWhitelist()
      } catch (err) {
        toast(String(err.message || err))
      }
    })
  }

  document.addEventListener('DOMContentLoaded', bind)
  document.addEventListener('spt-panel-show', () => void refresh())
})()
