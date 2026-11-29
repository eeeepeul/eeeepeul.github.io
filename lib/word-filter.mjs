// Keeps swearing and insults, Korean and English, out of what visitors write over their matches' heads
// (lib/match-thoughts.mjs). It looks at each word with the usual disguises taken away (signs and figures slipped between
// the letters, letters stretched or spaced out, figures standing for letters), and tries not to catch innocent words that
// only look alike. No list catches everything: add what gets through to the lists below.

// ---- Korean ----
// found anywhere inside a word
const KOREAN = [
  // 씨발 and its spellings (the ones beginning 시 are looked for below, as ordinary words hold 시발 too)
  /[씨쒸쓰슈쉬싀][이]*[발팔빨벌펄]/,
  /시[이]+[발팔]|쉬바|씨바|씨빠|쓰바[^로]/,
  /씨부[랄럴]|씨불|싯[발팔]/,
  /^씹$|씹[새쌔놈년창할]/,
  /좆|좃|존나|존내|ㅈ같|졷/,
  /[병븅빙][신쉰싄]|등신|머저리|멍청|바보|또라이|돌아이|찐따/,
  /재수없(어|는|네|음|다)|못생(겼|긴)/,
  /지랄|지럴|염병|옘병/,
  /개(새(?!벽)|세끼|색(?!깔|감|상)|쉑|쌔|자식|년|놈|같|소리|지랄)/,
  /새캬|쌔끼|색히|섀끼|쉐끼|새끼(야|들아)|(놈|년|씨|니|너|이런|저런)의?새끼(?!고양이|강아지)/,
  /^(이|저|그)새끼(가|는|를|도|야)?$/,
  /미친(놈|년|새끼|것|자식)/,
  /느금|니애미|니에미|니애비|[애에]미뒤|[애에]비뒤|엠창|니미럴|애미없|에미없/,
  /썅|쌍[놈년]|샹[놈년]|잡[놈년]|호로(새|자식|놈)|후레자식|창[녀년]|걸레(년|같)|화냥/,
  /보지년|개보지|보짓|자지새/,
  /뒈져|뒈질|뒤져라|뒤질래|디질래|디져라|죽어라|나가죽|죽여버/,
  /닥치라|아가리|주둥이닥|꺼져라/,
  /쓰레기(같|새끼|놈|년)|인간쓰레기/,
  /한남충|김치녀|된장녀|맘충|급식충|틀딱|짱깨|짱개|쪽바리|깜둥이|검둥이/,
  // short forms written in consonants alone
  /ㅅㅂ|ㅆㅂ|ㅅㅍ|ㅂㅅ|ㅄ|ㅈㄹ|ㅈㄴ|ㄲㅈ|ㄷㅊ|ㅅㄲ|ㅁㅊㄴ|ㅁㅊㄻ|ㄱㅅㄲ|^ㅗ+$/,
]
// 시발 at the head of a word (after a cry like 아, 와 or 개): not inside 당시 발언, 출시발표, nor 시발점, 시바견
const KOREAN_HEAD = /^(아|와|하|에|이|야|오|어|흐|개|존|진짜|아오|아이|오우)*시[발팔](?!점|역|지|택시|차)/
// written partly in letters or figures
const MIXED = /[시씨]bal|(^|[^0-9])18(놈|새끼)/
// said to someone: only when it is all that is said
const KOREAN_WHOLE = /^(야|너|걍|그냥|좀|제발)*((꺼져|닥쳐|뒤져|죽어)(라|임마|이)?|꺼지(라고|라|시지)|닥치고|죽을래|미친)$/

