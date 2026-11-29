import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TURNED_STAGES } from '../lib/force-landscape.mjs'
import { getStageScale } from '../components/site/SecondStage.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('a phone held upright turns the second pages too, as it does the home page', () => {
  assert.match(TURNED_STAGES, /\.stage-shell/)
  assert.match(TURNED_STAGES, /\.experience-shell\.second-stage/)
  assert.match(read('../components/site/RotateNotice.tsx'), /querySelector\(TURNED_STAGES\)/)
  assert.match(read('../app/globals.css'), /html\[data-force-landscape\] \.experience-shell\.second-stage \{[^}]*width: 100dvh;[^}]*height: 100vw;[^}]*rotate\(90deg\)/)
})

test('turned, the stage is fitted to the window lying on its side', () => {
  const phone = { innerWidth: 390, innerHeight: 844 }
  assert.equal(getStageScale(phone), 390 / 2000)
  assert.equal(getStageScale(phone, true), 390 / 1125)
  assert.equal(getStageScale({ innerWidth: 2000, innerHeight: 1125 }), 1)
})
