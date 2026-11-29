'use client'

import { createElement, useEffect, useRef } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import { miniMapLayout, shownShare } from '../../lib/mini-map.mjs'

// Box 6 of the second pages, as the small map of a game (supplied picture): the house map drawn close, and on it a pale
// frame round the part the room is showing now. The frame follows the room's camera as it moves and zooms, and the map
// slides under the box to keep it in sight (miniMapLayout, lib/mini-map.mjs).
const READ_MS = 40

export function StageMiniMap() {
  const boxRef = useRef(null)
  const mapRef = useRef(null)
  const frameRef = useRef(null)

  useEffect(() => {
    const box = boxRef.current
    const sheet = mapRef.current
    const frame = frameRef.current
    if (!box || !sheet || !frame) return undefined
    let request = 0
    let last = 0
    let drawn = ''
    const follow = (now) => {
      request = window.requestAnimationFrame(follow)
      if (now - last < READ_MS) return
      last = now
      const view = document.querySelector('.house-interior-camera-viewport')
      const map = document.querySelector('.house-interior-map-picture')
      const share = view && map ? shownShare(view.getBoundingClientRect(), map.getBoundingClientRect()) : null
      const place = share
        ? [share.left, share.top, share.width, share.height].map((value) => `${(value * 100).toFixed(2)}%`).join(' ')
        : ''
      // (the box's own size, as laid out: the stage's scaling does not change it)
      const size = { width: box.clientWidth, height: box.clientHeight }
      const state = `${place} ${size.width}x${size.height}`
      if (state === drawn || !size.width) return
      drawn = state
      const lie = miniMapLayout(share, size)
      Object.assign(sheet.style, Object.fromEntries(Object.entries(lie).map(([key, value]) => [key, `${value.toFixed(2)}px`])))
      const [left, top, width, height] = place.split(' ')
      frame.hidden = !share
      if (share) Object.assign(frame.style, { left, top, width, height })
    }
    request = window.requestAnimationFrame(follow)
    return () => window.cancelAnimationFrame(request)
  }, [])

  return createElement(
    'div',
    { ref: boxRef, className: 'stage-minimap', role: 'img', 'aria-label': '집 지도, 밝은 네모가 지금 보고 있는 곳' },
    createElement(
      'div',
      { ref: mapRef, className: 'stage-minimap__map' },
      createElement('img', { src: assetPath('media/house-map-room.png'), alt: '', draggable: false }),
      createElement('i', { ref: frameRef, className: 'stage-minimap__view', hidden: true })
    )
  )
}
