import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { CustomSidebarContent } from '../components/site/CustomSidebarContent.mjs'
import { FollowingCharacterWorld } from '../components/site/FollowingCharacterWorld.mjs'
import {
  MY_THOUGHT_KEY,
  NPC_THOUGHTS,
  OPENED_AT,
  THOUGHT_LENGTH,
  cleanThought,
  drawForSilent,
  isFromBeforeOpening,
  drawThoughts,
  readMatchThoughts,
  readMyThought,
  rememberMatchThought,
  saveMyThought,
  subscribeMyThought,
} from '../lib/match-thoughts.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the room’s own matches each draw one of the lines, no two the same', () => {
  assert.equal(NPC_THOUGHTS.length, 13)
  assert.ok(NPC_THOUGHTS.includes('이거 뭐임 귀엽다'))
  assert.ok(NPC_THOUGHTS.includes('택배 뜯음. 택배 또 시킴.') && NPC_THOUGHTS.includes('아 맞다 빨래'))
  const ids = ['npc-1', 'npc-2', 'npc-3', 'npc-4', 'npc-5', 'npc-6']
  for (const random of [() => 0, () => 0.999999, Math.random]) {
    const drawn = drawThoughts(ids, random)
    assert.deepEqual(Object.keys(drawn), ids)
    assert.equal(new Set(Object.values(drawn)).size, 6)
    assert.ok(Object.values(drawn).every((line) => NPC_THOUGHTS.includes(line)))
  }
  // with more matches than lines, the lines come round again
  assert.equal(Object.values(drawThoughts(Array.from({ length: 15 }, (_, i) => i))).filter(Boolean).length, 15)
})

test('what the visitor wrote last is kept, tidied, and told to whoever listens', () => {
  const kept = new Map()
  globalThis.localStorage = {
    getItem: (key) => (kept.has(key) ? kept.get(key) : null),
    setItem: (key, value) => kept.set(key, value),
    removeItem: (key) => kept.delete(key),
  }
  const heard = []
  const stop = subscribeMyThought((words) => heard.push(words))
  saveMyThought('  산책\n다녀옴  ')
  assert.equal(readMyThought(), '산책 다녀옴')
  assert.equal(kept.get(MY_THOUGHT_KEY), '산책 다녀옴')
  saveMyThought('')
  assert.equal(readMyThought(), '')
  stop()
  saveMyThought('다음')
  assert.deepEqual(heard, ['산책 다녀옴', ''])
  assert.equal(cleanThought('가'.repeat(200)).length, THOUGHT_LENGTH)
  rememberMatchThought('shared-character-7', '졸림')
  assert.deepEqual(readMatchThoughts(), { 'shared-character-7': '졸림' })
  delete globalThis.localStorage
})

test('a match shows its words over its head, as plain text', () => {
  const html = renderToStaticMarkup(
    createElement(FollowingCharacterWorld, {
      characterIds: ['one', 'two'],
      characterCustomizations: Object.fromEntries(['one', 'two'].map((id) => [id, { 'match-color': 0, expression: 0, 'flame-color': 0, 'flame-shape': 0, shoes: 0 }])),
      characterThoughts: { one: '<b>아 맞다 빨래</b>' },
      cameraWorldRef: { current: null },
      viewportRef: { current: null },
    })
  )
  assert.equal(html.match(/class="wandering-character-thought"/g).length, 1)
  assert.match(html, /class="wandering-character-thought">&lt;b&gt;아 맞다 빨래&lt;\/b&gt;<\/span>/)
  assert.match(read('../app/globals.css'), /\.wandering-character-thought\s*\{[^}]*font-size:\s*16px/)
  // white words alone: no box round them
  const [, rule] = read('../app/globals.css').match(/\n\.wandering-character-thought\s*\{([^}]*)\}/)
  assert.match(rule, /color:\s*#fff;/)
  assert.doesNotMatch(rule, /background|border|padding/)
})

test('the sidebar box and the greeting card both write the visitor’s words', () => {
  const html = renderToStaticMarkup(createElement(CustomSidebarContent))
  assert.match(html, /<form class="pixel-sidebar-question"><input type="text" placeholder="what&#x27;s on your mind\?"[^>]*maxLength="80"[^>]*\/><button type="submit"><i>완료<\/i><\/button><\/form>/i)
  assert.match(read('../components/site/StageWelcome.mjs'), /saveMyThought\(fieldRef\.current/)
  const landing = read('../components/site/SecondaryLanding.mjs')
  assert.match(landing, /drawThoughts\(INITIAL_CHARACTER_IDS\)/)
  assert.match(landing, /const words = readMyThought\(\)/)
})

test('a match made before the official opening, 30 November in Korea, is one of the room’s own', () => {
  assert.equal(new Date(OPENED_AT).toISOString(), '2026-11-29T15:00:00.000Z')
  assert.ok(isFromBeforeOpening({ createdAt: Date.parse('2026-11-29T23:59:59+09:00') }))
  assert.ok(!isFromBeforeOpening({ createdAt: Date.parse('2026-11-30T00:00:00+09:00') }))
})

test('each of the silent ones draws a line none of the others shows, and words already there stay', () => {
  const npcs = ['npc-1', 'npc-2', 'npc-3']
  const early = ['shared-character-1', 'shared-character-2', 'shared-character-3', 'shared-character-4', 'shared-character-5', 'shared-character-6', 'shared-character-7', 'shared-character-8', 'shared-character-9']
  const before = { 'npc-1': NPC_THOUGHTS[0], 'npc-2': NPC_THOUGHTS[1], 'npc-3': NPC_THOUGHTS[2], 'shared-character-9': '내가 적은 말' }
  for (const random of [() => 0, () => 0.999999, Math.random]) {
    const words = drawForSilent(before, [...npcs, ...early], random)
    // twelve in the house, twelve different words
    assert.equal(new Set([...npcs, ...early].map((id) => words[id])).size, 12)
    assert.equal(words['shared-character-9'], '내가 적은 말')
    assert.equal(words['npc-1'], NPC_THOUGHTS[0])
    // nothing more to give: the very same words come back, so the page is not drawn again for nothing
    assert.equal(drawForSilent(words, [...npcs, ...early], random), words)
  }
  const landing = read('../components/site/SecondaryLanding.mjs')
  assert.match(landing, /setEarlyIds\(characters\.filter\(isFromBeforeOpening\)/)
  assert.match(landing, /drawForSilent\(current, npcs\)/)
})

test('the finishing key of the box lights only while the field holds letters', () => {
  const box = readFileSync(new URL('../components/site/CustomSidebarContent.mjs', import.meta.url), 'utf8')
  assert.match(box, /setFilled\(Boolean\(event\.target\.value\.trim\(\)\)\)/)
  assert.match(box, /\$\{filled \? ' has-words' : ''\}/)
  const skin = readFileSync(new URL('../app/custom-sidebar-skin.css', import.meta.url), 'utf8')
  assert.match(skin, /\.pixel-sidebar-question\.has-words i \{[^}]*background:\s*#5e4a42;/s)
})

