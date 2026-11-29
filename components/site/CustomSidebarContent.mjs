'use client'

import { createElement, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  getAccessories,
  removeAccessory,
  subscribeAccessories,
  updateAccessory,
} from '../../lib/character-accessories.mjs'
import { assetPath } from '../../lib/asset-path.mjs'
import { FLAME_COLOR_TONES, MATCH_COLOR_TONES } from '../../lib/character-customization.mjs'
import { MATCH_FRAME } from '../../lib/match-figure-frame.mjs'
import { CHOICES, FACE_CHOICES, FLAME_CHOICES, choiceOf, faceCloseSrc, flameCloseSrc, shoeCloseSrc } from '../../lib/match-parts.mjs'
import { MatchFigure } from './MatchFigure.mjs'
import { FOUL_NOTICE, REQUIRED_NOTICE, THOUGHT_LENGTH, cleanThought, readMyThought, saveMyThought, subscribeMyThought } from '../../lib/match-thoughts.mjs'

const SPOTS = [
  { id: 'spot-01', label: 'spot 01', tone: '#282828', union: 'union-one' },
  { id: 'spot-02', label: 'spot 02', tone: '#d7d7d7', union: 'union-two' },
  { id: 'spot-03', label: 'spot 03', tone: '#d7d7d7', union: 'union-three' },
  { id: 'spot-04', label: 'spot 04', tone: '#d7d7d7', union: 'union-four' },
]

const CUSTOM_PAGE_SIZE = 5 // five in sight, so every row shows all its choices; a longer row would turn by arrows
const SWATCH_GAP = 3 // px; the same as the gap of .pixel-custom-swatch-track
const CUSTOM_SECTIONS = [
  { key: 'match-color', label: '성냥색', itemCount: 4 },
  { key: 'expression', label: '표정', itemCount: FACE_CHOICES },
  { key: 'flame-shape', label: '불 형태', itemCount: FLAME_CHOICES },
  { key: 'flame-color', label: '불 색', itemCount: 4 },
  { key: 'shoes', label: '신발', itemCount: 4 },
]

// What was drawn on the pad, worn by the match: each piece can be dragged to where it
// should sit, resized from its corner, and taken off again.
const NO_ACCESSORIES = []
const getNoAccessories = () => NO_ACCESSORIES

