import { getBlogPostForApp } from '../../utils/blog'
import {
  appActiveUsers,
  appBuildYoutubeUrl,
  appHeroPreviewUrl,
  appIconUrl,
  youtubeEmbedId,
} from '../../utils/apps'

/** Weekly active users from the public catalog (Chrome Web Store). */
export function formatHomeCardActiveUsers(app) {
  const weekly = Number(app?.users ?? appActiveUsers(app) ?? 0)
  if (!Number.isFinite(weekly) || weekly <= 0) return null
  if (weekly >= 1000) return `${Math.floor(weekly / 1000)}k+ active users`
  return `${weekly.toLocaleString('en-US')} active users`
}

export function resolveYoutubeVideoId(app) {
  if (!app) return null
  const blogPost = getBlogPostForApp(app)
  const episodeYoutubeUrl = blogPost?.youtubeId
    ? `https://www.youtube.com/watch?v=${blogPost.youtubeId}`
    : null
  const youtubeUrl = episodeYoutubeUrl || appBuildYoutubeUrl(app)
  return youtubeUrl ? youtubeEmbedId(youtubeUrl) : null
}

export function cardThumbUrl(app, videoId) {
  const preview = appHeroPreviewUrl(app)
  if (preview) return preview
  if (videoId) return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
  const icon = appIconUrl(app)
  if (icon) return icon
  return null
}
