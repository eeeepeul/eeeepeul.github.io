'use client'

import { useEffect, useState } from 'react'
import { hasSeenInfo, rememberInfoSeen } from '../../lib/info-invite.mjs'

// [whether the page's info key is to blink, what to call when it is pressed]. It starts still (the page is built without
// knowing the visitor) and begins to blink once the browser says the key was never pressed.
export function useInfoInvite(page) {
  const [inviting, setInviting] = useState(false)
  useEffect(() => {
    setInviting(!hasSeenInfo(page))
  }, [page])

  const pressed = () => {
    setInviting(false)
    rememberInfoSeen(page)
  }
  return [inviting, pressed]
}