function AccessoryLayer() {
  const accessories = useSyncExternalStore(subscribeAccessories, getAccessories, getNoAccessories)
  const layerRef = useRef(null)
  const [selected, setSelected] = useState(null)

  const begin = (event, item, mode) => {
    event.preventDefault()
    event.stopPropagation()
    const box = layerRef.current.getBoundingClientRect()
    const start = { x: event.clientX, y: event.clientY, item, width: item.width }
    setSelected(item.id)
    const move = (moveEvent) => {
      const dx = (moveEvent.clientX - start.x) / box.width
      const dy = (moveEvent.clientY - start.y) / box.height
      if (mode === 'move') {
        updateAccessory(item.id, { x: Math.min(1.1, Math.max(-0.1, start.item.x + dx)), y: Math.min(1.1, Math.max(-0.1, start.item.y + dy)) })
      } else {
        updateAccessory(item.id, { width: Math.min(3, Math.max(0.12, start.width + dx * 2)) })
      }
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  return createElement(
    'span',
    {
      ref: layerRef,
      className: 'pixel-sidebar-accessories',
      onPointerDown: (event) => {
        if (event.target === event.currentTarget) setSelected(null)
      },
    },
    accessories.map((item) =>
      createElement(
        'span',
        {
          key: item.id,
          className: `pixel-sidebar-accessory${selected === item.id ? ' is-selected' : ''}`,
          style: {
            left: `${item.x * 100}%`,
            top: `${item.y * 100}%`,
            width: `${item.width * 100}%`,
            aspectRatio: String(item.aspect),
          },
          onPointerDown: (event) => begin(event, item, 'move'),
        },
        createElement('img', { src: item.src, alt: '', draggable: false }),
        createElement('i', {
          className: 'pixel-sidebar-accessory-resize',
          title: '크기 조절',
          onPointerDown: (event) => begin(event, item, 'resize'),
        }),
        createElement(
          'b',
          {
            className: 'pixel-sidebar-accessory-remove',
            title: '떼기',
            onPointerDown: (event) => {
              event.stopPropagation()
              event.preventDefault()
              removeAccessory(item.id)
            },
          },
          '×'
        )
      )
    )
  )
}

export function getCustomWindowStart(itemCount, page) {
  const maxStart = Math.max(0, itemCount - CUSTOM_PAGE_SIZE)
  return Math.min(maxStart, Math.max(0, page) * CUSTOM_PAGE_SIZE)
}

export function getCustomRowLayout(itemCount, page) {
  const safeItemCount = Math.max(0, Number(itemCount) || 0)
  const visibleItemCount = Math.min(CUSTOM_PAGE_SIZE, safeItemCount)
  const firstItemIndex = getCustomWindowStart(safeItemCount, page)
  const gapWidth = Math.max(0, visibleItemCount - 1) * SWATCH_GAP
  const trackPercent = visibleItemCount ? (firstItemIndex / visibleItemCount) * 100 : 0
  const trackGapOffset = visibleItemCount
    ? firstItemIndex * SWATCH_GAP - (firstItemIndex / visibleItemCount) * gapWidth
    : 0
  const trackOffset = firstItemIndex
    ? `calc(-${trackPercent}% - ${trackGapOffset}px)`
    : '0%'

  return {
    firstItemIndex,
    trackWidth: '100%',
    trackOffset,
    swatchBasis: visibleItemCount
      ? `calc((100% - ${gapWidth}px) / ${visibleItemCount})`
      : '0px',
  }
}

export function hasCompleteCustomSelection(selection = {}) {
  return CUSTOM_SECTIONS.every(({ key }) => Number.isInteger(selection[key]))
}

function TopArtwork() {
  return createElement(
    'div',
    { className: 'custom-sidebar-artwork', 'aria-hidden': 'true' },
    createElement('span', { className: 'custom-sidebar-artwork-plane' }),
    createElement('span', { className: 'custom-sidebar-artwork-shadow' })
  )
}

function SpotGraphic({ variant }) {
  return createElement(
    'span',
    { className: `custom-sidebar-union ${variant}`, 'aria-hidden': 'true' },
    createElement('i', null),
    createElement('i', null),
    createElement('i', null)
  )
}

function SpotRow({ id, label, tone, union }) {
  return createElement(
    'div',
    { className: 'custom-sidebar-spot-row', 'data-spot': id },
    createElement('span', { className: 'custom-sidebar-spot-dot', style: { backgroundColor: tone } }),
    createElement('span', { className: 'custom-sidebar-spot-label' }, label),
    createElement(
      'span',
      { className: 'custom-sidebar-spot-bars', 'aria-hidden': 'true' },
      ...Array.from({ length: 8 }, (_, index) =>
        createElement('i', { key: `${id}-bar-${index}`, className: index < (id === 'spot-01' ? 6 : 0) ? 'is-active' : '' })
      )
    ),
    createElement(SpotGraphic, { variant: union })
  )
}

function ColorCombination() {
  const colors = ['#8eb3cc', '#5630c9', '#2451cf', '#164631']

  return createElement(
    'section',
    { className: 'custom-sidebar-section custom-sidebar-color', 'aria-labelledby': 'custom-color-heading' },
    createElement('h2', { id: 'custom-color-heading' }, 'color combination'),
    createElement(
      'div',
      { className: 'custom-sidebar-swatches' },
      ...colors.map((color, index) =>
        createElement(
          'button',
          {
            type: 'button',
            className: `custom-sidebar-swatch${index === 0 ? ' is-selected' : ''}`,
            key: `swatch-${color}`,
            'aria-label': `색 조합 ${index + 1}`,
            style: { '--custom-swatch': color },
          },
          'MOME'[index]
        )
      )
    )
  )
}

function PatternSetting({ label, value, max = 10 }) {
  const fill = `${Math.min(100, (value / max) * 100)}%`
  return createElement(
    'label',
    { className: 'custom-sidebar-setting', style: { '--custom-setting-fill': fill } },
    createElement('span', { className: 'custom-sidebar-setting-fill', 'aria-hidden': 'true' }),
    createElement('span', null, label),
    createElement('output', null, value.toFixed(2)),
    createElement('input', { type: 'range', min: 0, max, step: 0.01, defaultValue: value, 'aria-label': label })
  )
}

// "what's on your mind?": what is written here shows over the head of the visitor's match (lib/match-thoughts.mjs). The
// field holds the words as they are now, so what was written on the card that greets a visitor on the home page is in it
// when they arrive. What is written is saved only when 완료 (or Enter) is pressed: leave the field without it and what
// was written is gone, the field holding the saved words again. Saving an emptied field forgets the words. A match is
// put in only with saved words: asked then (`askRef`) with none, the field says that they must be written and takes the
// cursor.
function ThoughtBox({ askRef }) {
  const fieldRef = useRef(null)
  // whether the visitor has changed the field since the words were last put in it or taken from it
  const changed = useRef(false)
  // words that were not taken are wiped from the field, which says why
  const [refused, setRefused] = useState(false)
  // whether the field holds any letters: only then does the finishing key show itself live, as the INPUT key does
  const [filled, setFilled] = useState(false)
  // whether a match was to be put in with nothing written
  const [missing, setMissing] = useState(false)
  // just after words are saved the finishing key says so for a moment, so the press is seen to have done something
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return undefined
    const timer = window.setTimeout(() => setDone(false), 1400)
    return () => window.clearTimeout(timer)
  }, [done])

  // whether the finishing key is held down (kept by hand: the press below does not let the browser mark it)
  const [pressed, setPressed] = useState(false)

  // what was written and not saved is dropped: the field holds the saved words again
  const drop = () => {
    if (!changed.current) return
    changed.current = false
    const kept = readMyThought()
    if (fieldRef.current) fieldRef.current.value = kept
    setFilled(Boolean(kept))
  }

  // asked before a match is put in: true if there are saved words
  useEffect(() => {
    if (!askRef) return undefined
    askRef.current = () => {
      drop()
      if (cleanThought(fieldRef.current?.value)) return true
      setMissing(true)
      fieldRef.current?.focus()
      return false
    }
    return () => {
      askRef.current = null
    }
  }, [askRef])

  useEffect(() => {
    const show = (words) => {
      if (fieldRef.current) fieldRef.current.value = words
      setFilled(Boolean(words?.trim()))
      if (words?.trim()) setMissing(false)
      changed.current = false
    }
    show(readMyThought())
    return subscribeMyThought(show)
  }, [])

  const take = () => {
    if (!changed.current) return
    const taken = saveMyThought(cleanThought(fieldRef.current?.value))
    if (!taken) {
      fieldRef.current.value = ''
      setFilled(false)
    }
    changed.current = false
    setRefused(!taken)
    setDone(taken && Boolean(fieldRef.current?.value.trim()))
  }

  return createElement(
    'form',
    {
      className: `pixel-sidebar-question${refused ? ' is-refused' : ''}${missing ? ' is-missing' : ''}${filled ? ' has-words' : ''}`,
      onSubmit: (event) => {
        event.preventDefault()
        take()
        fieldRef.current?.blur()
      },
      onBlur: (event) => {
        // (not when the cursor only goes on to the finishing key, nor when the whole window is left for a while)
        if (event.currentTarget.contains(event.relatedTarget) || document.activeElement === event.target) return
        drop()
      },
    },
    createElement('input', {
      ref: fieldRef,
      type: 'text',
      placeholder: refused ? FOUL_NOTICE : missing ? REQUIRED_NOTICE : "what's on your mind?",
      'aria-label': "what's on your mind?",
      'aria-invalid': refused || missing || undefined,
      onChange: (event) => {
        changed.current = true
        setFilled(Boolean(event.target.value.trim()))
        setRefused(false)
        setMissing(false)
        setDone(false)
      },
      autoComplete: 'off',
      maxLength: THOUGHT_LENGTH,
    }),
    createElement(
      'button',
      // (pressing it leaves the cursor in the field, so the words are still there to be saved)
      {
        type: 'submit',
        onMouseDown: (event) => event.preventDefault(),
        className: pressed ? 'is-pressed' : undefined,
        onPointerDown: () => setPressed(true),
        onPointerUp: () => setPressed(false),
        onPointerLeave: () => setPressed(false),
        onPointerCancel: () => setPressed(false),
      },
      createElement('i', null, done ? '저장됨' : '완료')
    )
  )
}

