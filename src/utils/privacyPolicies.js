import AiBookmarkPrivacyContent from '../content/privacy/ai-bookmark'
import ClaudeDeepSearchPrivacyContent from '../content/privacy/claude-deep-search'
import ClaudeLimitMonitorPrivacyContent from '../content/privacy/claude-limit-monitor'
import InstagramCommentExporterPrivacyContent from '../content/privacy/instagram-comment-exporter'
import InstagramDmExporterPrivacyContent from '../content/privacy/instagram-dm-exporter'
import SaveToDrivePrivacyContent from '../content/privacy/save-to-drive-chrome-extension'
import GmailToPdfPrivacyContent from '../content/privacy/gmail-to-pdf-extension'
import YoutubeKeywordPrivacyContent from '../content/privacy/youtube-keyword'
import YoutubeAiSummaryPrivacyContent from '../content/privacy/youtube-ai-summary'
import YtFilterProPrivacyContent from '../content/privacy/yt-filter-pro'
import DexPrivacyContent from '../content/privacy/dex'
import BlueskyHideRepostPrivacyContent from '../content/privacy/bluesky-hide-repost'
import YoutubeCommentsPrivacyContent from '../content/privacy/youtube-comments'
import YoutubeCaptionsDownloaderPrivacyContent from '../content/privacy/youtube-captions-downloader'
import SteamPriceTrackerPrivacyContent from '../content/privacy/steam-price-tracker'
import ThreadsPosterPrivacyContent from '../content/privacy/threads-poster'

const PRIVACY_POLICIES = {
  'ai-bookmark': {
    appName: 'AI Bookmark',
    lastUpdated: 'June 6, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: AiBookmarkPrivacyContent,
  },
  'claude-deep-search': {
    appName: 'Claude Deep Search',
    lastUpdated: 'May 21, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: ClaudeDeepSearchPrivacyContent,
  },
  'claude-limit-monitor': {
    appName: 'Claude Limit Monitor',
    lastUpdated: 'June 2, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: ClaudeLimitMonitorPrivacyContent,
  },
  'instagram-comment-exporter': {
    appName: 'Instagram Comments Exporter',
    lastUpdated: 'June 18, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: InstagramCommentExporterPrivacyContent,
  },
  'instagram-dm-exporter': {
    appName: 'Instagram DM Exporter',
    lastUpdated: 'May 26, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: InstagramDmExporterPrivacyContent,
  },
  'save-to-drive-chrome-extension': {
    appName: 'Save Directly to Drive',
    lastUpdated: 'May 29, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: SaveToDrivePrivacyContent,
  },
  'gmail-to-pdf-extension': {
    appName: 'Gmail to PDF: Save Emails as PDF, HTML, TXT',
    lastUpdated: 'June 13, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: GmailToPdfPrivacyContent,
  },
  'youtube-keyword': {
    appName: 'YouTube Keyword Alert',
    lastUpdated: 'March 21, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: YoutubeKeywordPrivacyContent,
  },
  'youtube-ai-summary': {
    appName: 'YouTube Quick AI Summary',
    lastUpdated: 'August 14, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: YoutubeAiSummaryPrivacyContent,
  },
  'yt-filter-pro': {
    appName: 'YouTube Filter Pro',
    lastUpdated: 'August 22, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: YtFilterProPrivacyContent,
  },
  'youtube-filter-pro': {
    appName: 'YouTube Filter Pro',
    lastUpdated: 'August 22, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: YtFilterProPrivacyContent,
  },
  dex: {
    appName: 'DEX: Discord Export Extension',
    lastUpdated: 'June 27, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: DexPrivacyContent,
  },
  'bluesky-hide-repost': {
    appName: 'Hide Reposts for Bluesky',
    lastUpdated: 'July 2, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: BlueskyHideRepostPrivacyContent,
  },
  'youtube-comments': {
    appName: 'YouTube Comments Exporter',
    lastUpdated: 'October 17, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: YoutubeCommentsPrivacyContent,
  },
  'youtube-comments-exporter': {
    appName: 'YouTube Comments Exporter',
    lastUpdated: 'October 17, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: YoutubeCommentsPrivacyContent,
  },
  'youtube-captions-downloader': {
    appName: 'Bulk Export YT Video Transcripts',
    lastUpdated: 'December 10, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: YoutubeCaptionsDownloaderPrivacyContent,
  },
  'steam-price-tracker': {
    appName: 'Steam Price Tracker',
    lastUpdated: 'December 13, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: SteamPriceTrackerPrivacyContent,
  },
  'threads-poster': {
    appName: 'Threads Schedule',
    lastUpdated: 'December 27, 2026',
    contact: 'CodedCitadel@gmail.com',
    Content: ThreadsPosterPrivacyContent,
  },
}

export function getPrivacyPolicyBySlug(slug) {
  return PRIVACY_POLICIES[slug] ?? null
}

export function getAllPrivacyPolicySlugs() {
  return Object.keys(PRIVACY_POLICIES)
}

/** Prefer store/landing URLs when the same policy exists under multiple slugs. */
const PRIVACY_POLICY_INDEX_SLUG_PRIORITY = {
  'youtube-filter-pro': 10,
  'yt-filter-pro': 1,
  'youtube-comments-exporter': 10,
  'youtube-comments': 1,
}

function privacyPolicyIndexSlugPriority(slug) {
  return PRIVACY_POLICY_INDEX_SLUG_PRIORITY[slug] ?? 5
}

/** One row per extension — sorted by app name — for /privacy-policies. */
export function getPrivacyPolicyIndexEntries() {
  const byAppName = new Map()

  for (const [slug, policy] of Object.entries(PRIVACY_POLICIES)) {
    const existing = byAppName.get(policy.appName)
    if (!existing) {
      byAppName.set(policy.appName, { slug, ...policy })
      continue
    }
    if (privacyPolicyIndexSlugPriority(slug) > privacyPolicyIndexSlugPriority(existing.slug)) {
      byAppName.set(policy.appName, { slug, ...policy })
    }
  }

  return [...byAppName.values()].sort((a, b) => a.appName.localeCompare(b.appName))
}
