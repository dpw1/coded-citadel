;(function () {
  const STT_SUPABASE_URL = 'https://dqbsxgjrlummebblovuy.supabase.co'
  const STT_ADMIN_URL = `${STT_SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/stt-admin`
  const STT_TRANSCRIBE_URL = `${STT_SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/transcribe`
  const TOKEN_KEY = 'cc_admin_stt_token'
  const TRANSCRIBE_KEY = 'cc_admin_stt_transcribe_key'
  const MAX_BYTES = 6 * 1024 * 1024
  const AUTO_SUPABASE_REFRESH = true
  let pendingFile = null

  function toast(text, ok) {
    if (typeof Toastify === 'function') {
      Toastify({ text, duration: 2800, gravity: 'bottom', position: 'right' }).showToast()
      return
    }
    const status = document.getElementById('stt-status')
    if (status) status.textContent = text
  }

  function token() {
    return localStorage.getItem(TOKEN_KEY) || ''
  }

  function setStatus(text) {
    const el = document.getElementById('stt-status')
    if (el) el.textContent = text
  }

  async function sttFetch(path, options = {}) {
    const t = token()
    if (!t) throw new Error('Save an admin token first.')
    const res = await fetch(STT_ADMIN_URL + path, {
      ...options,
      headers: {
        Authorization: `Bearer ${t}`,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    })
    const body = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(body.error || res.statusText)
    return body
  }

  function escapeHtml(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  function render(requests) {
    const tbody = document.getElementById('stt-table-body')
    const empty = document.getElementById('stt-empty')
    if (!tbody) return
    tbody.replaceChildren()
    const rows = requests || []
    empty.hidden = rows.length > 0
    const now = Date.now()
    const blockedIps = new Set(rows.filter((r) => r.ip_blocked && r.ip).map((r) => r.ip))
    document.getElementById('stt-kpi-total').textContent = String(rows.length)
    document.getElementById('stt-kpi-blocked').textContent = String(blockedIps.size)
    document.getElementById('stt-kpi-24h').textContent = String(
      rows.filter((r) => r.created_at && now - Date.parse(r.created_at) < 24 * 60 * 60 * 1000).length,
    )

    for (const r of rows) {
      const tr = document.createElement('tr')
      const when = r.created_at ? new Date(r.created_at).toISOString().replace('T', ' ').slice(0, 19) : ''
      const actions = []
      if (r.ip) {
        if (r.ip_blocked) {
          actions.push(`<button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-stt-unblock-ip="${escapeHtml(r.ip)}">Unblock IP</button>`)
        } else {
          actions.push(`<button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-stt-block-ip="${escapeHtml(r.ip)}">Block IP</button>`)
        }
      }
      if (r.key_id) {
        if (r.key_blocked) {
          actions.push(`<button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-stt-unblock-key="${escapeHtml(r.key_id)}">Unblock key</button>`)
        } else {
          actions.push(`<button type="button" class="admin__btn admin__btn--outline admin__btn--sm" data-stt-block-key="${escapeHtml(r.key_id)}">Block key</button>`)
        }
      }
      tr.innerHTML = `
        <td>${escapeHtml(when)}</td>
        <td>${escapeHtml(r.ip || '')}</td>
        <td>${escapeHtml(r.key_label || '')}</td>
        <td>${escapeHtml(r.status || '')}</td>
        <td class="admin__users-num">${r.duration_ms ?? ''}</td>
        <td class="admin__users-num">${r.audio_bytes ?? ''}</td>
        <td class="admin__users-num">${r.text_chars ?? ''}</td>
        <td>${escapeHtml(r.cf_account || '')}</td>
        <td>${escapeHtml(r.error || '')}</td>
        <td>${actions.join(' ')}</td>`
      tbody.appendChild(tr)
    }
  }

  async function refresh(options = {}) {
    const { silent = false } = options
    try {
      if (!silent) setStatus('Loading…')
      const data = await sttFetch('?action=list&limit=200')
      render(data.requests || [])
      if (!silent) setStatus(`Loaded ${(data.requests || []).length} requests.`)
      return data
    } catch (e) {
      const msg = String(e.message || e)
      if (!silent) setStatus(msg)
      throw e
    }
  }

  function refreshIfRequestsVisible() {
    const panel = document.getElementById('stt-subpanel-requests')
    if (panel && !panel.hidden) void refresh({ silent: true })
  }

  async function postAction(payload) {
    await sttFetch('', { method: 'POST', body: JSON.stringify(payload) })
    toast('Updated')
    await refresh()
  }

  function bind() {
    const urlLabel = document.getElementById('stt-supabase-url-label')
    if (urlLabel) urlLabel.textContent = STT_SUPABASE_URL

    const tokenInput = document.getElementById('stt-admin-token')
    if (tokenInput && token()) tokenInput.value = token()

    document.getElementById('stt-token-save')?.addEventListener('click', () => {
      const v = document.getElementById('stt-admin-token')?.value?.trim() || ''
      if (v) localStorage.setItem(TOKEN_KEY, v)
      else localStorage.removeItem(TOKEN_KEY)
      toast('Admin token saved locally')
    })

    document.getElementById('stt-refresh')?.addEventListener('click', () => {
      refresh()
    })

    const transcribeInput = document.getElementById('stt-transcribe-key')
    if (transcribeInput) transcribeInput.value = localStorage.getItem(TRANSCRIBE_KEY) || ''
    const testUrl = document.getElementById('stt-test-supabase-url-label')
    if (testUrl) testUrl.textContent = STT_TRANSCRIBE_URL

    document.getElementById('stt-transcribe-key-save')?.addEventListener('click', () => {
      const v = document.getElementById('stt-transcribe-key')?.value?.trim() || ''
      if (v) localStorage.setItem(TRANSCRIBE_KEY, v)
      else localStorage.removeItem(TRANSCRIBE_KEY)
      toast('Transcribe key saved locally')
    })

    document.getElementById('stt-test-file')?.addEventListener('change', async (ev) => {
      const file = ev.target.files?.[0]
      const checked = await inspectAudioFile(file)
      if (!checked.ok) {
        pendingFile = null
        setTestStatus(checked.error, true)
        setTestFileLabel('')
        hidePlayer()
        return
      }
      pendingFile = checked.file
      setTestFileLabel(`${checked.file.name} (${checked.file.size} bytes)`)
      setTestStatus('Ready to convert.', false)
      showPlayer(checked.file)
    })

    document.getElementById('stt-test-sample')?.addEventListener('click', async () => {
      const sample = sampleMp3File()
      if (!sample) {
        setTestStatus('Sample mp3 is missing (stt-sample.js).', true)
        return
      }
      const checked = await inspectAudioFile(sample)
      if (!checked.ok) {
        pendingFile = null
        setTestStatus(checked.error, true)
        return
      }
      pendingFile = checked.file
      const input = document.getElementById('stt-test-file')
      if (input) input.value = ''
      setTestFileLabel(`${checked.file.name} (${checked.file.size} bytes)`)
      setTestStatus('Sample mp3 loaded. Convert to text when ready.', false)
      showPlayer(checked.file)
    })

    document.getElementById('stt-test-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault()
      const key = (document.getElementById('stt-transcribe-key')?.value || localStorage.getItem(TRANSCRIBE_KEY) || '').trim()
      if (!key) {
        setTestStatus('Save a transcribe API key (sk_live_…) first.', true)
        return
      }
      if (!pendingFile) {
        setTestStatus('Choose an audio file or click Use sample .mp3.', true)
        return
      }
      const checked = await inspectAudioFile(pendingFile)
      if (!checked.ok) {
        setTestStatus(checked.error, true)
        return
      }
      setTestStatus('Transcribing…', false)
      const resultEl = document.getElementById('stt-test-result')
      if (resultEl) {
        resultEl.hidden = true
        resultEl.textContent = ''
      }
      try {
        const res = await fetch(STT_TRANSCRIBE_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'Content-Type': pendingFile.type || 'audio/mpeg',
          },
          body: pendingFile,
        })
        const raw = await res.text()
        let data
        try {
          data = JSON.parse(raw)
        } catch {
          data = { error: raw || res.statusText }
        }
        if (!res.ok) {
          const msg = data.message || data.error || res.statusText
          setTestStatus(`Error ${res.status}: ${msg}`, true)
          if (resultEl) {
            resultEl.hidden = false
            resultEl.textContent = raw
          }
          toast(String(msg))
          void refresh({ silent: true })
          return
        }
        const text = data.text || ''
        setTestStatus(text ? 'Done.' : 'API returned no text.', !text)
        if (resultEl) {
          resultEl.hidden = false
          resultEl.textContent = text || JSON.stringify(data, null, 2)
        }
        void refresh({ silent: true })
      } catch (e) {
        setTestStatus(String(e.message || e), true)
        void refresh({ silent: true })
      }
    })

    document.getElementById('stt-table-body')?.addEventListener('click', async (ev) => {
      const btn = ev.target.closest('button')
      if (!btn) return
      try {
        if (btn.dataset.sttBlockIp) await postAction({ action: 'block', ip: btn.dataset.sttBlockIp })
        else if (btn.dataset.sttUnblockIp) await postAction({ action: 'unblock', ip: btn.dataset.sttUnblockIp })
        else if (btn.dataset.sttBlockKey) await postAction({ action: 'block', key_id: btn.dataset.sttBlockKey })
        else if (btn.dataset.sttUnblockKey) await postAction({ action: 'unblock', key_id: btn.dataset.sttUnblockKey })
      } catch (e) {
        toast(String(e.message || e))
      }
    })

    window.SttAdmin = { refresh, refreshIfVisible: refreshIfRequestsVisible }

    document.addEventListener('stt-requests-show', () => {
      if (AUTO_SUPABASE_REFRESH) void refresh({ silent: true })
    })

    void AUTO_SUPABASE_REFRESH
  }

  function setTestStatus(text, isError) {
    const el = document.getElementById('stt-test-status')
    if (!el) return
    el.textContent = text
    el.classList.toggle('admin__status--error', Boolean(isError))
  }

  function setTestFileLabel(text) {
    const el = document.getElementById('stt-test-file-label')
    if (el) el.textContent = text
  }

  function hidePlayer() {
    const player = document.getElementById('stt-test-player')
    if (!player) return
    player.hidden = true
    player.removeAttribute('src')
  }

  function showPlayer(file) {
    const player = document.getElementById('stt-test-player')
    if (!player) return
    player.src = URL.createObjectURL(file)
    player.hidden = false
  }

  function sampleMp3File() {
    const b64 = window.STT_SAMPLE_MP3_B64
    if (!b64) return null
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new File([bytes], 'stt-sample.mp3', { type: 'audio/mpeg' })
  }

  function looksLikeAudio(bytes, contentType, name) {
    if (!bytes || !bytes.length) return false
    const ct = String(contentType || '').split(';')[0].trim().toLowerCase()
    const n = String(name || '').toLowerCase()
    if (ct && !ct.startsWith('audio/') && ct !== 'application/octet-stream' && ct !== '') {
      if (!/\.(mp3|wav|webm|m4a|ogg|flac)$/i.test(n)) return false
    }
    const ascii = (off, s) => {
      for (let i = 0; i < s.length; i++) {
        if (bytes[off + i] !== s.charCodeAt(i)) return false
      }
      return true
    }
    if (bytes.length >= 3 && ascii(0, 'ID3')) return true
    if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return true
    if (bytes.length >= 12 && ascii(0, 'RIFF') && ascii(8, 'WAVE')) return true
    if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true
    if (bytes.length >= 8 && ascii(4, 'ftyp')) return true
    if (bytes.length >= 4 && ascii(0, 'OggS')) return true
    if (bytes.length >= 4 && ascii(0, 'fLaC')) return true
    return false
  }

  async function inspectAudioFile(file) {
    if (!file) return { ok: false, error: 'No file selected.' }
    const name = file.name || 'audio'
    if (file.size > MAX_BYTES) {
      return { ok: false, error: `File is too large (${file.size} bytes). Max is 6 MiB.` }
    }
    if (/\.(txt|json|png|jpg|jpeg|gif|webp|pdf|zip|exe|html|js|css)$/i.test(name)) {
      return { ok: false, error: 'Not a valid audio file. Upload mp3, wav, webm, or m4a.' }
    }
    const buf = new Uint8Array(await file.arrayBuffer())
    if (!looksLikeAudio(buf, file.type, name)) {
      return { ok: false, error: 'Not a valid audio file. The contents are not mp3/wav/webm/m4a.' }
    }
    const type = file.type && file.type.startsWith('audio/') ? file.type : 'audio/mpeg'
    return { ok: true, file: new File([buf], name, { type }) }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind)
  else bind()
})()
