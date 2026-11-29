'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import { isMusicPlaying } from '../../lib/stage-music.mjs'

// While a song is playing, a link to the room of the second pages changes the page without loading it anew, so the song
// goes on without a break (lib/stage-music.mjs). With no song playing the link works as links do.
export function NavigationBridge() {
  const router = useRouter()

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!link || (link.target && link.target !== '_self') || !isMusicPlaying()) return
      const to = new URL(link.href, window.location.href)
      const base = assetPath('').replace(/\/$/, '')
      const path = to.pathname.startsWith(base) ? to.pathname.slice(base.length) : ''
      if (to.origin !== window.location.origin || !/^\/second\/?$/.test(path)) return
      event.preventDefault()
      router.push('/second/')
    }

    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [router])

  return null
}
