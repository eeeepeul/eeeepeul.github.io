import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { hasSeenInfo, infoSeenKey, rememberInfoSeen } from '../lib/info-invite.mjs'
import { StageToolBar } from '../components/site/StageToolBar.mjs'
import { MapGisChrome } from '../components/site/MapGisChrome.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const memory = () => {
  const kept = new Map()
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)) }
}

test('once pressed, a page’s info key is remembered as seen, each page by itself', () => {
  const storage = memory()
  assert.equal(hasSeenInfo('home', storage), false)
  rememberInfoSeen('home', storage)
  assert.equal(hasSeenInfo('home', storage), true)
  assert.equal(hasSeenInfo('second', storage), false)
  assert.notEqual(infoSeenKey('home'), infoSeenKey('second'))
})

test('storage that refuses does not break the key', () => {
  const refusing = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
  assert.equal(hasSeenInfo('home', refusing), false)
  assert.doesNotThrow(() => rememberInfoSeen('home', refusing))
  assert.equal(hasSeenInfo('home', null), false)
})

test('both info keys ask to be pressed, and stop when they are', () => {
  for (const [file, page] of [['../components/site/StageToolBar.mjs', 'second'], ['../components/site/MapGisChrome.mjs', 'home']]) {
    const source = read(file)
    assert.match(source, new RegExp(`useInfoInvite\\('${page}'\\)`))
    assert.match(source, /infoPressed\(\)\s+window\.dispatchEvent\(new CustomEvent\('stage:guide'/)
    assert.match(source, /is-inviting/)
  }
  // the built page does not know the visitor yet, so it starts still
  for (const component of [StageToolBar, MapGisChrome]) assert.doesNotMatch(renderToStaticMarkup(createElement(component)), /is-inviting/)
})

test('the key blinks, and stays lit without blinking for those who ask for less motion', () => {
  const css = read('../app/max-ui.css')
  assert.match(css, /\.stage-tools__tool\.is-inviting\s*\{\s*animation:\s*info-invite-face 1\.2s steps\(1, end\) infinite/)
  // black face, the figure in the face's own colour; no ring spreading round the key
  assert.match(css, /@keyframes info-invite-face\s*\{\s*50%\s*\{\s*background-color:\s*#111;\s*color:\s*var\(--invite-ink\)/)
  assert.match(css, /\.stage-tools__tool\.is-inviting\s*\{\s*--invite-ink:\s*#d4d5c3/)
  assert.doesNotMatch(css, /is-inviting::after|info-invite-ring/)
  assert.match(css, /prefers-reduced-motion: reduce\)\s*\{\s*\.stage-cell--map \.map-gis-tool\.is-inviting,\s*\.stage-tools__tool\.is-inviting\s*\{\s*animation:\s*none/)
})
