import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FAKE_DAY_LEAST, FAKE_DAY_MOST, STACK_LAYERS, dayBounds, dayStack, fakeVisitTimes, latestWeekday, monthVisitCounts, visitsOfDay } from '../lib/visit-record.mjs'
import { busyBlocks, visitBars } from '../components/site/StageVisitors.mjs'

const later = new Date(2026, 11, 31, 23, 59).getTime()

test('a day has the same made-up crowd every time, within its day and its limits', () => {
  const first = fakeVisitTimes(2026, 10, 20)
  assert.deepEqual(fakeVisitTimes(2026, 10, 20), first)
  assert.notDeepEqual(fakeVisitTimes(2026, 10, 21), first)
  const [start, end] = dayBounds(2026, 10, 20)
  assert.ok(first.length >= FAKE_DAY_LEAST && first.length <= FAKE_DAY_MOST)
  assert.ok(first.every((time) => time >= start && time < end))
})

test('the real visits of a day are added to the made-up ones', () => {
  const [start] = dayBounds(2026, 10, 20)
  const made = visitsOfDay([], 2026, 10, 20, later).length
  assert.equal(visitsOfDay([start + 1000, start + 2000, start - 1000], 2026, 10, 20, later).length, made + 2)
})

test('nothing is counted later than now, or before the record began', () => {
  const [start] = dayBounds(2026, 10, 20)
  const noon = start + 12 * 3600 * 1000
  assert.ok(visitsOfDay([noon + 5000], 2026, 10, 20, noon).every((time) => time <= noon))
  assert.equal(visitsOfDay([], 2026, 10, 21, noon).length, 0)
  assert.equal(visitsOfDay([], 2026, 6, 1, later).length, 0)
})

test('the calendar and the visitor record give a day the same number', () => {
  const [start] = dayBounds(2026, 10, 20)
  const real = [start + 60_000]
  const counts = monthVisitCounts(real, 2026, 10, later)
  assert.equal(Object.keys(counts).length, 30)
  assert.equal(counts[20], visitsOfDay(real, 2026, 10, 20, later).length)
  for (const source of ['StageCalendar', 'StageVisitors']) {
    const code = readFileSync(new URL(`../components/site/${source}.mjs`, import.meta.url), 'utf8')
    assert.match(code, /from '\.\.\/\.\.\/lib\/visit-record\.mjs'/)
    assert.match(code, /useSharedVisits\(/)
  }
})

test('a day of the week means the latest such day, today or before', () => {
  const sunday = new Date(2026, 10, 29, 15)
  assert.equal(latestWeekday(6, sunday).getDate(), 29)
  assert.equal(latestWeekday(0, sunday).getDate(), 23)
  const monday = new Date(2026, 10, 30, 1)
  assert.equal(latestWeekday(0, monday).getDate(), 30)
  assert.equal(latestWeekday(6, monday).getDate(), 29)
})

test('each visit is a bar at its time, and a crowd of five or more gets a block', () => {
  const bars = visitBars([0, 500, 1000], 0, 1000)
  assert.deepEqual(bars.map((bar) => Math.round(bar.at)), [0, 1116, 2232])
  const close = [0, 1, 2, 3, 4].map((step) => ({ at: 100 + step * 5, width: 4 }))
  assert.deepEqual(busyBlocks(close), [{ x0: 100, x1: 124 }])
  assert.deepEqual(busyBlocks(close.slice(0, 4)), [])
})

test('a day’s barcode is stacked upward: a bar for each layer with visits, thicker and marked busy where more came', () => {
  const [start, end] = dayBounds(2026, 10, 20)
  const layer = (end - start) / STACK_LAYERS
  const bars = dayStack([start + 1000, ...Array.from({ length: 6 }, (_, index) => start + 3 * layer + index * 1000), end - 1000], start, end)
  assert.equal(bars.length, 3)
  assert.deepEqual(bars.map((bar) => bar.busy), [false, true, false])
  assert.ok(bars[1].height > bars[0].height)
  // the earliest lies lowest
  assert.ok(bars[0].y > bars[1].y && bars[1].y > bars[2].y)
  assert.ok(bars.every((bar) => bar.y >= bar.from - 1e-9 && bar.y + bar.height <= bar.to + 1e-9 && bar.to <= 100 + 1e-9))
  assert.deepEqual(dayStack([], start, end), [])
})
