import { Link, useNavigate } from 'react-router-dom'
import { promptPath } from '../../utils/prompts'
import PromptActions from './PromptActions'

export default function PromptCard({ prompt, fileUrl }) {
  if (!prompt) return null
  const pagePath = promptPath(prompt.slug)
  const navigate = useNavigate()

  const openPage = (event) => {
    if (event.target.closest('a, button')) return
    navigate(pagePath)
  }

  return (
    <article
      className="CC__home-featured__card CC__home-featured__card--featured CC__scripts-card"
      role="listitem"
      onClick={openPage}
    >
      <div className="CC__home-featured__card-body">
        <div className="CC__home-featured__card-head">
          <h3 className="CC__home-featured__card-title">
            <Link to={pagePath}>{prompt.title}</Link>
          </h3>
          <span className="CC__home-featured__card-tag">Prompt</span>
        </div>
        {prompt.subtitle ? (
          <p className="CC__home-featured__card-summary">{prompt.subtitle}</p>
        ) : null}
        <div className="CC__home-featured__card-foot">
          <PromptActions fileUrl={fileUrl} youtube={prompt.youtube} size="card" />
        </div>
      </div>
    </article>
  )
}
