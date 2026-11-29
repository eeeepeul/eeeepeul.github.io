// The proof shot of the second pages (components/site/StagePhoto.mjs): its layout, as the supplied one (a picture of
// 1125 x 2000 with a thin white line round it, the house's name near the bottom and the day under it), and its names.
import { PHOTO_GLYPHS, PHOTO_KERNS } from './photo-digits.mjs'

export const PHOTO_FRAME = Object.freeze({ width: 1125, height: 2000, border: 11 })
// the name is the supplied lettering itself, cut out of the layout at this place
export const PHOTO_TITLE_ART = Object.freeze({ src: 'media/photo-title.png', left: 290, top: 1735, width: 546, height: 64 })
// the day, lettered under it: its size, the room taken from between its letters, its baseline and its middle
export const PHOTO_DATE = Object.freeze({ size: 41.25, tracking: -1.89, baseline: 1840.45, middle: 562.55 })

const two = (value) => String(value).padStart(2, '0')

export function photoDay(date) {
  return `${date.getFullYear()}.${two(date.getMonth() + 1)}.${two(date.getDate())}`
}

export function photoFileName(date) {
  return `mibalhwa-house-${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}.png`
}

// Where each letter of a day stands in the picture, centred: [letter, its left]
export function photoDayPlaces(text) {
  const { size, tracking, middle } = PHOTO_DATE
  const unit = size / 1000
  let at = 0
  const places = Array.from(text, (letter, index) => {
    if (index) at += PHOTO_GLYPHS[text[index - 1]][0] * unit + (PHOTO_KERNS[text[index - 1] + letter] ?? 0) * unit + tracking
    return [letter, at]
  })
  const width = at + PHOTO_GLYPHS[text.at(-1)][0] * unit
  return places.map(([letter, left]) => [letter, middle - width / 2 + left])
}

// Lays the layout over what is on the canvas (1125 x 2000): the line round it, the name and the day. `title` is the
// loaded picture of PHOTO_TITLE_ART.
export function drawPhotoLayout(context, date, title) {
  const { width, height, border } = PHOTO_FRAME
  context.save()
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, border)
  context.fillRect(0, height - border, width, border)
  context.fillRect(0, border, border, height - border * 2)
  context.fillRect(width - border, border, border, height - border * 2)
  const art = PHOTO_TITLE_ART
  if (title) context.drawImage(title, art.left, art.top, art.width, art.height)
  const { size, baseline } = PHOTO_DATE
  for (const [letter, left] of photoDayPlaces(photoDay(date))) {
    context.save()
    context.translate(left, baseline)
    context.scale(size / 1000, size / 1000)
    context.fill(new Path2D(PHOTO_GLYPHS[letter][1]))
    context.restore()
  }
  context.restore()
}

// Where a sprite sheet lies in its box, from its computed background size and position ("400% 100%", "33.3% 0px"):
// [left, top, width, height] in the box's own pixels.
export function spritePlace(size, position, box) {
  const length = (value, whole) => (value === undefined || value === 'auto' ? whole : value.endsWith('%') ? (parseFloat(value) / 100) * whole : parseFloat(value))
  const [sizeX, sizeY] = String(size).split(',')[0].trim().split(/\s+/)
  const width = length(sizeX, box.width)
  const height = length(sizeY, box.height)
  const [atX = '0%', atY = '0%'] = String(position).split(',')[0].trim().split(/\s+/)
  const offset = (value, boxSize, sheet) => (value.endsWith('%') ? ((boxSize - sheet) * parseFloat(value)) / 100 : parseFloat(value))
  return [offset(atX, box.width, width) || 0, offset(atY, box.height, height) || 0, width, height]
}
