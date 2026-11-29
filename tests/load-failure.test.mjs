import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isMissingCode, takeReload } from '../lib/load-failure.mjs'

const gone = Object.assign(new Error('Loading chunk 933 failed.\n(error: https://x/_next/static/chunks/933-a.js)'), { name: 'ChunkLoadError' })
const shelf = () => {
  const kept = new Map()
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) }
}

test('code that could not be loaded is told apart from other errors', () => {
  assert.ok(isMissingCode(gone))
  assert.ok(isMissingCode(new Error('Failed to fetch dynamically imported module: https://x/a.js')))
  assert.ok(!isMissingCode(new TypeError("Cannot read properties of undefined (reading 'x')")))
})

test('the page loads itself again once for missing code, and does not go round', () => {
  const storage = shelf()
  assert.equal(takeReload(gone, storage, 100_000), true)
  assert.equal(takeReload(gone, storage, 105_000), false)
  assert.equal(takeReload(gone, storage, 200_000), true)
  assert.equal(takeReload(new Error('other'), shelf(), 100_000), false)
  const shut = { getItem: () => { throw new Error('shut') }, setItem: () => {} }
  assert.equal(takeReload(gone, shut, 100_000), false)
})

test('a phone held upright is also told that a computer is recommended', () => {
  const notice = readFileSync(new URL('../components/site/RotateNotice.tsx', import.meta.url), 'utf8')
  assert.match(notice, /rotate-notice__pc">PC에서 접속하는 것을 권장합니다</)
})
