import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { isFoulLanguage } from '../lib/word-filter.mjs'
import { NPC_THOUGHTS, readMatchThoughts, readMyThought, saveMyThought, subscribeMyThought } from '../lib/match-thoughts.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

const FOUL = [
  '씨발', '시발', '아 시발', '개시발', '씨 발', '시 발', '씨1발', '시@발', '씨이발', '씨바', '쓰벌', '씨발놈아', 'ㅅㅂ', 'ㅆㅂ 뭐야', '병신', '븅신아', 'ㅂㅅ', 'ㅄ', '지랄하네', 'ㅈㄹ',
  '존나 힘들어', '좆같네', '개새끼', '개 새 끼', '이 새끼가', '너새끼', '미친놈', '미친 년'.replace(' ', ''), '느금마', '니애미', '썅', '창녀', '뒤져라', '죽어라', '꺼져', '야 꺼져', '닥쳐', '아가리 해',
  '등신', '멍청이', '또라이', '찐따', '틀딱', '맘충', '씹새야', 'ㅗ',
  'fuck', 'FUCK you', 'fuuuck', 'f u c k', 'f.u.c.k', 'f*ck', 'fuk off', 'motherfucker', 'shit', 'sh1t', '$hit', 'bitch', 'b!tch', 'you ass', 'a55hole', 'asshole', 'dumbass', 'bastard', 'dick', 'cunt', 'whore', 'slut',
  'wtf', 'stfu', 'kys', 'kill yourself', 'go die', 'you suck', 'shut up', 'I hate you', 'son of a gun', "you're ugly", 'Fxxk', 'phuk', 'sibal', 'ssibal', '시bal', '18놈', '싯팔', '꺼지라고', '닥치고', '죽을래', '재수없어', '못생겼어', '바보', 'idiot', '1diot', 'moron', 'retard', 'loser', 'ｆｕｃｋ', 'fu​ck',
]
const FINE = [
  ...NPC_THOUGHTS,
  '다시 발표 준비 중', '시발점', '당시 발언', '출시발표 봤어', '즉시발송 부탁', '아저씨 발 아파', '시바견 귀여워', '불이 꺼져 있어', '서랍 좀 뒤져봄', '배고파 죽어', '피곤해 죽겠다', '껌 씹는 중', '읽씹 당함',
  '새끼 고양이 봤어', '이 새끼 고양이 귀여워', '개 소리가 들려', '보지 마', '자지 말고 일어나', '한남동 카페 감', '개새벽에 일어남', '개색깔 예쁘다', '다시 빨래', '한 시 발표', '쓰바로브스키', '병원 신청함', '시원한 팔빙수',
  '발표 시작', '시 한 편', '새벽에 발 씻음', '졸라맨', '지루해', '미친 듯이 졸려', '개 귀여워', '개좋아', '시발역에서 출발', '동시 발매', '혹시 발급 됨?', '역시 팔이 아파', '씨앗 발아', '아저씨 팔아요', '재수 없이 합격', '18살', '2시 8분',
  'go diet', 'shut the door', 'bass guitar', 'analysis', 'peacock', 'Hancock', 'sex education', 'I am 18', 'kiss my cat',
  'assignment due', 'class pass', 'I passed the glass', 'cocktail time', 'Dickens novel', 'flame retardant paint', 'shiitake mushroom', 'as if', 'assess the situation', 'I have 100 things', 'a 5 star day', 'hello!', 'push it', 'sheet music', '오늘 날씨 좋다',
]

test('swearing and insults are caught, in Korean and in English, disguised or not', () => {
  const missed = FOUL.filter((words) => !isFoulLanguage(words))
  assert.deepEqual(missed, [])
})

test('ordinary words that only look alike, and every line of the list, pass', () => {
  const caught = FINE.filter((words) => isFoulLanguage(words))
  assert.deepEqual(caught, [])
})

test('foul words are never kept, shown or told on, and the words before them stay', () => {
  const kept = new Map()
  globalThis.localStorage = {
    getItem: (key) => (kept.has(key) ? kept.get(key) : null),
    setItem: (key, value) => kept.set(key, value),
    removeItem: (key) => kept.delete(key),
  }
  const heard = []
  assert.equal(saveMyThought('산책 중'), true)
  const stop = subscribeMyThought((words) => heard.push(words))
  assert.equal(saveMyThought('씨발'), false)
  assert.equal(readMyThought(), '산책 중')
  assert.deepEqual(heard, [])
  stop()
  // words kept before there was a filter are not shown either
  kept.set('welcome-answer', 'fuck')
  kept.set('my-match-thoughts', JSON.stringify({ 'shared-character-1': '병신', 'shared-character-2': '졸림' }))
  assert.equal(readMyThought(), '')
  assert.equal(readMatchThoughts()['shared-character-1'], '')
  assert.equal(readMatchThoughts()['shared-character-2'], '졸림')
  delete globalThis.localStorage
})

test('both places a visitor writes in say why the words were not taken', () => {
  const sidebar = read('../components/site/CustomSidebarContent.mjs')
  const welcome = read('../components/site/StageWelcome.mjs')
  for (const source of [sidebar, welcome]) assert.match(source, /FOUL_NOTICE/)
  // the greeting card stays open
  assert.match(welcome, /if \(!saveMyThought\([^)]*\)\) \{[\s\S]*?return\n\s*\}\n\s*setOpen\(false\)/)
})

test('the box "what\'s on your mind?" holds the words written on the greeting card, and follows them', () => {
  const sidebar = readFileSync(new URL('../components/site/CustomSidebarContent.mjs', import.meta.url), 'utf8')
  // on arriving the field takes the words kept in this browser, then follows every later change
  assert.match(sidebar, /show\(readMyThought\(\)\)\n\s*return subscribeMyThought\(show\)/)
  // and leaving the field untouched takes nothing
  assert.match(sidebar, /if \(!changed\.current\) return/)
})
