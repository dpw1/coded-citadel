import { Link, useNavigate } from 'react-router-dom'
import HomeExtensionCategoryIcon from '../home/HomeExtensionCategoryIcon'
import { scriptPath } from '../../utils/userscripts'
import ScriptActions from './ScriptActions'
import ScriptPreviewVideo from './ScriptPreviewVideo'

export default function ScriptCard({
  script,
  fileUrl,
  trackCopyClick,
  trackInstallClick,
}) {
  if (!script) return null
  const host = script.hosts[0] || 'Userscript'
  const pagePath = scriptPath(script.slug)
  const navigate = useNavigate()

  const openPage = (event) => {
    if (event.target.closest('a, button')) return
    navigate(pagePath)
  }

  return (
    <article
      className="CC__home-featured__card CC__home-featured__card--featured CC__scripts-card"
      role="listitem"
      data-category={host}
      onClick={openPage}
    >
      <div className="CC__home-featured__card-media">
        <Link
          to={pagePath}
          className="CC__home-featured__card-store-link"
          aria-label={`Open ${script.name}`}
        >
          <ScriptPreviewVideo video={script.video} title={script.name} />
        </Link>
      </div>

      <div className="CC__home-featured__card-body">
        <div className="CC__home-featured__card-head">
          <h3 className="CC__home-featured__card-title">
            <Link to={pagePath}>{script.name}</Link>
          </h3>
          <span className="CC__home-featured__card-tag">
            <span className="CC__home-featured__card-category-icon" aria-hidden="true">
              <HomeExtensionCategoryIcon category={host} size={14} />
            </span>
            {host}
          </span>
        </div>
        {script.description ? (
          <p className="CC__home-featured__card-summary">{script.description}</p>
        ) : null}
        <div className="CC__home-featured__card-foot">
          <ScriptActions
            fileUrl={fileUrl}
            howto={script.howto}
            trackCopyClick={trackCopyClick}
            trackInstallClick={trackInstallClick}
            size="card"
          />
        </div>
      </div>
    </article>
  )
}
