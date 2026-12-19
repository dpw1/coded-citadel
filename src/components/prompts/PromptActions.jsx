import { useState } from 'react'
import { copyTextToClipboard } from '../../utils/clipboard'
import { useUserscriptSource } from '../../hooks/useUserscriptSource'

export default function PromptActions({
  fileUrl,
  youtube,
  size = 'card',
}) {
  const { source, load } = useUserscriptSource(fileUrl)
  const [copied, setCopied] = useState(false)
  const compact = size === 'card'

  const handleCopy = async () => {
    const text = source || (await load())
    if (!text) return
    const ok = await copyTextToClipboard(text)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const copyClass = compact
    ? 'CC__btn CC__btn--primary CC__scripts-card__btn'
    : 'CC__btn CC__btn--primary CC__home-hero__btn'
  const secondaryClass = compact
    ? 'CC__btn CC__btn--outline CC__scripts-card__btn'
    : 'CC__btn CC__btn--outline CC__home-hero__btn'

  return (
    <div className={compact ? 'CC__home-featured__card-ctas CC__scripts-card__ctas' : 'CC__home-hero__actions'}>
      <button type="button" className={copyClass} onClick={() => void handleCopy()}>
        {copied ? 'Copied' : 'Copy'}
      </button>
      {youtube ? (
        <a
          href={youtube}
          className={secondaryClass}
          target="_blank"
          rel="noopener noreferrer"
        >
          Watch tutorial
        </a>
      ) : (
        <a href={fileUrl} className={secondaryClass} download>
          Download .txt
        </a>
      )}
    </div>
  )
}
