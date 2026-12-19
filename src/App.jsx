import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import RoutePageViews from './components/RoutePageViews'
import ScrollToTop from './components/ScrollToTop'
import HomePage from './pages/HomePage'
import AppsPage from './pages/AppsPage'
import ExtensionLandingPage from './pages/ExtensionLandingPage'
import PluginsIndexPage from './pages/PluginsIndexPage'
import PluginLandingPage from './pages/PluginLandingPage'
import PrivacyPolicyPage from './pages/PrivacyPolicyPage'
import PrivacyPoliciesIndexPage from './pages/PrivacyPoliciesIndexPage'
import TermsOfServicePage from './pages/TermsOfServicePage'
import BlogIndexPage from './pages/BlogIndexPage'
import BlogPostPage from './pages/BlogPostPage'
import StatsPage from './pages/StatsPage'
import ProfitPage from './pages/ProfitPage'
import ThankYouPage from './pages/ThankYouPage'
import StripeSuccessPage from './pages/StripeSuccessPage'
import UninstallPage from './pages/UninstallPage'
import WorkPage from './pages/WorkPage'
import ContactPage from './pages/ContactPage'
import AffiliatePage from './pages/AffiliatePage'
import LinksPage from './pages/LinksPage'
import GuidesPage from './pages/GuidesPage'
import ImageSearchPage from './pages/ImageSearchPage'
import ToolsIndexPage from './pages/ToolsIndexPage'
import SteamPriceTrackerPage from './pages/SteamPriceTrackerPage'
import ScriptsIndexPage from './pages/ScriptsIndexPage'
import ScriptLandingPage from './pages/ScriptLandingPage'
import PromptsIndexPage from './pages/PromptsIndexPage'
import PromptLandingPage from './pages/PromptLandingPage'
import NotFoundPage from './pages/NotFoundPage'
import StoreRedirectPage from './pages/StoreRedirectPage'
import { pluginPath, pluginsIndexPath } from './utils/plugins'
import { getSiteRedirects } from './utils/siteRedirects'

const siteRedirects = getSiteRedirects()

/** Keep /guides list + detail mounted for slide transitions. */
function routeTransitionKey(pathname) {
  if (pathname === '/guides' || pathname.startsWith('/guides/')) {
    return '/guides'
  }
  return pathname
}

function PluginSlugRedirect() {
  const { slug } = useParams()
  return <Navigate to={pluginPath(slug)} replace />
}

/** Old IVD checkout URLs → /success?app=ivd&… */
function IvdSuccessLegacyRedirect() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  if (!params.has('app')) params.set('app', 'ivd')
  const q = params.toString()
  return <Navigate to={`/success?${q}`} replace />
}

function AppRoutes() {
  const location = useLocation()

  return (
    <div key={routeTransitionKey(location.pathname)} className="CC__page-enter">
      <Routes location={location}>
        <Route path="/" element={<HomePage />} />
        <Route path="/apps" element={<AppsPage />} />
        <Route path="/apps/:slug" element={<ExtensionLandingPage />} />
        <Route path="/davinci-resolve-plugins" element={<PluginsIndexPage />} />
        <Route path="/davinci-resolve-plugins/:slug" element={<PluginLandingPage />} />
        <Route path="/plugins" element={<Navigate to={pluginsIndexPath()} replace />} />
        <Route path="/plugins/:slug" element={<PluginSlugRedirect />} />
        <Route path="/privacy-policies" element={<PrivacyPoliciesIndexPage />} />
        <Route path="/privacy-policy/:slug" element={<PrivacyPolicyPage />} />
        <Route path="/terms-of-service/:slug" element={<TermsOfServicePage />} />
        <Route
          path="/save-directly-to-drive"
          element={<Navigate to="/apps/save-directly-to-drive" replace />}
        />
        <Route path="/blog/page/:page" element={<BlogIndexPage />} />
        <Route path="/blog" element={<BlogIndexPage />} />
        <Route path="/blog/:slug" element={<BlogPostPage />} />
        <Route path="/live-stats" element={<StatsPage />} />
        <Route path="/profit" element={<ProfitPage />} />
        <Route path="/thank-you" element={<ThankYouPage />} />
        <Route path="/success/ivd/" element={<IvdSuccessLegacyRedirect />} />
        <Route path="/success/ivd" element={<IvdSuccessLegacyRedirect />} />
        <Route path="/success" element={<StripeSuccessPage />} />
        <Route path="/uninstall" element={<UninstallPage />} />
        <Route path="/work" element={<WorkPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/affiliate" element={<AffiliatePage />} />
        <Route path="/links" element={<LinksPage />} />
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:slug" element={<GuidesPage />} />
        <Route path="/tools" element={<ToolsIndexPage />} />
        <Route path="/tools/steam-price-tracker" element={<SteamPriceTrackerPage view="tool" />} />
        <Route
          path="/tools/steam-price-tracker/thanks"
          element={<SteamPriceTrackerPage view="thanks" />}
        />
        <Route
          path="/tools/steam-price-tracker/license"
          element={<SteamPriceTrackerPage view="license" />}
        />
        <Route
          path="/tools/steam-price-tracker/alerts"
          element={<SteamPriceTrackerPage view="alerts" />}
        />
        <Route
          path="/tools/steam-price-tracker/manage"
          element={<SteamPriceTrackerPage view="alerts" />}
        />
        <Route
          path="/tools/steam-price-tracker/confirmed"
          element={<SteamPriceTrackerPage view="confirmed" />}
        />
        <Route
          path="/my-alerts"
          element={<Navigate to="/tools/steam-price-tracker/alerts" replace />}
        />
        <Route path="/image-search" element={<ImageSearchPage />} />
        <Route path="/scripts" element={<ScriptsIndexPage />} />
        <Route path="/scripts/:slug" element={<ScriptLandingPage />} />
        <Route path="/prompts" element={<PromptsIndexPage />} />
        <Route path="/prompts/:slug" element={<PromptLandingPage />} />
        <Route path="/reverse-image-search" element={<Navigate to="/image-search" replace />} />
        {siteRedirects.map(({ path, url, title, continueLabel }) => (
          <Route
            key={path}
            path={path}
            element={
              <StoreRedirectPage url={url} title={title} continueLabel={continueLabel} />
            }
          />
        ))}
        <Route path="/stats" element={<Navigate to="/live-stats" replace />} />
        <Route path="/extensions" element={<Navigate to="/apps" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
  )
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <RoutePageViews />
      <AppRoutes />
    </>
  )
}
