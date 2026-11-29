'use client'

import { createElement, useCallback, useEffect, useRef, useState } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import { captureRoom } from '../../lib/room-capture.mjs'
import { moveRoomLook, pinchStep, releaseRoomLook, wheelZoom } from '../../lib/room-look.mjs'
import { PHOTO_FRAME, PHOTO_TITLE_ART, drawPhotoLayout, photoFileName } from '../../lib/room-photo.mjs'
import { getRoomZoom, setRoomZoom } from '../../lib/room-zoom.mjs'

// The proof shot. The camera key of the tool bar (StageToolBar) puts an upright frame over the room, in the supplied
// layout, and waits: the room goes on living under it, scrolling or pinching zooms and dragging moves about the house
// (lib/room-look.mjs), and the shot is taken when the visitor presses 촬영. A window in the look of the Paint window then shows it, to be
// saved or taken again.

let titleLoading = null
const loadTitle = () => {
  titleLoading ??= new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => {
      titleLoading = null
      resolve(null)
    }
    image.src = assetPath(PHOTO_TITLE_ART.src)
  })
  return titleLoading
}

// what the frame holds, as a picture of the layout's own size
async function makeShot(frame, now) {
  const room = document.querySelector('.house-interior-camera-viewport')
  if (!room || !frame) throw new Error('no room')
  const title = await loadTitle()
  if (!title) throw new Error('no lettering')
  const view = room.getBoundingClientRect()
  const aim = frame.getBoundingClientRect()
  const scale = PHOTO_FRAME.width / aim.width
  const canvas = document.createElement('canvas')
  canvas.width = PHOTO_FRAME.width
  canvas.height = PHOTO_FRAME.height
  const context = canvas.getContext('2d')
  await captureRoom(context, room, {
    x: (view.left - aim.left) * scale,
    y: (view.top - aim.top) * scale,
    width: view.width * scale,
    height: view.height * scale,
  })
  drawPhotoLayout(context, now, title)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('no picture')
  return URL.createObjectURL(blob)
}

// the frame being aimed, the layout over the living room, with the room round it dimmed
function Aim({ frameRef }) {
  const surfaceRef = useRef(null)
  const layoutRef = useRef(null)
  useEffect(() => {
    let gone = false
    let timer = 0
    const draw = async () => {
      const title = await loadTitle()
      const canvas = layoutRef.current
      if (gone || !canvas) return
      const context = canvas.getContext('2d')
      context.clearRect(0, 0, canvas.width, canvas.height)
      drawPhotoLayout(context, new Date(), title)
      // (drawn again now and then, so the day turns with the clock)
      timer = window.setTimeout(draw, 20000)
    }
    void draw()
    return () => {
      gone = true
      window.clearTimeout(timer)
    }
  }, [])

  // over the room, scrolling or two fingers zoom the view and dragging moves it
  useEffect(() => {
    const surface = surfaceRef.current
    // the stage is shown larger or smaller than it is made
    const shown = () => surface.getBoundingClientRect().width / surface.offsetWidth || 1
    const onWheel = (event) => {
      // (the page itself neither scrolls nor goes back)
      event.preventDefault()
      setRoomZoom(getRoomZoom() * wheelZoom(event, window.innerHeight))
    }
    // the fingers (or the mouse) held down on the room, by their number
    const held = new Map()
    const onDown = (event) => {
      if (event.button > 0 || held.size >= 2) return
      event.preventDefault()
      held.set(event.pointerId, { x: event.clientX, y: event.clientY })
      surface.setPointerCapture?.(event.pointerId)
    }
    const onMove = (event) => {
      const last = held.get(event.pointerId)
      if (!last) return
      const before = [...held.values()]
      held.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (held.size === 2) {
        const { factor, dx, dy } = pinchStep(before, [...held.values()])
        setRoomZoom(getRoomZoom() * factor)
        moveRoomLook(dx / shown(), dy / shown())
        return
      }
      // the house is pulled along with the hand, so the view goes the other way
      moveRoomLook((last.x - event.clientX) / shown(), (last.y - event.clientY) / shown())
    }
    const onUp = (event) => {
      held.delete(event.pointerId)
    }
    surface.addEventListener('wheel', onWheel, { passive: false })
    surface.addEventListener('pointerdown', onDown)
    surface.addEventListener('pointermove', onMove)
    surface.addEventListener('pointerup', onUp)
    surface.addEventListener('pointercancel', onUp)
    return () => {
      surface.removeEventListener('wheel', onWheel)
      surface.removeEventListener('pointerdown', onDown)
      surface.removeEventListener('pointermove', onMove)
      surface.removeEventListener('pointerup', onUp)
      surface.removeEventListener('pointercancel', onUp)
    }
  }, [])

  return createElement(
    'div',
    { ref: surfaceRef, className: 'stage-photo__surface' },
    createElement(
      'div',
      { ref: frameRef, className: 'stage-photo__aim' },
      createElement('canvas', { ref: layoutRef, width: PHOTO_FRAME.width, height: PHOTO_FRAME.height, 'aria-hidden': 'true' })
    )
  )
}

