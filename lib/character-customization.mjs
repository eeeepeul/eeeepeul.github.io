export const MATCH_BODY_TONE = '#E3C2A4'
// Every colour of a match is one of the supplied palette's. The heads take its light ones, so the face drawn on them can
// be seen, and none is a colour of a flame, so a head never melts into the flame behind it.
// ivory, cream, olive, sage
export const MATCH_COLOR_TONES = ['#FBFBE9', '#EEEFBC', '#B2B373', '#B4B698']

export const MATCH_COLOR_FILTERS = [
  'brightness(0) saturate(100%) invert(29%)',
  'brightness(0) saturate(100%) invert(40%)',
  'brightness(0) saturate(100%) invert(52%)',
  'brightness(0) saturate(100%) invert(64%)',
]

// Legacy filter values remain available to older callers; the current custom
// character renderer applies MATCH_COLOR_TONES to the rounded head mask.
export const FLAME_COLOR_FILTERS = MATCH_COLOR_FILTERS

// green, brown, yellow, mauve
export const FLAME_COLOR_TONES = ['#375C4B', '#5C300D', '#F7E97A', '#9B939C']

// The wide swirl artwork has an intentional rightward reach. Align only that
// source's visual center to the match head; the other flame silhouettes stay centered.
export const FLAME_ATTACH_OFFSETS = ['0%', '0%', '0%', '20%', '0%']

export const SHOE_IMAGES = [
  'media/custom-shoe-01.png',
  'media/custom-shoe-02.png',
  'media/custom-shoe-03.png',
  'media/custom-shoe-04.png',
]

// brown, green, deep teal, slate
export const SHOE_TONES = ['#5C300D', '#375C4B', '#023A40', '#91979C']

// The shoe artwork uses side profiles with different ankle/opening positions.
// Keep each mask aligned to the match stem instead of centering every source
// image by its full canvas bounds.
export const SHOE_ATTACH_OFFSETS = ['-17%', '-16%', '-16%', '-25%']
export const SHOE_WIDTHS = ['47%', '51%', '60%', '59%']

export function getCustomizationTone(customization = {}) {
  const matchColorIndex = customization['match-color']
  return MATCH_COLOR_TONES[Number.isInteger(matchColorIndex) ? matchColorIndex : 0]
}

export function getCustomizationFilter(customization = {}) {
  const matchColorIndex = customization['match-color']
  return MATCH_COLOR_FILTERS[Number.isInteger(matchColorIndex) ? matchColorIndex : 0]
}

export function getCustomizationShoeTone(customization = {}) {
  const shoeIndex = customization.shoes
  return SHOE_TONES[Number.isInteger(shoeIndex) ? shoeIndex : 0]
}
