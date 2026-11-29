'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { recordSharedPageVisit } from '../../lib/shared-visits.mjs'
import { getSharedVisitStore } from '../../lib/supabase-browser.mjs'

// the page last counted: a page is counted when it is loaded, and when it is gone to without loading anew
let recordedPath = ''

export function SharedVisitRecorder() {
  const page = usePathname()

  useEffect(() => {
    if (recordedPath === page) return
    recordedPath = page

    void recordSharedPageVisit({
      store: getSharedVisitStore(),
      pathname: window.location.pathname,
      search: window.location.search,
      dispatch: (eventName, detail) => {
        window.dispatchEvent(new CustomEvent(eventName, { detail }))
      },
    }).catch(() => {
      // Shared activity can reconnect without blocking the visual experience.
    })
  }, [page])

  return null
}
