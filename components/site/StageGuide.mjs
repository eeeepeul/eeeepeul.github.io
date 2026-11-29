'use client'

import { createElement as h, useEffect, useState } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'

// The guide: the info button of the map's bar dims the whole stage and lays a note over each of the
// boxes (the supplied layout, twelve notes). A note is a small white tab at one top corner, a line
// "sectionNN ····· : name" and under it the words in Korean and English, broken into lines as
// supplied. Pressing anywhere, or Esc, or the info button again, puts the stage back.
// Everything is on the 2000 plan (1 unit = 0.05cqw) and scales with the stage.

// box: [left, top, width, height] of the note's frame; tab: the side the white tab is on
export const GUIDE_NOTES = [
  {
    box: [43, 157, 331, 124],
    name: 'Planetary Map',
    lines: ['이플이 거주하는 행성의 지도를 자유롭게 회전시키며', '행성의 모습을 자세히 탐색해 보세요.', 'Explore EPEUL’s home planet in detail by freely', 'rotating its interactive map.'],
  },
  {
    box: [43, 467, 332, 124],
    name: 'Map Swipe',
    lines: ['미발화 하우스를 방문하는 사람들을 두 가지 시각적', '효과를 통해 색다르게 관찰해 보세요.', 'Observe visitors to MIBALHWA HOUSE through', 'two unique visual effects.'],
  },
  {
    box: [43, 755, 299, 164],
    name: 'About',
    lines: ['EPEUL의 예술적 가치관과 음악적 방향성을 소', '개하고, 앨범에 담긴 의미와 메시지, 각 수록곡의', '기획 의도를 이야기합니다.', 'Exploring EPEUL’s artistic philosophy,', 'musical direction, the album’s message,', 'and the creative intent behind each track.'],
  },
  {
    box: [43, 1006, 430, 84],
    name: 'Music Player',
    lines: ['플레이어에서 원하는 음악을 선택해 자유롭게 감상할 수 있습니다.', 'You can select music from the player and enjoy listening freely.'],
  },
  {
    box: [609, 1006, 497, 84],
    name: 'Equalizer',
    lines: ['음악의 비트에 따라 자연스럽게 번지고 변화하는 비주얼 그래픽을 감상해 보세요.', 'Enjoy the visuals as they softly blend and transform in sync with the music.'],
  },
  {
    box: [681, 830, 389, 124],
    name: 'Monitoring System',
    lines: ['미발화 하우스의 관제 시스템을 통해 다양한 시각화 데이터와', '행성의 정보를 탐색해 보세요.', 'Explore visualized data and planetary information through', 'MIBALHWA HOUSE’s monitoring system.'],
  },
  {
    box: [850, 300, 311, 124],
    name: 'Globe',
    lines: ['지구본을 확대해 집을 선택하면, 원하는 곡을 골라', '감상할 수 있습니다.', 'Zoom in on the globe and select a house to', 'listen to a track of your choice.'],
  },
  {
    box: [1634, 42, 325, 104],
    name: 'History',
    lines: ['미발화 하우스의 방문 기록을 확인할 수 있습니다.', 'You can view the visitor log for MIBALHWA', 'HOUSE.'],
  },
  {
    box: [1637, 289, 309, 84],
    name: '3D Model',
    lines: ['미발화 하우스를 3D로 둘러볼 수 있습니다.', 'You can explore MIBALHWA HOUSE in 3D.'],
  },
  {
    box: [1538, 539, 385, 144],
    tab: 'right',
    name: 'Visitor Tracking',
    lines: ['왼쪽 레이더는 다가오는 방문자를 실시간으로 감지하며,', '오른쪽 원형 화면을 누르면 카메라로 방문자를 볼 수 있습니다.', 'The radar on the left tracks approaching visitors in real', 'time, and selecting the circle on the right opens the', 'camera view.'],
  },
  {
    box: [1526, 704, 397, 84],
    tab: 'right',
    name: 'Click Log',
    lines: ['나와 다른 방문자의 클릭 기록을 실시간으로 확인할 수 있습니다.', 'You can see what you and other visitors click in real time.'],
  },
  {
    box: [1502, 1006, 343, 84],
    tab: 'right',
    name: 'Entrance',
    lines: ['이 버튼을 누르면 미발화 하우스로 이동할 수 있습니다.', 'Select this button to enter MIBALHWA HOUSE.'],
  },
]

