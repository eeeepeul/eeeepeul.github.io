import { createElement } from 'react'
import { FACE_CHOICES, FLAME_CHOICES, STICK_SRC, choiceOf, faceSrc, flameSrc, headSrc, shoeSrc } from '../../lib/match-parts.mjs'

const layer = (name, src, extra = {}) =>
  createElement('img', { key: name, className: `match-figure__part match-figure__part--${name}`, src, alt: '', draggable: false, ...extra })

// a part that moves, with its still picture for those who ask for less motion
const movingLayer = (name, moving, still) =>
  createElement(
    'picture',
    { key: name },
    createElement('source', { srcSet: still, media: '(prefers-reduced-motion: reduce)' }),
    layer(name, moving)
  )

// One match, its parts laid on one another: the flame behind, the stick, the head, the face on it and the shoe. Each
// choice is a number as it is stored (see lib/match-parts.mjs); a part not chosen is left out, the head being white then.
// Its face and flame move, on the map and in the sidebar's preview alike.
export function MatchFigure({ customization = {}, ...rest }) {
  const head = choiceOf(customization['match-color']) ?? 0
  const face = choiceOf(customization.expression, FACE_CHOICES)
  const shape = choiceOf(customization['flame-shape'], FLAME_CHOICES)
  const colour = choiceOf(customization['flame-color']) ?? 0
  const shoe = choiceOf(customization.shoes)

  return createElement(
    'span',
    { className: 'match-figure', ...rest },
    shape === null ? null : movingLayer('flame', flameSrc(shape, colour), flameSrc(shape, colour, true)),
    layer('stick', STICK_SRC),
    layer('head', headSrc(head)),
    face === null ? null : movingLayer('face', faceSrc(face), faceSrc(face, true)),
    shoe === null ? null : layer('shoe', shoeSrc(shoe))
  )
}
