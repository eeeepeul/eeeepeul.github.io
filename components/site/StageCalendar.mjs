'use client'

import { createElement, useEffect, useRef, useState } from 'react'
import { getDayFills } from '../../lib/calendar-visitors.mjs'
import { STACK_LAYERS, dayBounds, dayStack, monthVisitCounts, visitsOfDay } from '../../lib/visit-record.mjs'
import { useSharedVisits } from './useSharedVisits.mjs'

// Box 2 of the second pages, in the look of the classic Windows date picker (supplied picture), in the colours of the
// main screen: a month box (the month in plain ink, with its drop-down key that opens the list of the twelve months) and
// a year box (with its two small keys, one year up and one year down), under them a field with the days in five
// columns. Each day's square is filled from the bottom as far as that day's visitors reach (lib/calendar-visitors.mjs),
// with bars stacked upward for the times they came, a barcode like the home page's visitor record (dayStack,
// lib/visit-record.mjs).
// It is drawn 344 x 636 and made to fit its box (see .stage-calendar in globals.css).
// A day's visitors are the real visits together with a made-up crowd (lib/visit-record.mjs), the same number the home
// page's visitor record shows for that day; days to come are empty. It opens on the present month.
export const CALENDAR_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const CALENDAR_FIRST_YEAR = 1970
export const CALENDAR_LAST_YEAR = 2100
export const CALENDAR_START = { year: 2026, month: 10 }

export function getDaysInMonth(year, month) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
}

// the barcode of one day's visits, stacked as high as the square is filled (so the bars keep one spacing in every
// square), with a pale block behind the layers where many came
function DayCode({ times, year, month, day, fill }) {
  const [start, end] = dayBounds(year, month, day)
  const bars = dayStack(times, start, end, Math.max(2, Math.round(fill * STACK_LAYERS)))
  return createElement(
    'svg',
    { className: 'stage-calendar__code', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' },
    bars
      .filter((bar) => bar.busy)
      .map((bar) => createElement('rect', { key: `block-${bar.from}`, className: 'stage-calendar__block', x: 0, y: bar.from, width: 100, height: bar.to - bar.from })),
    bars.map((bar) => createElement('rect', { key: `bar-${bar.from}`, x: 0, y: bar.y, width: 100, height: bar.height }))
  )
}

export function StageCalendar() {
  const [shown, setShown] = useState(CALENDAR_START)
  // the present time, once the calendar is on the page (the server and the first paint count nobody)
  const [now, setNow] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const rootRef = useRef(null)
  const { year, month } = shown
  const days = getDaysInMonth(year, month)
  const realTimes = useSharedVisits(now === null ? null : new Date(year, month, 1).getTime())
  const counts = now === null ? {} : monthVisitCounts(realTimes, year, month, now)
  const fills = getDayFills(counts, days)
  const label = `${year} ${CALENDAR_MONTHS[month]}`

  useEffect(() => {
    const first = new Date()
    setShown({ year: first.getFullYear(), month: first.getMonth() })
    setNow(first.getTime())
    const tick = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(tick)
  }, [])

  useEffect(() => {
    if (!menuOpen) return undefined
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const moveYear = (step) =>
    setShown((current) => ({
      ...current,
      year: Math.min(CALENDAR_LAST_YEAR, Math.max(CALENDAR_FIRST_YEAR, current.year + step)),
    }))

  return createElement(
    'div',
    {
      ref: rootRef,
      className: 'stage-calendar',
      role: 'group',
      'aria-label': '달력, 날짜별 누적 방문자',
    },
    createElement(
      'div',
      { className: 'stage-calendar__bar', role: 'group', 'aria-label': label },
      createElement(
        'span',
        { className: 'stage-calendar__month' },
        createElement('b', { onClick: () => setMenuOpen((open) => !open) }, CALENDAR_MONTHS[month]),
        createElement('button', {
          type: 'button',
          className: 'stage-calendar__key stage-calendar__key--drop',
          'aria-label': '달 고르기',
          'aria-haspopup': 'listbox',
          'aria-expanded': menuOpen,
          onClick: () => setMenuOpen((open) => !open),
        })
      ),
      createElement(
        'span',
        { className: 'stage-calendar__year' },
        createElement('b', null, String(year)),
        createElement('button', {
          type: 'button',
          className: 'stage-calendar__key stage-calendar__key--up',
          'aria-label': '해 늘리기',
          disabled: year >= CALENDAR_LAST_YEAR,
          onClick: () => moveYear(1),
        }),
        createElement('button', {
          type: 'button',
          className: 'stage-calendar__key stage-calendar__key--down',
          'aria-label': '해 줄이기',
          disabled: year <= CALENDAR_FIRST_YEAR,
          onClick: () => moveYear(-1),
        })
      )
    ),
    menuOpen
      ? createElement(
          'ul',
          { className: 'stage-calendar__menu', role: 'listbox', 'aria-label': '달' },
          CALENDAR_MONTHS.map((name, index) =>
            createElement(
              'li',
              { key: name, role: 'option', 'aria-selected': index === month },
              createElement(
                'button',
                {
                  type: 'button',
                  className: index === month ? 'is-current' : undefined,
                  onClick: () => {
                    setShown((current) => ({ ...current, month: index }))
                    setMenuOpen(false)
                  },
                },
                name
              )
            )
          )
        )
      : null,
    createElement(
      'ol',
      { className: 'stage-calendar__days' },
      fills.map((fill, index) => {
        const day = index + 1
        const count = Number(counts[day]) || 0
        return createElement(
          'li',
          {
            key: day,
            className: `stage-calendar__day${fill >= 1 ? ' is-full' : ''}`,
            'data-day': day,
            'data-visitors': count,
            style: { '--fill': fill },
            'aria-label': `${day}일, 방문자 ${count}명`,
          },
          createElement('span', { className: 'stage-calendar__number', 'aria-hidden': 'true' }, day),
          count ? createElement(DayCode, { times: visitsOfDay(realTimes, year, month, day, now), year, month, day, fill }) : null
        )
      })
    )
  )
}
