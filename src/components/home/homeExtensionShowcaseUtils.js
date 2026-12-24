import { getBlogPostForApp } from '../../utils/blog'
import {
  appActiveUsers,
  appBuildYoutubeUrl,
  appHeroPreviewUrl,
  appIconUrl,
  youtubeEmbedId,
} from '../../utils/apps'

/** Marketing daily-user label: one third of store users, rounded. */
export function formatHomeCardDailyUsers(app) {
  const total = Number(app?.users ?? appActiveUsers(app) ?? 0)
  if (!Number.isFinite(total) || total <= 0) return null
  const daily = Math.round(total / 3)
  if (daily <= 0) return null
  if (daily >= 1000) return `${Math.floor(daily / 1000)}k+ daily users`
  return `${daily.toLocaleString('en-US')} daily users`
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
