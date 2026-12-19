const STEPS = [
  { title: 'Copy the prompt', body: 'Use Copy on the prompt you want. That copies the full text, ready to paste.' },
  { title: 'Open any AI', body: 'ChatGPT, Claude, Cursor, or whatever you already use.' },
  { title: 'Paste and follow it', body: 'Paste the prompt, then add your writing sample where it asks.' },
]

export default function PromptHowToSection() {
  return (
    <div className="CC__scripts-howto">
      <ol className="CC__scripts-steps">
        {STEPS.map((step, index) => (
          <li key={step.title} className="CC__scripts-steps__item">
            <span className="CC__scripts-steps__n">{index + 1}</span>
            <div>
              <p className="CC__scripts-steps__title">{step.title}</p>
              <p className="CC__scripts-steps__body">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