// ---- English ----
// found anywhere inside a word (each letter may be stretched)
const stretched = (word) => word.split('').map((letter) => `${letter}+`).join('')
const ENGLISH_INSIDE = ['fuck', 'fuk', 'phuck', 'motherfuck', 'shit', 'bitch', 'biatch', 'whore', 'slut', 'nigga', 'nigger', 'faggot', 'asshole', 'arsehole', 'dumbass', 'jackass', 'bastard', 'bullshit', 'wanker', 'dickhead', 'cocksuck', 'douchebag'].map(
  (word) => new RegExp(stretched(word))
)
// only as a word of its own (they hide in innocent ones: class, cocktail, Dickens, retardant)
const ENGLISH_WORDS = new RegExp(
  '^(' +
    [
      'a+s{2,}(es)?', 'arse', 'f+c+k+(e+d|i+n+g?|e+r+)?', 'f+k+', 'fuc', 'fking', 'wtf+', 'stfu+', 'gtfo', 'kys', 'sh+t+', 'btch', 'cu+n+t+s?',
      'di+c+k+s?', 'co+c+k+s?', 'pu+s{2,}y', 'pi+s{2,}(e+d|o+f+)?', 'pri+c+k+s?', 'twa+t+s?', 'fa+g+s?', 'retard(s|ed)?', 'mor+o+n+s?',
      'idio+t+(s|ic)?', 's+i+b+a+l+', 'f+x+c?k+', 'fuq', 'phuc?k', 'imbecile', 'scumbag', 'lo+s+e+r+s?', 'bollocks', 'goddamn(it)?', 'porn', 'cum', 'jizz',
    ].join('|') +
    ')$'
)
// innocent words that hold one of those
const INNOCENT = /^shiitake/
// said in several words
const ENGLISH_PHRASES = new RegExp(
  '\\b(' +
    ['kill (yourself|urself)', 'go (and )?die', 'suck my', 'son of a', 'you suck', '(i )?hate (you|u)', 'shut (the )?up', "(you are|youre|you're|ur|u r) (ugly|stupid|trash|garbage)", 'stupid (you|bitch)'].join('|') +
    ')\\b'
)
const FIGURES = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i', '|': 'i' }

const plain = (text) =>
  String(text ?? '')
    .normalize('NFC')
    // full-width letters and signs as ordinary ones
    .replace(/[！-～]/g, (sign) => String.fromCharCode(sign.charCodeAt(0) - 0xfee0))
    // marks that cannot be seen
    .replace(/[­​-‏⁠﻿]/g, '')
    .toLowerCase()

// the words of a text, and letters spaced out one by one put together again (시 발, f u c k)
function wordsOf(text) {
  const words = plain(text).split(/\s+/).filter(Boolean)
  const joined = []
  let run = ''
  const close = () => {
    if (run.length > 1) joined.push(run)
    run = ''
  }
  words.forEach((word, i) => {
    const bare = word.replace(/[^\p{L}\p{N}]/gu, '')
    if ([...bare].length === 1) run += bare
    else close()
    // a lone 씨 or 쒸 is read together with the word after it, and so is 이, 저, 그, 너, 니 before 새끼 (unless it is a
    // young animal that is spoken of)
    if (/^[씨쒸]$/.test(bare) && words[i + 1]) joined.push(bare + words[i + 1])
    if (/^[이저그너니]$/.test(bare) && words[i + 1]?.startsWith('새끼') && !/^(고양이|강아지|동물|새|곰|돼지|오리)/.test(words[i + 2] ?? '')) joined.push(bare + words[i + 1])
  })
  close()
  return [...words, ...joined]
}

export function isFoulLanguage(text) {
  const words = wordsOf(text)
  if (words.some((word) => MIXED.test(word.replace(/[^\p{L}\p{N}]/gu, '')))) return true
  const korean = words.map((word) => word.replace(/[^가-힣ㄱ-ㅎㅏ-ㅣ]/g, '')).filter(Boolean)
  if (korean.some((word) => KOREAN_HEAD.test(word) || KOREAN.some((pattern) => pattern.test(word)))) return true
  if (KOREAN_WHOLE.test(korean.join(''))) return true
  const english = words.flatMap((word) => {
    // figures and signs standing for letters count only in a word that has letters
    const read = /[a-z]/.test(word) ? word.replace(/[013457@$!|]/g, (sign) => FIGURES[sign]) : word
    const trimmed = /[a-z]/.test(word) ? word.replace(/^[^a-z0-9@$]+|[^a-z0-9@$]+$/g, '').replace(/[013457@$!|]/g, (sign) => FIGURES[sign]) : word
    return [read.replace(/[^a-z]/g, ''), trimmed.replace(/[^a-z]/g, '')]
  })
  if (english.some((word) => word && !INNOCENT.test(word) && (ENGLISH_WORDS.test(word) || ENGLISH_INSIDE.some((pattern) => pattern.test(word))))) return true
  // the words in a row, signs taken off, for what is said in several of them
  const sentence = plain(text)
    .replace(/[^a-z'\s]/g, ' ')
    .replace(/\s+/g, ' ')
  return ENGLISH_PHRASES.test(sentence)
}
