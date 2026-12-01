import { useMemo, useState } from 'react'
import HomeFilterChips from '../home/HomeFilterChips'
import ViolentMonkeyIcon, { ViolentMonkeyLabel } from './ViolentMonkeyIcon'

const TABS = [
  { id: 'paste', label: 'Without installing anything' },
  {
    id: 'violentmonkey',
    label: 'Install via ViolentMonkey',
    icon: <ViolentMonkeyIcon size={16} className="CC__home-extensions__chip-icon" />,
  },
]

const PASTE_STEPS = [
  { title: 'Copy the code', body: 'Use Copy code on the script you want.' },
  { title: 'Open the website', body: 'Go to the site the script is built for (for example open.spotify.com).' },
  { title: 'Open DevTools', body: 'Press F12 (or right-click → Inspect).' },
  { title: 'Paste and run', body: 'Open the Console tab, paste, then press Enter.' },
]

const VM_STEPS = [
  { title: 'Install ViolentMonkey', body: 'Add the ViolentMonkey extension to your browser.' },
  {
    title: 'Click Install via ViolentMonkey',
    body: 'On this site, click Install via ViolentMonkey on a script.',
  },
  { title: 'Confirm', body: 'ViolentMonkey opens the script — confirm to keep it updated.' },
]

export default function ScriptHowToSection() {
  const [activeId, setActiveId] = useState('paste')
  const steps = activeId === 'paste' ? PASTE_STEPS : VM_STEPS
  const items = useMemo(() => TABS, [])

  return (
    <div className="CC__scripts-howto">
      <HomeFilterChips
        items={items}
        activeId={activeId}
        onChange={setActiveId}
        ariaLabel="Choose how to run a script"
      />
      <ol className="CC__scripts-steps">
        {steps.map((step, index) => (
          <li key={step.title} className="CC__scripts-steps__item">
            <span className="CC__scripts-steps__n">{index + 1}</span>
            <div>
              <p className="CC__scripts-steps__title">{step.title}</p>
              <p className="CC__scripts-steps__body">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      {activeId === 'violentmonkey' ? (
        <p className="CC__scripts-howto__note">
          <a href="https://violentmonkey.github.io/" target="_blank" rel="noopener noreferrer">
            <ViolentMonkeyLabel size={16}>Get ViolentMonkey</ViolentMonkeyLabel>
          </a>
        </p>
      ) : null}
    </div>
  )
}
