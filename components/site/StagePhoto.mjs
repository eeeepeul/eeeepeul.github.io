'use client'

import { createElement, useCallback, useEffect, useRef, useState } from 'react'
import { readMyThought } from '../../lib/match-thoughts.mjs'
import { captureRoom } from '../../lib/room-capture.mjs'
import { PHOTO_FRAME, PHOTO_TITLE, photoFileName, photoStamp, wrapWords } from '../../lib/room-photo.mjs'

// The proof shot: the camera key of the tool bar (StageToolBar) takes a picture of what the room is showing, and a
// window over the room (in the look of the Paint window) shows it, to be saved or taken again. The picture stands in a
// pale frame with the house's name, the day and the time, and what the visitor last wrote.
const FONT = "'Pretendard', 'Apple SD Gothic Neo', 'Helvetica Neue', Arial, sans-serif"

async function makeShot(now) {
  const room = document.querySelector('.house-interior-camera-viewport')
  if (!room) throw new Error('no room')
  const view = room.getBoundingClientRect()
  const { width, border, band } = PHOTO_FRAME
  const height = Math.round((width * view.height) / view.width)
  const canvas = document.createElement('canvas')
  canvas.width = width + border * 2
  canvas.height = height + border + band
  const context = canvas.getContext('2d')
  context.fillStyle = '#eceddf'
  context.fillRect(0, 0, canvas.width, canvas.height)
  await captureRoom(context, room, { x: border, y: border, width, height })
  context.strokeStyle = '#151412'
  context.lineWidth = 3
  context.strokeRect(border, border, width, height)
  context.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3)

  await document.fonts?.load(`700 52px Pretendard`).catch(() => {})
  const top = border + height
  context.textBaseline = 'alphabetic'
  context.textAlign = 'left'
  context.fillStyle = '#1b1b1a'
  context.font = `700 54px ${FONT}`
  context.fillText(PHOTO_TITLE, border, top + 92)
  context.fillStyle = '#595a52'
  context.font = `400 32px ${FONT}`
  context.fillText(photoStamp(now), border, top + 146)
  const words = readMyThought()
  if (words) {
    context.textAlign = 'right'
    context.fillStyle = '#1b1b1a'
    context.font = `400 40px ${FONT}`
    const lines = wrapWords(`“${words}”`, width * 0.52, (text) => context.measureText(text).width)
    lines.forEach((line, index) => context.fillText(line, canvas.width - border, top + (lines.length > 1 ? 86 : 116) + index * 56))
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('no picture')
  return URL.createObjectURL(blob)
}

export function StagePhoto() {
  // null while closed; then { url, name } of the shot, or { failed } when it could not be made
  const [shot, setShot] = useState(null)
  const [flash, setFlash] = useState(0)
  const busy = useRef(false)
  const url = useRef(null)

  const drop = () => {
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = null
  }
  const close = useCallback(() => {
    drop()
    setShot(null)
  }, [])
  const take = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    const now = new Date()
    try {
      const made = await makeShot(now)
      drop()
      url.current = made
      setFlash((count) => count + 1)
      setShot({ url: made, name: photoFileName(now) })
    } catch {
      setShot({ failed: true })
    } finally {
      busy.current = false
    }
  }, [])

  useEffect(() => {
    // the camera key takes a shot, and closes the window when it is already open
    const onKeyPress = () => (url.current ? close() : take())
    window.addEventListener('stage:take-photo', onKeyPress)
    return () => {
      window.removeEventListener('stage:take-photo', onKeyPress)
      drop()
    }
  }, [take, close])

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
        createElement('button', { type: 'button', className: 'stage-photo__key', onClick: take }, '다시 찍기'),
        createElement('button', { type: 'button', className: 'stage-photo__key', onClick: close }, '닫기')
      )
    )
  )
}