export function StagePhoto() {
  // null while closed; { ready } while the frame waits; then { url, name } of the shot, or { failed }
  const [shot, setShot] = useState(null)
  const [flash, setFlash] = useState(0)
  const frameRef = useRef(null)
  const busy = useRef(false)
  const url = useRef(null)
  const open = useRef(false)
  // how near the room was shown before the camera was taken up
  const zoomBefore = useRef(1)

  const drop = () => {
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = null
  }
  const show = useCallback((next) => {
    open.current = Boolean(next)
    setShot(next)
  }, [])
  const close = useCallback(() => {
    drop()
    // the camera goes back to its own looking, as near as it was
    releaseRoomLook()
    setRoomZoom(zoomBefore.current)
    show(null)
  }, [show])
  const aim = useCallback(() => {
    drop()
    show({ ready: true })
  }, [show])
  const take = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    const now = new Date()
    try {
      const made = await makeShot(frameRef.current, now)
      // (closed while it was being made: it is not shown)
      if (!open.current) {
        URL.revokeObjectURL(made)
        return
      }
      drop()
      url.current = made
      setFlash((count) => count + 1)
      show({ url: made, name: photoFileName(now) })
    } catch {
      if (open.current) show({ failed: true })
    } finally {
      busy.current = false
    }
  }, [show])

  useEffect(() => {
    // the camera key puts the frame up, and closes it (or the shot's window) when pressed again
    const onKeyPress = () => {
      if (open.current) return close()
      zoomBefore.current = getRoomZoom()
      return aim()
    }
    window.addEventListener('stage:take-photo', onKeyPress)
    return () => {
      window.removeEventListener('stage:take-photo', onKeyPress)
      drop()
    }
  }, [aim, close])

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('stage:photo-state', { detail: { open: Boolean(shot) } }))
    if (!shot) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shot, close])

  if (!shot) return null

  const key = (label, onClick, more = {}) =>
    createElement('button', { type: 'button', className: 'stage-photo__key', onClick, ...more }, label)

  if (shot.ready) {
    return createElement(
      'div',
      { className: 'stage-photo stage-photo--ready' },
      createElement(Aim, { frameRef }),
      // how to look about, said over the top of the frame while it waits (it is gone once the shot is taken)
      createElement('p', { className: 'stage-photo__hint' }, '스크롤하거나 끌어서 둘러보기'),
      createElement(
        'div',
        { className: 'stage-photo__bar', role: 'group', 'aria-label': '인증샷 촬영' },
        key('촬영', take, { className: 'stage-photo__key stage-photo__key--shoot', autoFocus: true }),
        key('닫기', close)
      )
    )
  }

  return createElement(
    'div',
    { className: 'stage-photo' },
    createElement('i', { key: flash, className: 'stage-photo__flash', 'aria-hidden': 'true' }),
    createElement(
      'div',
      { className: 'stage-photo__window', role: 'dialog', 'aria-label': '인증샷' },
      createElement(
        'div',
        { className: 'stage-photo__title' },
        createElement('span', null, '인증샷'),
        createElement('button', { type: 'button', className: 'stage-photo__x', 'aria-label': '닫기', onClick: close }, '×')
      ),
      shot.failed
        ? createElement('p', { className: 'stage-photo__failed' }, '사진을 만들지 못했어요. 다시 찍어 주세요.')
        : createElement('img', { className: 'stage-photo__picture', src: shot.url, alt: '방금 찍은 인증샷' }),
      createElement(
        'div',
        { className: 'stage-photo__keys' },
        shot.failed ? null : createElement('a', { className: 'stage-photo__key', href: shot.url, download: shot.name }, '저장'),
        key('다시 찍기', aim),
        key('닫기', close)
      )
    )
  )
}
