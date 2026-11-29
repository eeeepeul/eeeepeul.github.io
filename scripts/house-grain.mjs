// Draws the picture of the house in its grain (used by generate-house-map.mjs; lib/house-grain.mjs says how the grain
// looks): what each pixel is made of, and the picture, and whatever moves over it, drawn twice as fine.
import { GRAIN_SCALE, MATERIAL, sourceAt, toneAt, toned } from '../lib/house-grain.mjs'
import { FLOORS } from './house-paint.mjs'
import { GARDEN } from './house-keep.mjs'
import { isSoil, isWall } from './house-flowers.mjs'
import { MUSHROOM_HEADS } from './house-mushrooms.mjs'

// the planting of the garden's beds and its potted plants lie within the garden; the fountain does not grow
const FOUNTAIN = [262, 196, 338, 262]
// the tree of the indoor garden and the plants round its foot
const TREE = [[536, 365, 665, 436], [560, 430, 650, 486]]

const within = (x, y, [left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom
const greenLeaf = ([r, g, b]) => g > r * 1.04 && g > b * 1.22 && g > 40

// What each pixel of the sheet is made of. `painted` is the picture as painted (1024 x 800), `supplied` the picture as it
// came, `floor` which floor or rug each pixel is (house-paint.mjs); the picture lies offsetX, offsetY into the sheet.
export function materialsOf({ painted, supplied, floor, width, height, sheet, offsetX, offsetY }) {
  const materials = new Uint8Array(sheet.width * sheet.height)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = y * width + x
      const colour = [painted[at * 4], painted[at * 4 + 1], painted[at * 4 + 2]]
      const own = [supplied[at * 4], supplied[at * 4 + 1], supplied[at * 4 + 2]]
      let material = MATERIAL.thing
      const entry = FLOORS[floor[at]]
      if (within(x, y, GARDEN) && !within(x, y, FOUNTAIN)) {
        material = isWall(own) ? MATERIAL.flat : isSoil(own) ? MATERIAL.floor : MATERIAL.leaf
      } else if (floor[at] >= FLOORS.length) material = MATERIAL.rug
      else if (entry) {
        const [, from] = entry
        // the lawns are grass; the corridors and bare rooms lie flat; the other floors are stippled
        const lawn = from.join() === '74,104,37' || from.join() === '84,96,49'
        const bare = from.join() === '43,45,42'
        material = lawn ? MATERIAL.grass : bare ? MATERIAL.flat : MATERIAL.floor
      } else if (isWall(own)) material = MATERIAL.flat
      else if (TREE.some((box) => within(x, y, box)) && greenLeaf(colour)) material = MATERIAL.leaf
      else if (greenLeaf(own) && own[1] > own[0] * 1.15) material = MATERIAL.leaf
      materials[(y + offsetY) * sheet.width + x + offsetX] = material
    }
  }
  // the mushrooms are things, whatever their colour
  for (const [, left, top, right, bottom] of MUSHROOM_HEADS) {
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const at = (y + offsetY) * sheet.width + x + offsetX
        if (materials[at] === MATERIAL.leaf) materials[at] = MATERIAL.thing
      }
    }
  }
  return materials
}

// One fine pixel: [colour, the pixel of the sheet it shows].
function finePixel(sheet, materials, width, height, u, v) {
  const [x, y] = sourceAt(u, v, width, height, (px, py) => materials[py * width + px])
  const at = y * width + x
  const material = materials[at]
  return [toned([sheet[at * 4], sheet[at * 4 + 1], sheet[at * 4 + 2]], toneAt(u, v, material), material), at]
}

// A part of the sheet drawn in its grain: `box` [left, top, width, height] in sheet pixels. Gives back its fine pixels, 4 a
// pixel, GRAIN_SCALE times as wide and high.
export function grain(sheet, materials, width, height, [left, top, w, h] = [0, 0, width, height]) {
  const out = Buffer.alloc(w * h * GRAIN_SCALE ** 2 * 4)
  for (let v = 0; v < h * GRAIN_SCALE; v += 1) {
    for (let u = 0; u < w * GRAIN_SCALE; u += 1) {
      const [colour] = finePixel(sheet, materials, width, height, left * GRAIN_SCALE + u, top * GRAIN_SCALE + v)
      out.set([...colour, 255], (v * w * GRAIN_SCALE + u) * 4)
    }
  }
  return out
}

// the sheet with a small picture laid on it where it is not clear
function laid(sheet, width, { rgba, x, y, width: w, height: h, offset = 0, stride = w }) {
  const out = Buffer.from(sheet)
  const covered = new Uint8Array(sheet.length / 4)
  for (let dy = 0; dy < h; dy += 1) {
    for (let dx = 0; dx < w; dx += 1) {
      const from = (dy * stride + offset + dx) * 4
      if (!rgba[from + 3]) continue
      const at = (y + dy) * width + x + dx
      out.set(rgba.subarray(from, from + 4), at * 4)
      covered[at] = 1
    }
  }
  return { out, covered }
}

// The poses of something that moves over the sheet (`layer`: its poses side by side, with its place), in the grain: each
// holds only the fine pixels that differ from the grained sheet.
export function grainPoses(sheet, materials, width, height, layer) {
  const { x, y, width: w, height: h, frames } = layer
  const box = [x, y, w, h]
  const still = grain(sheet, materials, width, height, box)
  const wide = w * GRAIN_SCALE
  const strip = Buffer.alloc(wide * frames * h * GRAIN_SCALE * 4)
  for (let frame = 0; frame < frames; frame += 1) {
    const { out } = laid(sheet, width, { ...layer, offset: frame * w, stride: w * frames })
    const moved = grain(out, materials, width, height, box)
    for (let v = 0; v < h * GRAIN_SCALE; v += 1) {
      for (let u = 0; u < wide; u += 1) {
        const i = (v * wide + u) * 4
        if ([0, 1, 2].some((c) => moved[i + c] !== still[i + c])) strip.set(moved.subarray(i, i + 4), (v * wide * frames + frame * wide + u) * 4)
      }
    }
  }
  return { ...layer, rgba: strip, scale: GRAIN_SCALE }
}

// A mushroom's head in the grain: a small picture of its own, clear where it is not the head. `head` is placed in sheet
// pixels.
export function grainHead(sheet, materials, width, height, head) {
  const { out, covered } = laid(sheet, width, head)
  const of = Uint8Array.from(materials)
  covered.forEach((is, at) => {
    if (is) of[at] = MATERIAL.thing
  })
  const wide = head.width * GRAIN_SCALE
  const rgba = Buffer.alloc(wide * head.height * GRAIN_SCALE * 4)
  for (let v = 0; v < head.height * GRAIN_SCALE; v += 1) {
    for (let u = 0; u < wide; u += 1) {
      const [colour, at] = finePixel(out, of, width, height, head.x * GRAIN_SCALE + u, head.y * GRAIN_SCALE + v)
      if (covered[at]) rgba.set([...colour, 255], (v * wide + u) * 4)
    }
  }
  return rgba
}
