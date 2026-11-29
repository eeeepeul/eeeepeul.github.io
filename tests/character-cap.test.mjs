import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { MAX_CHARACTERS, capCharacters } from '../lib/character-cap.mjs'

const npcs = ['npc-1', 'npc-2', 'npc-3', 'npc-4', 'npc-5', 'npc-6']
const shared = (count, from = 1) => Array.from({ length: count }, (_, i) => `shared-character-${from + i}`)
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the house holds twelve at most: with six visitors’ matches all stay', () => {
  assert.equal(MAX_CHARACTERS, 12)
  assert.deepEqual(capCharacters(npcs), npcs)
  assert.deepEqual(capCharacters([...npcs, ...shared(6)]), [...npcs, ...shared(6)])
})

test('past twelve the npcs go one by one, the first in first', () => {
  assert.deepEqual(capCharacters([...npcs, ...shared(7)]), [...npcs.slice(1), ...shared(7)])
  assert.deepEqual(capCharacters([...npcs, ...shared(9)]), [...npcs.slice(3), ...shared(9)])
  assert.deepEqual(capCharacters([...npcs, ...shared(12)]), shared(12))
})

test('with no npc left, the visitors’ matches that came in first go', () => {
  assert.deepEqual(capCharacters([...npcs, ...shared(15)]), shared(12, 4))
})

test('a match just put in counts as the newest, wherever it stands in the list', () => {
  const ids = [...npcs, 'character-7', ...shared(6)]
  assert.deepEqual(capCharacters(ids), [...npcs.slice(1), ...shared(6), 'character-7'])
  assert.deepEqual(capCharacters([...npcs, 'character-7', ...shared(14)]), [...shared(11, 4), 'character-7'])
})

test('npcs come back when visitors’ matches are gone again', () => {
  assert.equal(capCharacters([...npcs, ...shared(2)]).filter((id) => id.startsWith('npc-')).length, 6)
})

test('the page shows the housed matches, and follows none that has left', () => {
  assert.match(read('../components/site/SecondaryLanding.mjs'), /characterIds: housedIds/)
  assert.match(read('../components/site/FollowingCharacterWorld.mjs'), /characterIds\.includes\(activeCharacterRef\.current\)/)
})
