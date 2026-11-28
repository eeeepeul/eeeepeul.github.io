// Makes the picture of the room of the second pages and the floor the matches walk on from the supplied plans of the house.
//   node scripts/generate-house-map.mjs scripts/house-plan-walls.png scripts/house-plan-picture.png
// - the walls plan: the plan with a white floor and its doors marked grey (1024 x 800, or already laid in the sheet);
// - the picture: the same plan furnished and coloured (1024 x 800), which is what the page shows. Without it the walls plan
//   is shown.
// - public/media/house-map-room.png: the picture in its own pixels, laid in the middle of a 1200 x 900 sheet of its dark
//   outside, so it is 4:3 as the room is and drawn 4800 / 1200 = 4 room pixels for each of its pixels (hard squares:
//   image-rendering: pixelated).
//   Its shadows are evened out first (scripts/house-shadows.mjs), and its mushrooms' heads taken off
//   (scripts/house-mushrooms.mjs) into lib/house-mushroom-heads.mjs. The moving water of the garden's fountain is made
//   too (scripts/house-fountain.mjs, lib/house-fountain-frames.mjs). Everything shown is in one set of colours
//   (scripts/house-palette.mjs).
// - lib/house-map-walk.mjs: 200 x 150 cells of 6 x 6 pixels of that sheet. A cell is floor when it is nearly all white in the
//   walls plan AND nearly all bare corridor in the picture (so furniture, cushions, lamps and mushrooms standing in a
//   corridor are walked round); walls, the doors (a match keeps to the corridors and does not go into the rooms, so a door is
//   a wall to it), the house's own walls and stairs and the dark outside are not. Only the largest connected floor is kept,
//   and it is kept CLEARANCE cells away from everything that is not floor, so that a match never stands on or against a wall.
import { writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { tidyShadows } from './house-shadows.mjs'
import { cutMushroomHeads } from './house-mushrooms.mjs'
import { inPalette } from './house-palette.mjs'
import { keepOwnColours } from './house-keep.mjs'
import { fountainFrames } from './house-fountain.mjs'
import { cleanReds } from './house-reds.mjs'

const SOURCE = process.argv[2]
if (!SOURCE) throw new Error('usage: node scripts/generate-house-map.mjs <walls.png> [picture.png]')
const PICTURE = process.argv[3] ?? SOURCE
const CORRIDOR = [43, 45, 41] // the bare floor of the picture's corridors
// pixels this near a wall of the walls plan are the walls' own edges in the picture (drawn a little thicker there), not
// things standing in the way
const WALL_EDGE = 3
const SHEET = { width: 1200, height: 900 }
const CELLS = { width: 200, height: 150 }
const CELL = SHEET.width / CELLS.width // 6
const FLOOR_SHARE = 0.8 // a cell is floor when this much of it is white
const CLEARANCE = 1 // cells between a match's cell and the nearest wall (or anything else that is not floor)

const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const offsetX = Math.round((SHEET.width - info.width) / 2)
const offsetY = Math.round((SHEET.height - info.height) / 2)
const at = (x, y) => {
  const px = x - offsetX
  const py = y - offsetY
  if (px < 0 || py < 0 || px >= info.width || py >= info.height) return null
  const i = (py * info.width + px) * 4
  return [data[i], data[i + 1], data[i + 2], data[i + 3]]
}
const outside = at(offsetX + 5, offsetY + 5).slice(0, 3)

// ---- the picture ----
const picture = await sharp(PICTURE).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const pictureX = Math.round((SHEET.width - picture.info.width) / 2)
const pictureY = Math.round((SHEET.height - picture.info.height) / 2)
const [outR, outG, outB] = PICTURE === SOURCE ? picture.data : inPalette([picture.data[0], picture.data[1], picture.data[2]])
const dark = { r: outR, g: outG, b: outB }
// the picture that is shown has its shadows evened out (the floor below is still read from the picture as supplied)
const tidied = PICTURE === SOURCE ? picture.data : tidyShadows(picture.data, picture.info.width, picture.info.height)
// and its mushrooms' heads taken off, to be laid back over it one by one (they move on the page)
// the same picture in the one set of colours it is shown in (scripts/house-palette.mjs)
// (the mushrooms and the flower garden keep the colours they came in: scripts/house-keep.mjs)
const painted = PICTURE === SOURCE ? tidied : keepOwnColours(cleanReds(tidyShadows(picture.data, picture.info.width, picture.info.height, inPalette), tidied, picture.info.width), tidied, picture.info.width, picture.info.height)
const { background: shown, heads } = PICTURE === SOURCE ? { background: tidied, heads: [] } : cutMushroomHeads(tidied, picture.info.width, painted, inPalette)
const sheet = await sharp({ create: { width: SHEET.width, height: SHEET.height, channels: 3, background: dark } })
  .composite([{ input: await sharp(shown, { raw: { width: picture.info.width, height: picture.info.height, channels: 4 } }).flatten({ background: dark }).png().toBuffer(), left: pictureX, top: pictureY }])
  .png({ palette: false, compressionLevel: 9 })
  .toBuffer()
writeFileSync('public/media/house-map-room.png', sheet)
// the fountain's moving water, its poses side by side in one picture
if (PICTURE !== SOURCE) {
  const water = fountainFrames(shown, picture.info.width)
  const png = await sharp(water.rgba, { raw: { width: water.width * water.frames, height: water.height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer()
  writeFileSync(
    'lib/house-fountain-frames.mjs',
    `// GENERATED by scripts/generate-house-map.mjs: the moving water of the garden's fountain, its poses side by side in
// one picture, with the place they lie in the sheet (1200 x 900 pixels).
export const HOUSE_FOUNTAIN = Object.freeze({
  x: ${water.x + pictureX},
  y: ${water.y + pictureY},
  width: ${water.width},
  height: ${water.height},
  frames: ${water.frames},
  src: 'data:image/png;base64,${png.toString('base64')}',
})
`
  )
}

const headLines = []
for (const head of heads) {
  const png = await sharp(head.rgba, { raw: { width: head.width, height: head.height, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer()
  headLines.push(`  { name: '${head.name}', x: ${head.x + pictureX}, y: ${head.y + pictureY}, width: ${head.width}, height: ${head.height}, src: 'data:image/png;base64,${png.toString('base64')}' },`)
}
writeFileSync(
  'lib/house-mushroom-heads.mjs',
  `// GENERATED by scripts/generate-house-map.mjs: the heads of the mushrooms in the picture of the house, each a small
// picture of its own, with its place in the sheet (1200 x 900 pixels). The picture itself is without them.
export const HOUSE_SHEET = Object.freeze({ width: ${SHEET.width}, height: ${SHEET.height} })

export const HOUSE_MUSHROOM_HEADS = Object.freeze([
${headLines.join('\n')}
])
`
)
// ---- the floor ----
const isWhite = ([r, g, b, a]) => a >= 200 && r >= 245 && g >= 245 && b >= 240
// a door is drawn as a thin grey mark in the wall: a cell with some of it is a way through
const isDoor = ([r, g, b, a]) => a >= 200 && Math.abs(r - g) <= 3 && Math.abs(g - b) <= 3 && r >= 185 && r <= 220
const DOOR_SHARE = 0.1 // (a door is a wall to a match: it does not go into the rooms)
// is there nothing standing on this pixel of the sheet: bare corridor in the picture, or the drawn edge of a wall?
const isBare = (x, y) => {
  if (PICTURE === SOURCE) return true
  const px = x - pictureX
  const py = y - pictureY
  if (px < 0 || py < 0 || px >= picture.info.width || py >= picture.info.height) return false
  const i = (py * picture.info.width + px) * 4
  if (CORRIDOR.every((value, channel) => Math.abs(picture.data[i + channel] - value) <= 4)) return true
  for (let dy = -WALL_EDGE; dy <= WALL_EDGE; dy += 1) {
    for (let dx = -WALL_EDGE; dx <= WALL_EDGE; dx += 1) {
      const near = at(x + dx, y + dy)
      if (!near || !(isWhite(near) || isDoor(near))) return true
    }
  }
  return false
}
let floor = []
for (let cy = 0; cy < CELLS.height; cy += 1) {
  const row = []
  for (let cx = 0; cx < CELLS.width; cx += 1) {
    let white = 0
    let door = 0
    let bare = 0
    for (let y = 0; y < CELL; y += 1) {
      for (let x = 0; x < CELL; x += 1) {
        if (isBare(cx * CELL + x, cy * CELL + y)) bare += 1
        const p = at(cx * CELL + x, cy * CELL + y)
        if (!p) continue
        if (isWhite(p)) white += 1
        else if (isDoor(p)) door += 1
      }
    }
    row.push(white / (CELL * CELL) >= FLOOR_SHARE && door / (CELL * CELL) < DOOR_SHARE && bare / (CELL * CELL) >= FLOOR_SHARE)
  }
  floor.push(row)
}

// the largest connected floor
const seen = floor.map((row) => row.map(() => false))
let best = []
for (let y = 0; y < CELLS.height; y += 1) {
  for (let x = 0; x < CELLS.width; x += 1) {
    if (!floor[y][x] || seen[y][x]) continue
    const part = []
    const stack = [[x, y]]
    seen[y][x] = true
    while (stack.length) {
      const [px, py] = stack.pop()
      part.push([px, py])
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = px + dx
        const ny = py + dy
        if (nx >= 0 && ny >= 0 && nx < CELLS.width && ny < CELLS.height && floor[ny][nx] && !seen[ny][nx]) {
          seen[ny][nx] = true
          stack.push([nx, ny])
        }
      }
    }
    if (part.length > best.length) best = part
  }
}
const largest = (grid) => {
  const done = grid.map((row) => row.map(() => false))
  let top = []
  for (let y = 0; y < CELLS.height; y += 1) {
    for (let x = 0; x < CELLS.width; x += 1) {
      if (!grid[y][x] || done[y][x]) continue
      const part = []
      const stack = [[x, y]]
      done[y][x] = true
      while (stack.length) {
        const [px, py] = stack.pop()
        part.push([px, py])
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = px + dx
          const ny = py + dy
          if (nx >= 0 && ny >= 0 && nx < CELLS.width && ny < CELLS.height && grid[ny][nx] && !done[ny][nx]) {
            done[ny][nx] = true
            stack.push([nx, ny])
          }
        }
      }
      if (part.length > top.length) top = part
    }
  }
  const out = grid.map((row) => row.map(() => false))
  top.forEach(([x, y]) => {
    out[y][x] = true
  })
  return { grid: out, size: top.length }
}
// the corridors: the largest connected floor, then only what is CLEARANCE cells (a square round the cell, so the corners too)
// from everything that is not floor, then the largest connected part of that
const firstPass = largest(floor)
const clear = firstPass.grid.map((row, y) =>
  row.map((v, x) => {
    if (!v) return false
    for (let dy = -CLEARANCE; dy <= CLEARANCE; dy += 1) {
      for (let dx = -CLEARANCE; dx <= CLEARANCE; dx += 1) {
        const nx = x + dx
        const ny = y + dy
        if (nx < 0 || ny < 0 || nx >= CELLS.width || ny >= CELLS.height || !firstPass.grid[ny][nx]) return false
      }
    }
    return true
  })
)
const secondPass = largest(clear)
const keep = secondPass.grid
best = new Array(secondPass.size)

// how far each floor cell is from the nearest cell that is not floor (4-neighbour), to put the matches in the open
const far = keep.map((row) => row.map((v) => (v ? Infinity : 0)))
const queue = []
keep.forEach((row, y) => row.forEach((v, x) => { if (!v) queue.push([x, y]) }))
for (let head = 0; head < queue.length; head += 1) {
  const [x, y] = queue[head]
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx
    const ny = y + dy
    if (nx >= 0 && ny >= 0 && nx < CELLS.width && ny < CELLS.height && far[ny][nx] === Infinity) {
      far[ny][nx] = far[y][x] + 1
      queue.push([nx, ny])
    }
  }
}
// the starting places: in the open (4 cells or more from a wall), the first the most open cell of the middle of the house, the
// others as far from the ones before as they can be
const open = []
far.forEach((row, y) => row.forEach((d, x) => { if (d >= 5) open.push({ x, y, d }) }))
const centre = { x: CELLS.width / 2, y: CELLS.height * 0.6 }
const first = open.reduce((a, b) => (b.d - 0.05 * Math.hypot(b.x - centre.x, b.y - centre.y) > a.d - 0.05 * Math.hypot(a.x - centre.x, a.y - centre.y) ? b : a))
const spawn = [first]
while (spawn.length < 6) {
  spawn.push(open.reduce((a, b) => (Math.min(...spawn.map((s) => Math.hypot(s.x - b.x, s.y - b.y))) > Math.min(...spawn.map((s) => Math.hypot(s.x - a.x, s.y - a.y))) ? b : a)))
}

const rows = keep.map((row) => row.map((v) => (v ? '.' : '#')).join(''))
const text = `// GENERATED by scripts/generate-house-map.mjs from the supplied plans of the house (the picture shown is
// public/media/house-map-room.png, 1024 x 800 laid in a 1200 x 900 sheet): the floor is what is white in the walls plan and
// bare corridor in the picture; walls, doors, furniture and the dark outside are not; then kept to one connected floor, so
// that every place a match may go can be reached from every other. One cell is 6 x 6 pixels of the picture: 200 x 150 cells.
// '.' is floor a match may walk on, '#' is not.
export const HOUSE_MAP_WALK_ROWS = [
${rows.map((row) => `  '${row}',`).join('\n')}
]

// where the matches start (in the open, spread over the house), in cells
export const HOUSE_MAP_SPAWN_CELLS = [${spawn.map(({ x, y }) => `{ x: ${x}, y: ${y} }`).join(', ')}]

export const HOUSE_MAP_WALK_WIDTH = HOUSE_MAP_WALK_ROWS[0].length
export const HOUSE_MAP_WALK_HEIGHT = HOUSE_MAP_WALK_ROWS.length

// The map the matches walk on in the room of the second pages, in the shape the room's code reads (see
// createInteriorNavigation): its size in cells and the cells that are not floor. Besides:
// - cellCenter: a match stands in the middle of its cell (the cells are small, so this keeps it off the walls),
// - walkSpeed: cells a second, so a match walks as fast on the screen as it did on the earlier room (2.2 of its
//   64 cells a second, there 3983 pixels wide; here 200 cells over 4800 pixels),
// - spawnCells: where the matches of the room start; startCell: where a match that is added starts;
// - overviewFocus: what the camera looks at while it follows no match (a little above the first starting place, so that the corridor is in the middle of the view and not the dark ground under the house).
const collision = []
HOUSE_MAP_WALK_ROWS.forEach((row, y) => {
  for (let x = 0; x < row.length; x += 1) if (row[x] !== '.') collision.push({ x, y })
})

export const HOUSE_MAP_WALK = Object.freeze({
  width: HOUSE_MAP_WALK_WIDTH,
  height: HOUSE_MAP_WALK_HEIGHT,
  collision,
  cellCenter: 0.5,
  walkSpeed: (2.2 * 3983) / 64 / (4800 / HOUSE_MAP_WALK_WIDTH),
  spawnCells: HOUSE_MAP_SPAWN_CELLS,
  startCell: HOUSE_MAP_SPAWN_CELLS[0],
  overviewFocus: { x: ${first.x}, y: ${first.y - 8} },
})
`
writeFileSync('lib/house-map-walk.mjs', text)
console.log('sheet', SHEET.width, 'x', SHEET.height, 'walls offset', offsetX, offsetY, 'picture offset', pictureX, pictureY, 'outside', outside)
console.log('floor cells', floor.flat().filter(Boolean).length, 'largest connected', firstPass.size, 'kept with clearance', secondPass.size)
console.log('spawn', spawn.map(({ x, y, d }) => `${x}:${y}(d${d})`).join(' '))