// the head of a match filling a small square: where the whole match lies so that its head fills it
const HEAD = MATCH_FRAME.head
const HEAD_CLOSE = Object.freeze({
  height: `${90 / (HEAD.bottom - HEAD.top)}%`,
  top: `${5 - (HEAD.top / (HEAD.bottom - HEAD.top)) * 90}%`,
  transform: `translateX(-${((HEAD.left + HEAD.right) / 2) * 100}%)`,
})

export function PixelSidebarPreview({ matchColorIndex, expressionIndex, shoeIndex, flameColorIndex, flameShapeIndex, askRef }) {
  const customization = {
    'match-color': matchColorIndex,
    expression: expressionIndex,
    'flame-color': flameColorIndex,
    'flame-shape': flameShapeIndex,
    shoes: shoeIndex,
  }
  const head = choiceOf(matchColorIndex) ?? 0
  const face = choiceOf(expressionIndex, FACE_CHOICES) ?? 0
  const shoe = choiceOf(shoeIndex) ?? 0
  const matchTone = MATCH_COLOR_TONES[head]
  const flameTone = FLAME_COLOR_TONES[choiceOf(flameColorIndex) ?? 0]

  return createElement(
    'section',
    { className: 'pixel-sidebar-preview', 'aria-label': '오늘 어떤가요' },
    createElement(ThoughtBox, { askRef }),
    createElement(
      'div',
      { className: 'pixel-sidebar-preview-frame' },
      createElement(
        'span',
        { className: 'pixel-sidebar-character', 'aria-hidden': 'true' },
        createElement(MatchFigure, { customization }),
        createElement(AccessoryLayer)
      ),
      createElement(
        'div',
        { className: 'pixel-sidebar-tool-stack', 'aria-hidden': 'true' },
        createElement(
          'span',
          { className: 'pixel-sidebar-tool-expression', 'data-preview-tool': 'expression' },
          createElement(
            'i',
            { className: 'pixel-sidebar-tool-head', style: HEAD_CLOSE },
            createElement(MatchFigure, { customization: { 'match-color': head, expression: face } })
          )
        ),
        createElement(
          'span',
          {
            className: 'pixel-sidebar-tool-colors',
            'data-preview-tool': 'match-flame-colors',
            style: { '--tool-match-tone': matchTone, '--tool-flame-tone': flameTone },
          },
          createElement('i', { className: 'pixel-sidebar-tool-match-color' }),
          createElement('i', { className: 'pixel-sidebar-tool-flame-color' })
        ),
        createElement(
          'span',
          { className: 'pixel-sidebar-tool-shoes', 'data-preview-tool': 'shoes' },
          createElement('img', { src: shoeCloseSrc(shoe), alt: '', draggable: false })
        ),
        createElement('span', { className: 'pixel-sidebar-tool-spare', 'data-preview-tool': 'spare' })
      ),
      createElement(
        'span',
        { className: 'pixel-sidebar-avatar-small', 'aria-hidden': 'true' },
        // the match's head and flame close up (the square cuts off the rest)
        createElement(MatchFigure, { customization: { ...customization, shoes: undefined } })
      )
    )
  )
}

