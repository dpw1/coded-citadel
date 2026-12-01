import { useCallback, useEffect, useState } from 'react'

const cache = new Map()

export function useUserscriptSource(fileUrl) {
  const [source, setSource] = useState(() => cache.get(fileUrl) || '')
  const [status, setStatus] = useState(() => (cache.has(fileUrl) ? 'ready' : 'idle'))
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    if (!fileUrl) return ''
    if (cache.has(fileUrl)) {
      const cached = cache.get(fileUrl)
      setSource(cached)
      setStatus('ready')
      return cached
    }
    setStatus('loading')
    setError(null)
    try {
      const response = await fetch(fileUrl, { credentials: 'omit' })
      if (!response.ok) throw new Error(`Could not load script (${response.status})`)
      const text = await response.text()
      cache.set(fileUrl, text)
      setSource(text)
      setStatus('ready')
      return text
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load script')
      setStatus('error')
      return ''
    }
  }, [fileUrl])

  useEffect(() => {
    if (!fileUrl) {
      setSource('')
      setStatus('idle')
      setError(null)
      return
    }
    void load()
  }, [fileUrl, load])

  return { source, status, error, load }
}
