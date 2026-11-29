'use client'

import { createElement, useEffect, useState } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import { useInfoInvite } from './useInfoInvite.mjs'

// Box 3 of the second pages: the tool bar of the map, as in the supplied picture: a dark head with its fold box, the
// mooeemee mark, and the three keys (the camera, the music and the info key), with the back key under them. It is drawn
// 73 x 363 (the supplied bar, 296 high, and one more place for the back key) and made to fit its box (see .stage-tools in
// globals.css). The camera key puts up the frame for a proof shot of the room (StagePhoto) and the music key opens the CD Player window;
// each shows pressed while its window is open. The info key lays the guide's notes over the page (StageGuide) and shows
// pressed while they lie there, and blinks until it has been pressed once (useInfoInvite); the fold box only stands
// there for now. The back key, made as the others, goes back to the main page.
function Icon({ children }) {
  return createElement(
    'svg',
    {
      className: 'stage-tools__icon',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.9,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    children
  )
}

// the camera key: the supplied 24 x 24 camera, drawn as lines (a wide body, a low bump on top, a large lens)
const CAMERA = [
  createElement('path', { key: 'a', d: 'M3 6h5.4l1.2-2h4.8l1.2 2H21v14H3z' }),
  createElement('circle', { key: 'b', cx: 12, cy: 13, r: 4 }),
]
// the back key: an arrow to the left
const BACK = [
  createElement('path', { key: 'a', d: 'M19.5 12H5' }),
  createElement('path', { key: 'b', d: 'M11 6l-6 6 6 6' }),
]
const INFO = [
  createElement('circle', { key: 'a', cx: 12, cy: 12, r: 8.5 }),
  createElement('path', { key: 'b', d: 'M12 11v5.5M12 7.6v.2' }),
]
// the music key: two eighth notes joined by a beam
const MUSIC = [
  createElement('path', { key: 'a', d: 'M9 18V6l10-2v12' }),
  createElement('circle', { key: 'b', cx: 6.5, cy: 18, r: 2.5 }),
  createElement('circle', { key: 'c', cx: 16.5, cy: 16, r: 2.5 }),
]

export function StageToolBar({ backHref = '/', backLabel = '뒤로가기' }) {
  // the music key shows pressed while the CD Player window is open (StageCdPlayer tells it)
  const [musicOpen, setMusicOpen] = useState(false)
  useEffect(() => {
    const onState = (event) => setMusicOpen(Boolean(event.detail && event.detail.open))
    window.addEventListener('stage:cd-player-state', onState)
    return () => window.removeEventListener('stage:cd-player-state', onState)
  }, [])

  // the camera key shows pressed while the proof shot's window is open (StagePhoto tells it)
  const [photoOpen, setPhotoOpen] = useState(false)
  useEffect(() => {
    const onState = (event) => setPhotoOpen(Boolean(event.detail && event.detail.open))
    window.addEventListener('stage:photo-state', onState)
    return () => window.removeEventListener('stage:photo-state', onState)
  }, [])

  // the info key shows pressed while the guide lies over the page (StageGuide tells it)
  const [guideOpen, setGuideOpen] = useState(false)
  useEffect(() => {
    const onState = (event) => setGuideOpen(Boolean(event.detail && event.detail.open))
    window.addEventListener('stage:guide-state', onState)
    return () => window.removeEventListener('stage:guide-state', onState)
  }, [])
  const [inviting, infoPressed] = useInfoInvite('second')

  return createElement(
    'nav',
    { className: 'stage-tools', 'aria-label': '도구' },
    createElement(
      'div',
      { className: 'stage-tools__head' },
      createElement('span', { className: 'stage-tools__fold', 'aria-hidden': 'true' }, createElement('i'))
    ),
    createElement('span', {
      className: 'stage-tools__logo',
      role: 'img',
      'aria-label': 'mooeemee',
      style: { '--logo': `url(${assetPath('media/map-toolbar-logo.png')})` },
    }),
    createElement(
      'button',
      {
        type: 'button',
        className: `stage-tools__tool stage-tools__tool--one${photoOpen ? ' is-pressed' : ''}`,
        'aria-label': '인증샷 찍기',
        title: '인증샷 찍기',
        'aria-pressed': photoOpen,
        onClick: () => window.dispatchEvent(new CustomEvent('stage:take-photo')),
      },
      createElement(Icon, null, CAMERA)
    ),
    createElement(
      'button',
      {
        type: 'button',
        className: `stage-tools__tool stage-tools__tool--two${musicOpen ? ' is-pressed' : ''}`,
        'aria-pressed': musicOpen,
        'aria-label': '음악 플레이어',
        title: '음악 플레이어',
        // the CD Player window (StageCdPlayer) opens in the room, and closes when the key is pressed again
        onClick: () => window.dispatchEvent(new CustomEvent('stage:toggle-cd-player')),
      },
      createElement(Icon, null, MUSIC)
    ),
    createElement(
      'button',
      {
        type: 'button',
        className: `stage-tools__tool stage-tools__tool--three${guideOpen ? ' is-pressed' : ''}${inviting ? ' is-inviting' : ''}`,
        'aria-label': '정보와 범례',
        title: '정보와 범례',
        'aria-pressed': guideOpen,
        onClick: () => {
          infoPressed()
          window.dispatchEvent(new CustomEvent('stage:guide', { detail: { toggle: true } }))
        },
      },
      createElement(Icon, null, INFO)
    ),
    createElement(
      'a',
      { className: 'stage-tools__tool stage-tools__tool--back', href: backHref, 'aria-label': backLabel, title: backLabel },
      createElement(Icon, null, BACK)
    )
  )
}
