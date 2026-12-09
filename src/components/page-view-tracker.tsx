import { useEffect } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { trackPageView } from '@/lib/page-views'

/** Counts each open of a customer page (see lib/page-views). */
export function PageViewTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  useEffect(() => {
    trackPageView(pathname)
  }, [pathname])
  return null
}
