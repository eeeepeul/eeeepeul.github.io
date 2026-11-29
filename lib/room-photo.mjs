// The proof shot of the second pages (components/site/StagePhoto.mjs): the sizes of its frame and the words on it.
export const PHOTO_FRAME = Object.freeze({ width: 1600, border: 36, band: 190 })
export const PHOTO_TITLE = 'MIBALHWA HOUSE'

const two = (value) => String(value).padStart(2, '0')

export function photoStamp(date) {
  return `${date.getFullYear()}.${two(date.getMonth() + 1)}.${two(date.getDate())}  ${two(date.getHours())}:${two(date.getMinutes())}`
}

export function photoFileName(date) {
  return `mibalhwa-house-${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}.png`
}

// Words broken into lines no wider than `width` (measure gives a text's width), at the spaces where they can be, and no
// more than `most` lines: what is left over ends the last one with an ellipsis.
export function wrapWords(text, width, measure, most = 2) {
  const lines = []
  let line = ''
  for (const letter of String(text).trim()) {
    if (measure(line + letter) <= width || !line) {
      line += letter
      continue
    }
    const space = letter === ' ' ? line.length : line.lastIndexOf(' ')
    if (space > 0) {
      lines.push(line.slice(0, space).trimEnd())
      line = `${line.slice(space)}${letter}`.trimStart()
    } else {
      lines.push(line)
      line = letter.trim()
    }
  }
  if (line.trim()) lines.push(line.trimEnd())
  if (lines.length <= most) return lines
  let last = lines[most - 1]
  while (last && measure(`${last}…`) > width) last = last.slice(0, -1)
  return [...lines.slice(0, most - 1), `${last.trimEnd()}…`]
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
