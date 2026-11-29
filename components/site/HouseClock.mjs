'use client'

import { createElement, useEffect, useRef } from 'react'
import { HOUSE_CLOCK, grainedClockPixels } from '../../lib/house-clock.mjs'
import { HOUSE_SHEET } from '../../lib/house-mushroom-heads.mjs'
import { GRAIN_SCALE } from '../../lib/house-grain.mjs'

// The hands of the big clock in the clock room, showing the time in Korea, moved on at the start of every second.
export function HouseClock() {
  const canvasRef = useRef(null)

  useEffect(() => {
    let timer
    const tick = () => {
      const context = canvasRef.current?.getContext('2d')
      if (!context) return
      const now = new Date()
      context.clearRect(0, 0, HOUSE_CLOCK.width * GRAIN_SCALE, HOUSE_CLOCK.height * GRAIN_SCALE)
      grainedClockPixels(now).forEach(([x, y, colour]) => {
        context.fillStyle = colour
        context.fillRect(x, y, 1, 1)
      })
      timer = window.setTimeout(tick, 1000 - now.getMilliseconds())
    }

    tick()
    return () => window.clearTimeout(timer)
  }, [])

  return createElement('canvas', {
    ref: canvasRef,
    className: 'house-clock',
    width: HOUSE_CLOCK.width * GRAIN_SCALE,
    height: HOUSE_CLOCK.height * GRAIN_SCALE,
    style: {
      left: `${(HOUSE_CLOCK.x / HOUSE_SHEET.width) * 100}%`,
      top: `${(HOUSE_CLOCK.y / HOUSE_SHEET.height) * 100}%`,
      width: `${(HOUSE_CLOCK.width / HOUSE_SHEET.width) * 100}%`,
      height: `${(HOUSE_CLOCK.height / HOUSE_SHEET.height) * 100}%`,
    },
    'aria-hidden': 'true',
  })
}
