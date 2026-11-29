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
  THOUGHT_LENGTH,
  cleanThought,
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