// the notes of the second pages (the supplied picture of that page, on its 2000 plan), one over each of its parts
export const SECOND_GUIDE_NOTES = [
  {
    box: [192, 82, 374, 84],
    name: 'Snapshot',
    lines: ['미발화 하우스에서의 특별한 순간을 사진으로 남겨보세요.', 'Capture your special moments at MIBALHWA HOUSE.'],
  },
  {
    box: [44, 257, 310, 104],
    name: 'History',
    lines: ['미발화 하우스의 방문 기록을 확인할 수 있습니다.', 'You can view the visitor log for MIBALHWA', 'HOUSE.'],
  },
  {
    box: [44, 489, 312, 262],
    name: 'Custom',
    lines: ['나만의 성냥에 나만의 이야기를 그려 넣으세요.', '우측 상단의 확장 버튼을 통해 더욱 세밀한 작업이', '가능합니다.', 'INPUT을 누르면 그린 요소가 성냥에 즉시 적용되', '며, SAVE를 누르면 다른 사용자도', '해당 요소를 사용할 수 있도록 저장됩니다.', 'Draw your own story on your matchstick.', 'Use the expand button in the upper-right', 'corner for more detailed work.', 'Select INPUT to apply your design instantly,', 'or SAVE to make it available to other users.'],
  },
  {
    box: [44, 943, 310, 84],
    name: 'Mini Map',
    lines: ['미니맵을 통해 현재 내 위치를 확인해보세요.', 'Check your current location on the minimap.'],
  },
  {
    box: [1128, 1030, 398, 84],
    tab: 'right-bottom',
    name: 'Zoom Control',
    lines: ['미발화 하우스를 확대하여 공간 곳곳을 더욱 자세히 살펴보세요.', 'Zoom in to explore MIBALHWA HOUSE in greater detail.'],
  },
  {
    box: [1634, 525, 323, 242],
    name: 'Character',
    lines: ['성냥 캐릭터의 머리 색부터 불꽃 스타일, 표정, 신발', '까지 하나하나 직접 선택해, 나만의 취향과 그날의', '감정을 담은 캐릭터를 만들어 보세요. 다 하지 못한', '말을 발화하기 위한 준비를 시작하세요!', 'Customize every detail of your matchstick', 'character, from its head color and flame style to', 'its facial expression and shoes. Create a', 'character that reflects your personal taste and', 'emotions of the day, and prepare to ignite the', 'words left unspoken!'],
  },
  {
    box: [1634, 68, 337, 124],
    name: 'Reflection',
    lines: ['첫 스플래시 화면에서 작성하지 못한 ‘한 줄 생각’을', '이곳에서 작성하거나 기존 내용을 수정할 수 있습니다.', 'Add a reflection you skipped on the initial splash', 'screen, or edit your existing one here.'],
  },
]

// The supplied frames were measured for letters 16.9 high. They are set 2 smaller (.guide__note in map-skin.css), so a
// frame is narrowed to suit them (its 15 of padding as it was), holding the side its tab is on.
const FRAME_PADDING = 15
const LETTERS = 14.9 / 16.9

export function fittedBox([left, top, width, height], tab = 'left') {
  const fitted = Math.round(FRAME_PADDING + (width - FRAME_PADDING) * LETTERS)
  return [tab.startsWith('right') ? left + width - fitted : left, top, fitted, height]
}

// the links at the foot of the guide; spacing is measured on the letters as drawn in the face of the
// guide (Nanum Gothic Coding): the gap after each letter is brought to 0.233em
const LEGAL_LINKS = [
  { page: 'privacy', text: '개인정보처리방침', spacing: [-0.011, 0.004, 0.02, 0.087, -0.069, -0.058, 0.077] },
  { page: 'terms', text: '이용약관', spacing: [0.015, 0.067, 0.124] },
]

// `notes`: the notes laid over the page (the home page's unless others are given); `legal`: whether the policy links
// show with them
export function StageGuide({ notes = GUIDE_NOTES, legal = true } = {}) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onAsk = (event) => {
      if (event.detail?.toggle) setOpen((value) => !value)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('stage:guide', onAsk)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('stage:guide', onAsk)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('stage:guide-state', { detail: { open } }))
  }, [open])

  if (!open) return null

  return h(
    'div',
    { className: 'guide', role: 'dialog', 'aria-label': '칸별 설명', onClick: () => setOpen(false) },
    notes.map(({ box, tab = 'left', name, lines }, index) => {
      const [left, top, width, height] = fittedBox(box, tab)
      const section = `section${String(index + 1).padStart(2, '0')}`
      return h(
        'div',
        {
          key: section,
          className: 'guide__note',
          style: {
            left: `calc(${left} * var(--u))`,
            top: `calc(${top} * var(--u))`,
            width: `calc(${width} * var(--u))`,
            height: `calc(${height} * var(--u))`,
          },
        },
        h('span', { className: tab.split('-').map((side) => `guide__tab--${side}`).join(' ').replace(/^/, 'guide__tab '), 'aria-hidden': 'true' }),
        h('p', { className: 'guide__line' }, h('span', null, section), h('i', { className: 'guide__dots', 'aria-hidden': 'true' }), h('span', null, `: ${name}`)),
        h('p', { className: 'guide__text' }, lines.join('\n'))
      )
    }),
    // the policy links show only while the guide is open
    legal && h(
      'nav',
      { className: 'guide__legal', 'aria-label': '정책 문서' },
      LEGAL_LINKS.map(({ page, text, spacing }) =>
        h(
          'a',
          { key: page, href: `${assetPath(page)}/` },
          // every letter takes its own small spacing after it (in em), so the gaps between the drawn
          // letters are even: the letters are all the same width on the line, but not as drawn
          Array.from(text, (letter, index) =>
            h('span', { key: index, style: spacing[index] ? { letterSpacing: `${spacing[index]}em` } : undefined }, letter)
          )
        )
      )
    )
  )
}
