'use client'

import { createElement as h, useEffect, useRef, useState } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import { FOUL_NOTICE, saveMyThought } from '../../lib/match-thoughts.mjs'

// The question that greets a visitor who arrives at the home page: a small card in the middle of
// the stage, the rest of the stage dimmed behind it. The card is the supplied one (a head with
// "Please answer the question." and a closing key, a white box with the hand-lettered "What's on
// your mind?", a field for the visitor's answer, and a Welcome button). Welcome opens the stage;
// the closing key opens it too, keeping nothing. The answer is kept in this browser, and the
// visitor's match shows it over its head in the house of the second pages (lib/match-thoughts.mjs).
// The letterings of the card are listed here; the arrows in the corner of the picture write the next
// one (with only one, they write it again).
// Sizes are on the 2000-plan scale and grow and shrink with the stage (1 unit = 0.05cqw).
export const WELCOME_LETTERINGS = ['media/welcome-title-mind.webp']

export function StageWelcome() {
  const [open, setOpen] = useState(true)
  const [refused, setRefused] = useState(false)
  // how many times the arrows were pressed: it picks the lettering, and writes it afresh
  const [turn, setTurn] = useState(0)
  const fieldRef = useRef(null)

  const another = () => setTurn((current) => current + 1)

  useEffect(() => {
    if (open && fieldRef.current) fieldRef.current.focus({ preventScroll: true })
  }, [open])

  if (!open) return null

  const leave = () => {
    setOpen(false)
    // the map behind the card may now glide to its first view
    window.dispatchEvent(new CustomEvent('stage:entered'))
  }

  const enter = (event) => {
    event.preventDefault()
    // foul words are not taken: the card stays, its field wiped and saying why
    if (!saveMyThought(fieldRef.current ? fieldRef.current.value : '')) {
      fieldRef.current.value = ''
      setRefused(true)
      return
    }
    leave()
  }

  return h(
    'div',
    { className: 'welcome', role: 'presentation' },
    h(
      'form',
      { className: 'welcome__card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'welcome-question', onSubmit: enter },
      h('h2', { id: 'welcome-question', className: 'welcome__head' }, 'Please answer the question.'),
      h(
        'div',
        { className: 'welcome__picture' },
        h('img', {
          key: turn,
          className: 'welcome__title',
          src: assetPath(WELCOME_LETTERINGS[turn % WELCOME_LETTERINGS.length]),
          alt: 'What’s on your mind?',
          draggable: false,
        })
      ),
      // the supplied icon, at its place in the supplied card
      h(
        'button',
        { type: 'button', className: 'welcome__again', 'aria-label': '글씨 다시 쓰기', onClick: another },
        h('img', { src: assetPath('media/welcome-again.png'), alt: '', draggable: false })
      ),
      h('label', { className: 'welcome__label', htmlFor: 'welcome-answer' }, 'Answer :'),
      h('input', {
        ref: fieldRef,
        id: 'welcome-answer',
        className: 'welcome__field',
        type: 'text',
        placeholder: refused ? FOUL_NOTICE : 'What’s on your mind?',
        'aria-invalid': refused || undefined,
        onChange: () => setRefused(false),
        autoComplete: 'off',
        maxLength: 80,
      }),
      h('button', { type: 'submit', className: 'welcome__enter' }, 'Welcome'),
      // (last, so the Enter key in the field presses Welcome)
      h('button', { type: 'button', className: 'welcome__close', 'aria-label': '닫기', onClick: leave })
    )
  )
}
