'use client'

import { useEffect, useState } from 'react'
import { startSharedVisitFeed } from '../../lib/shared-visits.mjs'
import { getSharedVisitStore } from '../../lib/supabase-browser.mjs'

// The times of the real visits since `sinceMs`, kept up to date while the page is open. None until they have arrived, and
// none when the shared store is not set up (as on the development server). `sinceMs` null: nothing is asked for yet.
export function useSharedVisits(sinceMs) {
  const [times, setTimes] = useState([])
  useEffect(() => {
    if (sinceMs === null) return undefined
    const feed = startSharedVisitFeed({
      store: getSharedVisitStore(),
      getSinceMs: () => sinceMs,
      onVisits: (visits) => setTimes(visits.map((visit) => visit.visitedAt)),
    })
    return () => {
      void feed.cleanup()
    }
  }, [sinceMs])
  return times
}
