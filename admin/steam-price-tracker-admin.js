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

  function setText(id, value) {
    const el = document.getElementById(id)
    if (el) el.textContent = value
  }

  async function loadHealth() {
    const data = await sptFetch('/v1/admin/health')
    const run = (data.runs && data.runs[0]) || {}
    setText('spt-health-json', JSON.stringify({ lastRun: run, circuit: data.circuit }, null, 2))
  }

  async function loadFunnel() {
    const data = await sptFetch('/v1/admin/funnel')
    setText('spt-kpi-created', String(data.created ?? 0))
    setText('spt-kpi-pending', String(data.pending ?? 0))
    setText('spt-kpi-active', String(data.active ?? 0))
    setText('spt-kpi-triggered', String(data.triggered ?? 0))
  }

  async function loadAlerts() {
    const data = await sptFetch('/v1/admin/alerts')
    const tbody = document.getElementById('spt-alerts-body')
    if (!tbody) return
    tbody.replaceChildren()
    for (const row of data.alerts || []) {
      const tr = document.createElement('tr')
      tr.innerHTML = `<td>${row.apps?.name || row.appid}</td>
        <td>${row.kind} ${row.threshold_cents ?? row.threshold_percent ?? ''}</td>
        <td>${row.country_code || ''}</td>
        <td>${row.status}</td>
        <td>${row.created_at ? row.created_at.slice(0, 10) : ''}</td>
        <td><button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-spt-unmask="${row.id}">${row.email}</button></td>
        <td><button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-spt-delete="${row.id}">Delete</button></td>`
      tbody.appendChild(tr)
    }
  }

  async function loadEmail() {
    const data = await sptFetch('/v1/admin/email')
    setText(
      'spt-email-json',
      JSON.stringify(data, null, 2),
    )
  }

  async function loadMeta() {
    const [games, sources] = await Promise.all([
      sptFetch('/v1/admin/top-games'),
      sptFetch('/v1/admin/sources'),
    ])
    setText('spt-games-json', JSON.stringify(games, null, 2))
    setText('spt-sources-json', JSON.stringify(sources, null, 2))
  }

  async function refresh() {
    const status = document.getElementById('spt-status')
    try {
      if (status) status.textContent = 'Loading…'
      await Promise.all([loadHealth(), loadFunnel(), loadAlerts(), loadEmail(), loadMeta()])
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
    document.getElementById('spt-unsub-form')?.addEventListener('submit', async (e) => {
      e.preventDefault()
      const email = document.getElementById('spt-unsub-email')?.value?.trim()
      try {
        await sptFetch('/v1/admin/unsubscribe', { method: 'POST', body: JSON.stringify({ email }) })
        toast('Unsubscribed')
      } catch (err) {
        toast(String(err.message || err))
      }
    })
    document.getElementById('spt-alerts-body')?.addEventListener('click', async (e) => {
      const unmask = e.target.closest('[data-spt-unmask]')
      const del = e.target.closest('[data-spt-delete]')
      try {
        if (unmask) {
          const data = await sptFetch(`/v1/admin/alerts/${unmask.dataset.sptUnmask}/email`)
          unmask.textContent = data.email || '—'
        }
        if (del) {
          await sptFetch(`/v1/admin/alerts/${del.dataset.sptDelete}`, { method: 'DELETE' })
          await loadAlerts()
        }
      } catch (err) {
        toast(String(err.message || err))
      }
    })
  }

  document.addEventListener('DOMContentLoaded', bind)
  document.addEventListener('spt-panel-show', () => void refresh())
})()