function PixelCustomRow({ section, selectedIndex, onSelect }) {
  const [page, setPage] = useState(0)
  const pageCount = Math.ceil(section.itemCount / CUSTOM_PAGE_SIZE)
  const { firstItemIndex, trackWidth, trackOffset, swatchBasis } = getCustomRowLayout(
    section.itemCount,
    page
  )

  return createElement(
    'section',
    {
      className: 'pixel-custom-row',
      'aria-label': section.label,
      'data-custom-label': section.label,
      'data-item-count': section.itemCount,
      'data-page-count': pageCount,
    },
    createElement(
      'div',
      { className: 'pixel-custom-row-header' },
      createElement('span', null, section.label),
      pageCount > 1
        ? createElement(
            'span',
            { className: 'pixel-custom-row-arrows' },
            createElement(
              'button',
              {
                type: 'button',
                className: 'pixel-custom-row-arrow',
                'aria-label': `${section.label} 이전 항목`,
                disabled: page === 0,
                onClick: () => setPage((currentPage) => Math.max(0, currentPage - 1)),
              },
              '‹'
            ),
            createElement(
              'button',
              {
                type: 'button',
                className: 'pixel-custom-row-arrow',
                'aria-label': `${section.label} 다음 항목`,
                disabled: page >= pageCount - 1,
                onClick: () => setPage((currentPage) => Math.min(pageCount - 1, currentPage + 1)),
              },
              '›'
            )
          )
        : null
    ),
    createElement(
      'div',
      { className: 'pixel-custom-swatches' },
      createElement(
        'div',
        {
          className: 'pixel-custom-swatch-track',
          'data-page': page,
          style: { width: trackWidth, transform: `translate3d(${trackOffset}, 0, 0)` },
        },
        ...Array.from({ length: section.itemCount }, (_, itemIndex) => {
          const isSelected = selectedIndex === itemIndex
          const isExpression = section.key === 'expression'
          const isFlameShape = section.key === 'flame-shape'
          const style = {
            flexBasis: swatchBasis,
            ...(section.key === 'match-color' ? { '--match-tone': MATCH_COLOR_TONES[itemIndex] } : {}),
            ...(section.key === 'flame-color' ? { '--flame-tone': FLAME_COLOR_TONES[itemIndex] } : {}),
          }
          // the choices that are drawings show the drawing
          const picture = isExpression
            ? { className: 'pixel-expression-shape', src: faceCloseSrc(itemIndex) }
            : isFlameShape
              ? { className: 'pixel-flame-shape', src: flameCloseSrc(itemIndex) }
              : section.key === 'shoes'
                ? { className: 'pixel-shoe-shape', src: shoeCloseSrc(itemIndex) }
                : null

          return createElement(
            'button',
            {
              key: `${section.key}-${itemIndex}`,
              type: 'button',
              className: `pixel-custom-swatch${section.key === 'shoes' ? ' pixel-shoe-swatch' : ''}${isExpression ? ' pixel-expression-swatch' : ''}${isFlameShape ? ' pixel-flame-swatch' : ''}${isSelected ? ' is-selected' : ''}`,
              'data-item-index': itemIndex + 1,
              'aria-label': `${section.label} ${itemIndex + 1}번`,
              'aria-pressed': isSelected,
              onClick: () => onSelect(section.key, itemIndex),
              style,
            },
            picture ? createElement('img', { ...picture, alt: '', draggable: false }) : null
          )
        })
      )
    )
  )
}

