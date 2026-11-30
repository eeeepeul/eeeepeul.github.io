'use client'

import { createElement, useEffect, useState } from 'react'
import {
  ROOM_ZOOM_MAX,
  ROOM_ZOOM_MIN,
  ROOM_ZOOM_STEP,
  getRoomZoom,
  setRoomZoom,
  subscribeRoomZoom,
} from '../../lib/room-zoom.mjs'
import { dayBounds, visitsOfDay } from '../../lib/visit-record.mjs'
import { useSharedVisits } from './useSharedVisits.mjs'

// Box 7 of the second pages, the status bar along the bottom, as in a map program: at the left where the view is
// (how near the room is shown, the cell of the map at the middle of the view, whether the camera follows a match
// or looks over the room, and today's visitors, the same number as today's day in the calendar), at the right the two
// keys that make the view further off and nearer. The keys change lib/room-zoom.mjs, which the camera of the room
// follows.
const READ_MS = 120
const COUNT_MS = 30_000

// the number of visitors of the day `now` is in; null until the page knows the time
function useTodayVisitors() {
  const [now, setNow] = useState(null)
  useEffect(() => {
    setNow(Date.now())
    const tick = window.setInterval(() => setNow(Date.now()), COUNT_MS)
    return () => window.clearInterval(tick)
  }, [])
  const date = now === null ? null : new Date(now)
  const day = date && [date.getFullYear(), date.getMonth(), date.getDate()]
  const realTimes = useSharedVisits(day && dayBounds(...day)[0])
  return day && visitsOfDay(realTimes, ...day, now).length
}

export function StageRoomStatus() {
  const [zoom, setZoom] = useState(getRoomZoom())
  const [view, setView] = useState({ x: null, y: null, mode: 'living-room' })
  const visitors = useTodayVisitors()

  useEffect(() => subscribeRoomZoom(setZoom), [])

  useEffect(() => {
    const read = () => {
      const world = document.querySelector('.house-interior-camera-world')
      if (!world) return
      const x = Number(world.dataset.viewX)
      const y = Number(world.dataset.viewY)
      const next = {
        x: Number.isFinite(x) ? Math.round(x) : null,
        y: Number.isFinite(y) ? Math.round(y) : null,
        mode: world.dataset.cameraMode === 'following' ? 'following' : 'living-room',
      }
      setView((current) =>
        current.x === next.x && current.y === next.y && current.mode === next.mode ? current : next
      )
    }
    read()
    const timer = window.setInterval(read, READ_MS)
    return () => window.clearInterval(timer)
  }, [])

  const field = (className, text, label) =>
    createElement('output', { key: className, className: `stage-room-status__field ${className}`, title: label }, text)
  const atMin = zoom <= ROOM_ZOOM_MIN + 0.001
  const atMax = zoom >= ROOM_ZOOM_MAX - 0.001

  return createElement(
    'div',
    { className: 'stage-room-status', role: 'group', 'aria-label': '화면 상태' },
    field('stage-room-status__field--zoom', `${Math.round(zoom * 100)}%`, '확대 정도'),
    field('stage-room-status__field--place', view.x === null ? 'X: --  Y: --' : `X: ${view.x}  Y: ${view.y}`, '보고 있는 위치(칸)'),
    field('stage-room-status__field--mode', view.mode === 'following' ? 'FOLLOW' : 'ROOM', '카메라'),
    field('stage-room-status__field--visitors', `M: ${visitors ?? '--'}`, '오늘 방문자 수'),
    createElement(
      'div',
      { className: 'stage-room-status__keys' },
      createElement(
        'button',
        {
          type: 'button',
          className: 'stage-room-status__key',
          'aria-label': '화면 축소',
          disabled: atMin,
          onClick: () => setRoomZoom(getRoomZoom() / ROOM_ZOOM_STEP),
        },
        '−'
      ),
      createElement(
        'button',
        {
          type: 'button',
          className: 'stage-room-status__key',
          'aria-label': '화면 확대',
          disabled: atMax,
          onClick: () => setRoomZoom(getRoomZoom() * ROOM_ZOOM_STEP),
        },
        '+'
      )
    )
  )
}
