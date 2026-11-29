// The pictures a match is put together from (made by scripts/generate-match-parts.mjs): which file shows which choice.

import { assetPath } from './asset-path.mjs'

// how many there are to choose from, of each
export const CHOICES = 4

// the choice a stored number stands for: matches made when there were more faces and flames show one of the four; null
// when nothing was chosen
export const choiceOf = (value) => (Number.isInteger(value) && value >= 0 ? value % CHOICES : null)

const part = (name) => assetPath(`media/match/${name}`)

export const STICK_SRC = part('stick.png')
export const SHADOW_SRC = part('shadow.png')
export const headSrc = (colour) => part(`head-${colour}.png`)
export const shoeSrc = (shoe) => part(`shoe-${shoe}.png`)
// the faces and the flames move; `still` is the first of their pictures, for those who ask for less motion
export const faceSrc = (face, still = false) => part(`face-${face}.${still ? 'png' : 'webp'}`)
export const flameSrc = (shape, colour, still = false) => part(`flame-${shape}-${colour}.${still ? 'png' : 'webp'}`)
// the choices alone, for the sidebar
export const faceCloseSrc = (face) => part(`face-${face}-close.png`)
export const flameCloseSrc = (shape) => part(`flame-${shape}-close.png`)
export const shoeCloseSrc = (shoe) => part(`shoe-${shoe}-close.png`)
