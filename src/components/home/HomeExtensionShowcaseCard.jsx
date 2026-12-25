import {
  appHomeExtensionSummary,
  appFilterLabel,
  appHeroPreviewUrl,
  appIconUrl,
  appStoreUrl,
  appTags,
} from '../../utils/apps'
import HomeExtensionCategoryIcon from './HomeExtensionCategoryIcon'
import { homeExtensionCardTag } from './homeExtensionFilters'
import { cardThumbUrl, formatHomeCardActiveUsers, resolveYoutubeVideoId } from './homeExtensionShowcaseUtils'

/* Video playback disabled for now — thumbnails only.
const PLAY_ICON = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M8 5v14l11-7z" />
  </svg>
)
*/

export default function HomeExtensionShowcaseCard({
  app,
  /* onPlayVideo, onMediaActivate, */
}) {
  if (!app) return null

  // const videoId = resolveYoutubeVideoId(app)
  const videoIdForThumb = resolveYoutubeVideoId(app)
  const thumbUrl = cardThumbUrl(app, videoIdForThumb)
  const displayName = appFilterLabel(app)
  const summary = appHomeExtensionSummary(app)
  const storeUrl = appStoreUrl(app)
  const tagLabel = homeExtensionCardTag(app, appTags(app))
  const iconOnlyThumb = !videoIdForThumb && !appHeroPreviewUrl(app) && appIconUrl(app)

  const cardClassName = 'CC__home-featured__card CC__home-featured__card--featured'

  /* Video modal / store fallback on media click — disabled for now.
  const handleMediaClick = () => {
    onMediaActivate?.(mediaButtonRef.current)
    onPlayVideo?.(app)
  }
  */

  const ctaHref = storeUrl ?? '#email'
  const ctaExternal = Boolean(storeUrl)
  const ctaLabel = storeUrl ? 'View on Chrome Web Store' : 'Send to my computer'
  const activeUsersLabel = formatHomeCardActiveUsers(app)
  const ctaClassName = [
    'CC__btn',
    'CC__btn--primary',
    storeUrl ? 'CC__btn--chrome-extension' : null,
    storeUrl ? null : 'CC__btn--outline',
    'CC__home-featured__download',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <article className={cardClassName} role="listitem" data-category={tagLabel ?? ''}>
      <div className="CC__home-featured__card-media">
        {storeUrl ? (
          <a
            href={storeUrl}
            className="CC__home-featured__card-store-link"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View ${displayName} on Chrome Web Store`}
          >
            {thumbUrl ? (
              <img
                className={`CC__home-featured__card-thumb${iconOnlyThumb ? ' CC__home-featured__card-thumb--icon' : ''}`}
                src={thumbUrl}
                alt=""
                loading="lazy"
                decoding="async"
              />
            ) : (
              <span className="CC__home-featured__card-thumb CC__home-featured__card-thumb--placeholder" />
            )}
          </a>
        ) : (
          <div className="CC__home-featured__card-media-fallback" aria-hidden="true">
            {thumbUrl ? (
              <img
                className={`CC__home-featured__card-thumb${iconOnlyThumb ? ' CC__home-featured__card-thumb--icon' : ''}`}
                src={thumbUrl}
                alt=""
                loading="lazy"
                decoding="async"
              />
            ) : (
              <span className="CC__home-featured__card-thumb CC__home-featured__card-thumb--placeholder" />
            )}
          </div>
        )}
        {activeUsersLabel ? (
          <span className="CC__home-featured__card-users">{activeUsersLabel}</span>
        ) : null}
      </div>

      <div className="CC__home-featured__card-body">
        <div className="CC__home-featured__card-head">
          <h3 className="CC__home-featured__card-title">{displayName}</h3>
          {tagLabel ? (
            <span className="CC__home-featured__card-tag">
              <span className="CC__home-featured__card-category-icon" aria-hidden="true">
                <HomeExtensionCategoryIcon category={tagLabel} size={14} />
              </span>
              {tagLabel}
            </span>
          ) : null}
        </div>
        {summary ? <p className="CC__home-featured__card-summary">{summary}</p> : null}
        <div className="CC__home-featured__card-foot">
          <div className="CC__home-featured__card-ctas">
            {ctaExternal ? (
              <a
                href={ctaHref}
                className={ctaClassName}
                target="_blank"
                rel="noopener noreferrer"
              >
                {ctaLabel}
              </a>
            ) : (
              <a href={ctaHref} className={ctaClassName}>
                {ctaLabel}
              </a>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
