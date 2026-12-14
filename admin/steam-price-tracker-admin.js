;(function () {
  const TOKEN_KEY = 'STEAM_PRICE_TRACKER_ADMIN_TOKEN'

  function apiBase() {
    return String(window.STEAM_PRICE_TRACKER_API_URL || '').replace(/\/+$/, '')
  }

  function token() {
    return sessionStorage.getItem(TOKEN_KEY) || ''
  }

  function toast(text) {
    if (typeof Toastify === 'function') {
      Toastify({ text, duration: 2400, gravity: 'bottom', position: 'right' }).showToast()
    }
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
    if (!t) throw new Error('Save the admin token first (session only).')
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

  function condition(row) {
    if (row.kind === 'discount') return `${row.threshold_percent ?? ''}% off`
    const cents = row.threshold_cents
    if (cents == null) return 'price'
    return `≤ ${(cents / 100).toFixed(2)}`
  }

  async function loadAlerts() {
    const data = await sptFetch('/v1/admin/alerts')
    const tbody = document.getElementById('spt-alerts-body')
    if (!tbody) return
    tbody.replaceChildren()
    const byEmail = new Map()
    for (const row of data.alerts || []) {
      if (row.status === 'deleted') continue
      const email = row.email || 'unknown'
      const list = byEmail.get(email) || []
      list.push(`${row.apps?.name || row.appid} (${condition(row)}, ${row.status})`)
      byEmail.set(email, list)
    }
    for (const [email, games] of byEmail) {
      const tr = document.createElement('tr')
      tr.innerHTML = `<td>${escapeHtml(email)}</td><td>${escapeHtml(games.join(' · '))}</td>`
      tbody.appendChild(tr)
    }
  }

  async function loadWhitelist() {
    const data = await sptFetch('/v1/admin/whitelist')
    const tbody = document.getElementById('spt-whitelist-body')
    if (!tbody) return
    tbody.replaceChildren()
    for (const row of data.emails || []) {
      const tr = document.createElement('tr')
      tr.innerHTML = `<td>${escapeHtml(row.email)}</td>
        <td><button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-spt-unwhitelist="${escapeHtml(row.email)}">Remove</button></td>`
      tbody.appendChild(tr)
    }
  }

  async function refresh() {
    const status = document.getElementById('spt-status')
    try {
      if (status) status.textContent = 'Loading…'
      await Promise.all([loadAlerts(), loadWhitelist()])
      if (status) status.textContent = 'Loaded.'
    } catch (e) {
      if (status) status.textContent = String(e.message || e)
    }
  }

  function bind() {
    const urlLabel = document.getElementById('spt-api-url-label')
    if (urlLabel) urlLabel.textContent = apiBase()
    const input = document.getElementById('spt-admin-token')
    if (input && token()) input.value = token()

    document.getElementById('spt-token-save')?.addEventListener('click', () => {
      const v = document.getElementById('spt-admin-token')?.value?.trim() || ''
      if (v) sessionStorage.setItem(TOKEN_KEY, v)
      else sessionStorage.removeItem(TOKEN_KEY)
      toast('Token saved in sessionStorage')
    })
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
        toast('Whitelisted')
      } catch (err) {
        toast(String(err.message || err))
      }
    })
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