export function CustomSidebarContent({ onInput }) {
  const [selectedOptions, setSelectedOptions] = useState({})
  const isReady = hasCompleteCustomSelection(selectedOptions)
  const handleCustomSelect = (sectionKey, itemIndex) => {
    setSelectedOptions((current) => ({ ...current, [sectionKey]: itemIndex }))
  }
  const askThoughtRef = useRef(null)
  // a match is not put in without its words
  const handleInput = () => {
    if (askThoughtRef.current && !askThoughtRef.current()) return
    onInput?.(selectedOptions)
  }

  return createElement(
    'div',
    { className: 'figma-custom-sidebar pixel-custom-sidebar' },
    // the bar along the top, with nothing on it
    createElement('div', { className: 'pixel-sidebar-logo', 'aria-hidden': 'true' }),
    createElement(PixelSidebarPreview, {
      matchColorIndex: selectedOptions['match-color'],
      expressionIndex: selectedOptions.expression,
      shoeIndex: selectedOptions.shoes,
      flameColorIndex: selectedOptions['flame-color'],
      flameShapeIndex: selectedOptions['flame-shape'],
      askRef: askThoughtRef,
    }),
    createElement(
      'div',
      { className: 'pixel-sidebar-custom-list' },
      ...CUSTOM_SECTIONS.map((section) =>
        createElement(PixelCustomRow, {
          key: section.key,
          section,
          selectedIndex: selectedOptions[section.key],
          onSelect: handleCustomSelect,
        })
      )
    ),
    createElement(
      'button',
      {
        type: 'button',
        className: 'custom-sidebar-input character-spawn-button pixel-sidebar-input',
        'aria-label': 'input',
        'aria-disabled': !isReady,
        disabled: !isReady,
        onClick: handleInput,
      },
      'input'
    )
  )
}
