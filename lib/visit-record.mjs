// The visits shown by the home page's visitor record (cell 5, StageVisitors) and by the calendar of the second pages
// (box 2, StageCalendar). Both count the same thing, so a day has the same number in both: the real visits the site has
// recorded (shared-visits.mjs) together with a made-up crowd. The made-up visits of a day are drawn from the date, so they
// are the same for everyone and on every page. A day is the visitor's own calendar day. Nothing is counted before the
// record began, or later than now.
import { VISITOR_TIMELINE_START_MS } from './visitor-activity.mjs'

export const FAKE_DAY_LEAST = 24
export const FAKE_DAY_MOST = 90

function random(seed) {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

// the first moment of a day and of the day after it (month 0 to 11; the day may run over the month's end)
export function dayBounds(year, month, day) {
  return [new Date(year, month, day).getTime(), new Date(year, month, day + 1).getTime()]
}

// the made-up visits of a whole day, as times in order: some come in busy stretches, the rest at any hour
export function fakeVisitTimes(year, month, day) {
  const [start, end] = dayBounds(year, month, day)
  const date = new Date(start)
  const rand = random(date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate())
  const count = FAKE_DAY_LEAST + Math.floor(rand() ** 2 * (FAKE_DAY_MOST - FAKE_DAY_LEAST + 1))
  const length = end - start
  const busy = Array.from({ length: 2 + Math.floor(rand() * 3) }, () => {
    const width = length * (0.015 + rand() * 0.035)
    return [start + rand() * (length - width), width]
  })
  return Array.from({ length: count }, () => {
    if (rand() < 0.45) {
      const [from, width] = busy[Math.floor(rand() * busy.length)]
      return Math.floor(from + rand() * width)
    }
    return Math.floor(start + rand() * length)
  }).sort((a, b) => a - b)
}

// all the visits of a day up to now, made-up and real together, as times in order
export function visitsOfDay(realTimes, year, month, day, nowMs) {
  const [start, end] = dayBounds(year, month, day)
  const counted = (time) => time >= start && time < end && time >= VISITOR_TIMELINE_START_MS && time <= nowMs
  return [...fakeVisitTimes(year, month, day), ...(realTimes ?? [])].filter(counted).sort((a, b) => a - b)
}

// the number of visits of each day of a month, by the day of the month
export function monthVisitCounts(realTimes, year, month, nowMs) {
  const days = new Date(year, month + 1, 0).getDate()
  return Object.fromEntries(
    Array.from({ length: days }, (_, index) => [index + 1, visitsOfDay(realTimes, year, month, index + 1, nowMs).length])
  )
}

// A day as a small barcode lying on its side (the calendar's squares): bars stacked from the bottom up, the earliest the
// lowest. The day is cut into as many layers as the square has room for; a layer with visits has a bar, the thicker the
// more came compared with the day's average, and a layer where many came at once is marked busy. y and height are in
// hundredths of the stack, y measured from its top.
export const STACK_LAYERS = 12 // in a full square
export const STACK_BUSY = 1.6 // times the average

export function dayStack(times, start, end, layers = STACK_LAYERS) {
  const found = Array.from({ length: layers }, () => ({ count: 0, first: 0 }))
  for (const time of times) {
    const layer = found[Math.min(layers - 1, Math.max(0, Math.floor(((time - start) / (end - start)) * layers)))]
    if (!layer.count) layer.first = time
    layer.count += 1
  }
  const thick = 100 / layers
  const average = times.length / layers
  return found.flatMap(({ count, first }, index) => {
    if (!count) return []
    const share = count / average
    const busy = share >= STACK_BUSY
    const height = thick * (busy ? 0.72 : Math.min(0.56, Math.max(0.2, 0.1 + 0.32 * share)))
    const top = 100 - (index + 1) * thick
    // (where in its layer the bar lies is drawn from the time of its first visit, so the gaps are uneven)
    const y = top + (thick - height) * ((Math.floor(first / 1000) % 5) / 4)
    return [{ y, height, from: top, to: top + thick, busy }]
  })
}

// the latest day, today or before, that is this day of the week (0 is Monday)
export function latestWeekday(weekday, now) {
  const back = (((now.getDay() + 6) % 7) - weekday + 7) % 7
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)
}
