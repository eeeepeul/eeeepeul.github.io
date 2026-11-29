'use client'

import { createElement, useEffect, useState } from 'react'
import { dayBounds, latestWeekday, visitsOfDay } from '../../lib/visit-record.mjs'
import { useSharedVisits } from './useSharedVisits.mjs'

// Cell 5: the visitor record. A clock, the number of visits, a day of the week, and under them three rows of black bars,
// one for each visit of that day at its time (the rows are the day's three thirds), with pale blocks behind the stretches
// where many came at once. The visits are the real ones together with a made-up crowd (lib/visit-record.mjs), the same that
// the calendar of the second pages counts. For today the rows read as one rolling day: what is before the cursor is today,
// what is after it is the same hours of the day before. Another day of the week shows the latest such day, whole.
const ROW_WIDTH = 744
const ROW_HEIGHT = 82
const ROW_TOPS = [8, 92, 176]
// the days of the week in three capital letters, Monday first; the one that opens is today's
const RANGES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
const BAR_WIDTHS = [4, 4, 4, 6, 6, 8, 8, 10, 12, 14, 20, 28]
// visits this near each other (in the chart's units, about eight minutes) are one stretch; a stretch of so many gets a block
const NEAR = 12
const BUSY = 5

// where a visit stands: along the three rows as one line, and as wide as its time draws (always the same for a visit)
export function visitBars(times, dayStart, dayEnd) {
  return times.map((time) => ({
    at: ((time - dayStart) / (dayEnd - dayStart)) * ROW_WIDTH * 3,
    width: BAR_WIDTHS[Math.abs(Math.floor(time / 7) * 31) % BAR_WIDTHS.length],
  }))
}

// the stretches where many came at once, each within one row
export function busyBlocks(bars) {
  const blocks = []
  let run = []
  const close = () => {
    if (run.length >= BUSY) blocks.push({ x0: run[0].at, x1: run[run.length - 1].at + run[run.length - 1].width })
    run = []
  }
  for (const bar of bars) {
    const last = run[run.length - 1]
    if (last && (bar.at - last.at > NEAR || Math.floor(bar.at / ROW_WIDTH) !== Math.floor(last.at / ROW_WIDTH))) close()
    run.push(bar)
  }
  close()
  return blocks
}

const rowOf = (at) => Math.min(2, Math.floor(at / ROW_WIDTH))

function clock(date) {
  const two = (value) => String(value).padStart(2, '0')
  return `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`
}

export function StageVisitors() {
  const [range, setRange] = useState(0)
  const [open, setOpen] = useState(false)
  const [now, setNow] = useState(null)
  // the real visits of the last week and a day (the days the record can show)
  const [since, setSince] = useState(null)
  const realTimes = useSharedVisits(since)

  useEffect(() => {
    const first = new Date()
    setNow(first)
    // it opens on today's day of the week (Monday is 0)
    setRange((first.getDay() + 6) % 7)
    setSince(new Date(first.getFullYear(), first.getMonth(), first.getDate() - 8).getTime())
    const tick = window.setInterval(() => setNow(new Date()), 1000)
    return () => {
      window.clearInterval(tick)
    }
  }, [])

  const nowMs = now ? now.getTime() : 0
  const isToday = !now || range === (now.getDay() + 6) % 7
  const date = now ? latestWeekday(range, now) : null
  // the bars of a day, as the visits up to now stand
  const barsOf = (day) => {
    const [start, end] = dayBounds(day.getFullYear(), day.getMonth(), day.getDate())
    return visitBars(visitsOfDay(realTimes, day.getFullYear(), day.getMonth(), day.getDate(), nowMs), start, end)
  }
  const shownDay = date ? barsOf(date) : []
  const cursor = date && isToday ? ((nowMs - dayBounds(date.getFullYear(), date.getMonth(), date.getDate())[0]) / 86_400_000) * ROW_WIDTH * 3 : null
  // today: what is past the cursor is still the day before
  const dayBefore = cursor === null ? [] : barsOf(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1)).filter((bar) => bar.at > cursor)
  const bars = [...shownDay, ...dayBefore]
  const blocks = [...busyBlocks(shownDay), ...busyBlocks(dayBefore)]
  const cursorRow = cursor === null ? 0 : rowOf(cursor)
  const cursorX = cursor === null ? 0 : cursor - cursorRow * ROW_WIDTH

  // The number beside Active: the visits of the day shown (today's so far), the same as the calendar's for that day.
  const active = now ? String(shownDay.length) : '--'

  return createElement(
    'div',
    { className: 'visitors' },
    createElement(
      'header',
      { className: 'visitors-bar' },
      createElement('time', { className: 'visitors-chip visitors-time' }, now ? clock(now) : '--:--:--'),
      createElement(
        'span',
        { className: 'visitors-chip visitors-active', 'aria-live': 'polite' },
        createElement('span', null, 'Active :'),
        createElement('strong', null, active)
      ),
      createElement(
        'div',
        { className: 'visitors-range', onBlur: (event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) } },
        createElement(
          'button',
          {
            type: 'button',
            className: 'visitors-chip visitors-select',
            'aria-haspopup': 'listbox',
            'aria-expanded': open,
            'aria-label': `방문 기록 요일, 현재 ${RANGES[range]}`,
            onClick: () => setOpen((value) => !value),
          },
          createElement('span', null, RANGES[range]),
          createElement(
            'svg',
            { viewBox: '0 0 14 8', width: 14, height: 8, 'aria-hidden': 'true' },
            createElement('path', { d: 'M1 1l6 6 6-6', fill: 'none', stroke: '#967666', strokeWidth: 2 })
          )
        ),
        open
          ? createElement(
              'ul',
              { className: 'visitors-menu', role: 'listbox' },
              RANGES.map((item, index) =>
                createElement(
                  'li',
                  { key: item, role: 'option', 'aria-selected': index === range },
                  createElement(
                    'button',
                    {
                      type: 'button',
                      onClick: () => {
                        setRange(index)
                        setOpen(false)
                      },
                    },
                    item
                  )
                )
              )
            )
          : null
      )
    ),
    createElement(
      'svg',
      {
        className: 'visitors-chart',
        viewBox: `0 0 760 266`,
        preserveAspectRatio: 'none',
        role: 'img',
        'aria-label': '시간대별 방문 기록',
      },
      blocks.map((block, index) =>
        createElement('rect', {
          key: `block-${index}`,
          x: 6 + block.x0 - rowOf(block.x0) * ROW_WIDTH,
          y: ROW_TOPS[rowOf(block.x0)],
          width: block.x1 - block.x0,
          height: ROW_HEIGHT,
          // (the chart lies above the page's grey sheets, so these are the colours as they are seen: the
          // blocks the palette's brown, the bars and the cursor the greys they showed in before)
          fill: '#b0a899',
        })
      ),
      bars.map((bar, index) =>
        createElement('rect', {
          key: `bar-${index}`,
          x: 6 + bar.at - rowOf(bar.at) * ROW_WIDTH,
          y: ROW_TOPS[rowOf(bar.at)],
          width: bar.width,
          height: ROW_HEIGHT,
          fill: '#151412',
        })
      ),
      cursor !== null
        ? createElement('rect', {
            x: 6 + cursorX,
            y: ROW_TOPS[cursorRow],
            width: 5,
            height: ROW_HEIGHT,
            fill: '#31302b',
          })
        : null
    )
  )
}
