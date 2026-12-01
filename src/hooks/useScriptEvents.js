import { useCallback, useEffect, useState } from 'react'
import { getEventCount, initPluginEvents, recordEvent } from '../lib/pluginEvents'
import { scriptEventSlug } from '../utils/userscripts'

export function useScriptEvents(slug, { fetchCounts = true } = {}) {
  const eventSlug = slug ? scriptEventSlug(slug) : null
  const [copyCount, setCopyCount] = useState(null)
  const [installCount, setInstallCount] = useState(null)
  const [countsReady, setCountsReady] = useState(false)

  useEffect(() => {
    if (!eventSlug) return undefined

    initPluginEvents()
    if (!fetchCounts) return undefined

    let cancelled = false
    Promise.all([
      getEventCount(eventSlug, 'copy_click'),
      getEventCount(eventSlug, 'install_click'),
    ]).then(([copies, installs]) => {
      if (cancelled) return
      setCopyCount(copies)
      setInstallCount(installs)
      setCountsReady(true)
    })

    return () => {
      cancelled = true
    }
  }, [eventSlug, fetchCounts])

  const trackCopyClick = useCallback(
    (meta = {}) => {
      if (!eventSlug) return
      recordEvent('copy_click', eventSlug, meta)
    },
    [eventSlug],
  )

  const trackInstallClick = useCallback(
    (meta = {}) => {
      if (!eventSlug) return
      recordEvent('install_click', eventSlug, meta)
    },
    [eventSlug],
  )

  return {
    copyCount,
    installCount,
    countsReady,
    trackCopyClick,
    trackInstallClick,
  }
}

export async function getScriptEventCounts(slugs) {
  const unique = [...new Set((slugs || []).filter(Boolean))]
  const entries = await Promise.all(
    unique.map(async (slug) => {
      const eventSlug = scriptEventSlug(slug)
      const [copies, installs] = await Promise.all([
        getEventCount(eventSlug, 'copy_click'),
        getEventCount(eventSlug, 'install_click'),
      ])
      return [slug, { copies, installs }]
    }),
  )
  return Object.fromEntries(entries)
}
