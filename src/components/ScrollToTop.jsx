import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

function jumpToTop() {
  const { scrollBehavior } = document.documentElement.style
  document.documentElement.style.scrollBehavior = 'auto'
  window.scrollTo(0, 0)
  document.documentElement.scrollTop = 0
  document.body.scrollTop = 0
  document.documentElement.style.scrollBehavior = scrollBehavior
}

export default function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    jumpToTop()
    const frame = window.requestAnimationFrame(jumpToTop)
    return () => window.cancelAnimationFrame(frame)
  }, [pathname])

  return null
}
