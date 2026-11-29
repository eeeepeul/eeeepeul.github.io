// What is on the matches' minds, written small over their heads on the second pages.
// - A visitor's own match shows what the visitor wrote: on the card that greets them on arriving ("What did you do?",
//   StageWelcome) or in the box "what's on your mind?" of the sidebar, whichever was written last. It is kept in this
//   browser only: other visitors' matches carry no words. Swearing and insults are not taken (lib/word-filter.mjs).
// - The room's own matches (the npcs) each show one of the lines below, drawn at random. So does every match put into
//   the shared house before the official opening: those are npcs too.

import { isFoulLanguage } from './word-filter.mjs'

export const NPC_THOUGHTS = Object.freeze([
  '택배 뜯음. 택배 또 시킴.',
  '씻어야 되는데 일단 침대에 누웠고요',
  '머리 감았는데 아무한테도 안 보여줌',
  '내일의 나한테 할 일을 너무 많이 넘겼다',
  '저녁 뭐 먹을지 생각하다가 하루 다 감',
  '답장하기 싫은데 연락은 받고 싶음',
  '어제 한 말 아직도 혼자 정정 중',
  '걔 스토리 안 보려고 뮤트했는데 직접 들어가서 봄',
  '고양이가 제 자리를 차지해서 바닥에 앉아 있습니다',
  '다들 별생각 없어 보이는데 나만 생각이 너무 많나',
  '아 맞다 빨래',
  '아무 생각 없었는데 이거 보고 생각하는 중',
  '이거 뭐임 귀엽다',
])

// a line for each of these matches, no two the same while there are lines left
export function drawThoughts(ids, random = Math.random, lines = NPC_THOUGHTS) {
  let left = []
  return Object.fromEntries(
    ids.map((id) => {
      if (!left.length) left = [...lines]
      return [id, left.splice(Math.min(left.length - 1, Math.floor(random() * left.length)), 1)[0]]
    })
  )
}

// The official opening: the start of 30 November 2026 in Korea. A shared match made before it is one of the room's own.
export const OPENED_AT = Date.parse('2026-11-30T00:00:00+09:00')
export const isFromBeforeOpening = ({ createdAt }) => createdAt < OPENED_AT

// A line for each of these matches that has no words yet, drawn from the lines none of them shows (from all the lines
// again once they run out). `words`: the words so far, by match; the same object is given back if nothing is added.
export function drawForSilent(words, ids, random = Math.random, lines = NPC_THOUGHTS) {
  const silent = ids.filter((id) => !words[id])
  if (!silent.length) return words
  const shown = new Set(ids.map((id) => words[id]))
  const unused = lines.filter((line) => !shown.has(line))
  const drawn = drawThoughts(silent, random, unused.length ? unused : lines)
  return { ...words, ...drawn }
}

export const THOUGHT_LENGTH = 80
export const MY_THOUGHT_KEY = 'welcome-answer' // the key the greeting card has always kept its answer under
export const MY_MATCHES_KEY = 'my-match-thoughts'
const KEPT_MATCHES = 20

export const cleanThought = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, THOUGHT_LENGTH)
// the words as they may be shown: nothing at all if they swear or insult
const showable = (text) => (isFoulLanguage(text) ? '' : cleanThought(text))
export const FOUL_NOTICE = '욕설·비방은 쓸 수 없어요'
// what the sidebar's box says when a match is to be put in with nothing written in it
export const REQUIRED_NOTICE = '‘한 줄 생각’은 반드시 작성해 주세요!'

const listeners = new Set()
// (storage may be shut by the browser: then the words simply are not kept)
const storage = () => {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}
let unkept = ''

export function readMyThought() {
  try {
    const kept = storage()?.getItem(MY_THOUGHT_KEY)
    return showable(kept ?? unkept)
  } catch {
    return unkept
  }
}

// what the visitor wrote just now (nothing: the earlier words are forgotten). Foul words are not taken: the earlier words
// stay, and false is given back.
export function saveMyThought(text) {
  if (isFoulLanguage(text)) return false
  unkept = cleanThought(text)
  try {
    if (unkept) storage()?.setItem(MY_THOUGHT_KEY, unkept)
    else storage()?.removeItem(MY_THOUGHT_KEY)
  } catch {
    // kept for this page only
  }
  listeners.forEach((listener) => listener(unkept))
  return true
}

export function subscribeMyThought(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// the words of the matches this browser put into the shared house, so they still show them after the page is reloaded
export function readMatchThoughts() {
  try {
    const kept = JSON.parse(storage()?.getItem(MY_MATCHES_KEY) || '{}')
    return Object.fromEntries(Object.entries(kept).map(([id, text]) => [id, showable(text)]))
  } catch {
    return {}
  }
}

export function rememberMatchThought(id, text) {
  try {
    const entries = Object.entries({ ...readMatchThoughts(), [id]: showable(text) }).filter(([, words]) => words)
    storage()?.setItem(MY_MATCHES_KEY, JSON.stringify(Object.fromEntries(entries.slice(-KEPT_MATCHES))))
  } catch {
    // not kept
  }
}
