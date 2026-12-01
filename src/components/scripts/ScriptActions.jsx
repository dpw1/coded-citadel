import { useState } from 'react'
import { copyTextToClipboard } from '../../utils/clipboard'
import { sourceForClipboard } from '../../utils/userscriptSource'
import { useUserscriptSource } from '../../hooks/useUserscriptSource'
import ScriptCopyModal from './ScriptCopyModal'
import { ViolentMonkeyLabel } from './ViolentMonkeyIcon'

export default function ScriptActions({
  fileUrl,
  howto = [],
  trackCopyClick,
  trackInstallClick,
  size = 'card',
}) {
  const { source, load } = useUserscriptSource(fileUrl)
  const [copied, setCopied] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const compact = size === 'card'

  const handleCopy = async () => {
    const text = sourceForClipboard(source || (await load()))
    if (!text) return
    const ok = await copyTextToClipboard(text)
    if (!ok) return
    trackCopyClick?.({ surface: size })
    setCopied(true)
    setModalOpen(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const btnClass = compact
    ? 'CC__btn CC__btn--outline CC__scripts-card__btn'
    : 'CC__btn CC__btn--primary CC__home-hero__btn'
  const installClass = compact
    ? 'CC__btn CC__btn--primary CC__scripts-card__btn'
    : 'CC__btn CC__btn--outline CC__home-hero__btn'

  return (
    <>
      <div className={compact ? 'CC__home-featured__card-ctas CC__scripts-card__ctas' : 'CC__home-hero__actions'}>
        <button type="button" className={btnClass} onClick={() => void handleCopy()}>
          {copied ? 'Copied' : 'Copy code'}
        </button>
        <a
          href={fileUrl}
          className={installClass}
          onClick={() => trackInstallClick?.({ surface: size })}
        >
          <ViolentMonkeyLabel size={compact ? 16 : 18}>Install via ViolentMonkey</ViolentMonkeyLabel>
        </a>
      </div>
      <ScriptCopyModal open={modalOpen} steps={howto} onClose={() => setModalOpen(false)} />
    </>
  )
}
