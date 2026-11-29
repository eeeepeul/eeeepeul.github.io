// Makes the pictures a match is put together from, out of the supplied drawings (assets/match-parts/, each drawn on the
// same 512 x 400 sheet, four matches side by side).
//   node scripts/generate-match-parts.mjs
// - public/media/match/: the stick, a head and a shoe for each colour, the flames (each shape in each flame colour) and
//   the faces as moving pictures with a still one beside each, and the shape a match's shadow is cut from. All of them
//   are the size of one match, so laid on one another they make the match; besides them, the choices of the sidebar,
//   each cut close (-close).
// - lib/match-figure-frame.mjs: that size, and where in it the feet and the head are.
import { mkdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { FLAME_COLOR_TONES, MATCH_COLOR_TONES, SHOE_TONES } from '../lib/character-customization.mjs'

const SOURCE = 'assets/match-parts'
const OUT = 'public/media/match'
const GROUND = [49, 49, 49] // the grey the still drawings lie on

// which drawing is which, in the order of the choices (lib/character-customization.mjs); `place`: which of the four
// matches on the sheet it was drawn on
const HEADS = [{ file: 'IMG_3148.PNG', place: 0 }, { file: 'IMG_3149.PNG', place: 1 }, { file: 'IMG_3150.PNG', place: 3 }, { file: 'IMG_3151.PNG', place: 2 }]
const SHOES = [{ file: 'IMG_3147.PNG' }, { file: 'IMG_3145.PNG' }, { file: 'IMG_3144.PNG' }, { file: 'IMG_3146.PNG' }]
const STICK = { file: 'IMG_3143.PNG', place: 3 }
const FLAMES = [{ file: 'IMG_3141.GIF', place: 3 }, { file: 'IMG_3134.GIF', place: 1 }, { file: 'IMG_3135.GIF', place: 0 }, { file: 'IMG_3139.GIF', place: 2 }, { file: 'flame-scribble.gif', place: 3 }]
const FACES = [{ file: 'IMG_3140.GIF', place: 2 }, { file: 'IMG_3138.GIF', place: 1 }, { file: 'IMG_3137.GIF', place: 0 }, { file: 'IMG_3142.GIF', place: 3 }, { file: 'face-brows.gif', place: 3 }]
const SWATCH_GREY = '#a6a698'

const rgbOf = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))

// the frames of a drawing: { width, height, delays, frames: [rgba] }
async function read(file) {
  const meta = await sharp(`${SOURCE}/${file}`, { animated: true }).metadata()
  const { data, info } = await sharp(`${SOURCE}/${file}`, { animated: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const count = meta.pages ?? 1
  const height = info.height / count
  const frames = Array.from({ length: count }, (_, i) => data.subarray(i * height * info.width * 4, (i + 1) * height * info.width * 4))
  return { width: info.width, height, delays: meta.delay ?? [0], frames }
}

// a still drawing of one flat colour on the grey ground, with the ground taken away (its soft edge stays soft)
function liftedFromGround({ width, height, frames: [rgba] }) {
  const counts = new Map()
  const off = (i) => Math.hypot(rgba[i] - GROUND[0], rgba[i + 1] - GROUND[1], rgba[i + 2] - GROUND[2])
  for (let i = 0; i < rgba.length; i += 4) {
    if (off(i) < 12) continue
    const key = (rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const main = [...counts].sort((a, b) => b[1] - a[1])[0][0]
  const colour = [main >> 16, (main >> 8) & 255, main & 255]
  const full = Math.hypot(...colour.map((value, c) => value - GROUND[c]))
  const out = Buffer.alloc(rgba.length)
  for (let i = 0; i < rgba.length; i += 4) {
    const share = Math.min(1, off(i) / full)
    if (share < 0.08) continue
    out.set([...colour, share > 0.92 ? 255 : Math.round(share * 255)], i)
  }
  return { width, height, delays: [0], frames: [out], colour }
}

// where a drawing lies, over all its frames: { left, top, right, bottom }
function boundsOf({ width, frames }) {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const rgba of frames) {
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] < 128) continue
      const x = ((i - 3) / 4) % width
      const y = Math.floor((i - 3) / 4 / width)
      box.left = Math.min(box.left, x)
      box.top = Math.min(box.top, y)
      box.right = Math.max(box.right, x + 1)
      box.bottom = Math.max(box.bottom, y + 1)
    }
  }
  return box
}

// a still drawing of one colour, painted another (its soft edge as it was)
function painted(part, hex) {
  const colour = rgbOf(hex)
  const frames = part.frames.map((rgba) => {
    const out = Buffer.from(rgba)
    for (let i = 0; i < out.length; i += 4) if (out[i + 3]) out.set(colour, i)
    return out
  })
  return { ...part, frames }
}

// (the heads and shoes are drawn in the order of the choices and painted in the choices' colours)
const heads = await Promise.all(HEADS.map(async ({ file }, i) => painted(liftedFromGround(await read(file)), MATCH_COLOR_TONES[i])))
const stick = liftedFromGround(await read(STICK.file))
const shoes = await Promise.all(SHOES.map(async ({ file }, i) => painted(liftedFromGround(await read(file)), SHOE_TONES[i])))
const flames = await Promise.all(FLAMES.map(({ file }) => read(file)))
const faces = await Promise.all(FACES.map(({ file }) => read(file)))

// the anchor of each of the four matches on the sheet: the middle of its head across, the foot of its head down
const anchors = []
HEADS.forEach(({ place }, i) => {
  const box = boundsOf(heads[i])
  anchors[place] = { x: Math.round((box.left + box.right) / 2), y: box.bottom }
})

// every part moved to one match, its head's anchor at 0, 0: [part, dx, dy] with where its pixels go
const stickBox = boundsOf(stick)
const stickAt = anchors[STICK.place]
const stickMiddle = (stickBox.left + stickBox.right) / 2 - stickAt.x
const stickFoot = stickBox.bottom - stickAt.y
// the shoes are one boot in four colours: all stand where the one drawn on the stick's match stands by its stick
const ownShoe = boundsOf(shoes[SHOES.findIndex(({ file }) => file === 'IMG_3147.PNG')])
const shoeLeft = ownShoe.left - stickAt.x
const shoeFoot = ownShoe.bottom - stickAt.y

const placed = {
  heads: heads.map((part, i) => ({ part, dx: -anchors[HEADS[i].place].x, dy: -anchors[HEADS[i].place].y })),
  stick: [{ part: stick, dx: -stickAt.x, dy: -stickAt.y }],
  shoes: shoes.map((part) => {
    const box = boundsOf(part)
    return { part, dx: shoeLeft - box.left, dy: shoeFoot - box.bottom }
  }),
  flames: flames.map((part, i) => ({ part, dx: -anchors[FLAMES[i].place].x, dy: -anchors[FLAMES[i].place].y })),
  faces: faces.map((part, i) => ({ part, dx: -anchors[FACES[i].place].x, dy: -anchors[FACES[i].place].y })),
}

// the size of one match: all parts together, with the stick in the middle across and the shoes at the foot
const all = Object.values(placed).flat().map(({ part, dx, dy }) => {
  const box = boundsOf(part)
  return { left: box.left + dx, top: box.top + dy, right: box.right + dx, bottom: box.bottom + dy }
})
const middle = Math.round(stickMiddle)
const half = Math.ceil(Math.max(...all.map(({ left, right }) => Math.max(middle - left, right - middle)))) + 2
const top = Math.min(...all.map((box) => box.top)) - 2
const bottom = Math.max(...all.map((box) => box.bottom)) + 2
const frame = { width: half * 2, height: bottom - top, left: middle - half, top }

// a part drawn into the size of one match, in a colour of its own if given
function framed({ part, dx, dy }, rgba, paint) {
  const out = Buffer.alloc(frame.width * frame.height * 4)
  for (let y = 0; y < part.height; y += 1) {
    for (let x = 0; x < part.width; x += 1) {
      const i = (y * part.width + x) * 4
      if (!rgba[i + 3] || (paint && rgba[i + 3] < 128)) continue
      const tx = Math.round(x + dx - frame.left)
      const ty = Math.round(y + dy - frame.top)
      if (tx < 0 || ty < 0 || tx >= frame.width || ty >= frame.height) continue
      const colour = paint ? [...paint, 255] : rgba.subarray(i, i + 4)
      out.set(colour, (ty * frame.width + tx) * 4)
    }
  }
  return out
}

const still = (rgba, size = frame) => sharp(rgba, { raw: { width: size.width, height: size.height, channels: 4 } }).png({ compressionLevel: 9 })
const moving = (frames, delays) =>
  sharp(Buffer.concat(frames), { raw: { width: frame.width, height: frame.height * frames.length, channels: 4, pageHeight: frame.height } })
    .webp({ lossless: true, loop: 0, delay: delays })

// a part alone, cut close round it, for the sidebar's choices
async function close(rgba, name) {
  const box = boundsOf({ width: frame.width, frames: [rgba] })
  const whole = await still(rgba).toBuffer()
  await sharp(whole)
    .extract({ left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top })
    .png()
    .toFile(`${OUT}/${name}.png`)
}

mkdirSync(OUT, { recursive: true })
await still(framed(placed.stick[0], stick.frames[0])).toFile(`${OUT}/stick.png`)
for (const [i, one] of placed.heads.entries()) await still(framed(one, one.part.frames[0])).toFile(`${OUT}/head-${i}.png`)
for (const [i, one] of placed.shoes.entries()) {
  const rgba = framed(one, one.part.frames[0])
  await still(rgba).toFile(`${OUT}/shoe-${i}.png`)
  await close(rgba, `shoe-${i}-close`)
}
for (const [shape, one] of placed.flames.entries()) {
  for (const [colour, hex] of FLAME_COLOR_TONES.entries()) {
    const frames = one.part.frames.map((rgba) => framed(one, rgba, rgbOf(hex)))
    await moving(frames, one.part.delays).toFile(`${OUT}/flame-${shape}-${colour}.webp`)
    await still(frames[0]).toFile(`${OUT}/flame-${shape}-${colour}.png`)
  }
  await close(framed(one, one.part.frames[0], rgbOf(SWATCH_GREY)), `flame-${shape}-close`)
}
for (const [i, one] of placed.faces.entries()) {
  const frames = one.part.frames.map((rgba) => framed(one, rgba))
  await moving(frames, one.part.delays).toFile(`${OUT}/face-${i}.webp`)
  await still(frames[0]).toFile(`${OUT}/face-${i}.png`)
  await close(frames[0], `face-${i}-close`)
}
// the shadow's shape: the stick and a head, in black
const shadow = Buffer.alloc(frame.width * frame.height * 4)
for (const one of [placed.stick[0], placed.heads[0]]) {
  framed(one, one.part.frames[0]).forEach((value, i) => {
    if (i % 4 === 3 && value > shadow[i]) shadow[i] = value
  })
}
await still(shadow).toFile(`${OUT}/shadow.png`)

const headBox = boundsOf({ width: frame.width, frames: [framed(placed.heads[0], heads[0].frames[0])] })
const share = (value, whole) => Number((value / whole).toFixed(4))
writeFileSync(
  'lib/match-figure-frame.mjs',
  `// GENERATED by scripts/generate-match-parts.mjs: the size of one match (every part's picture is this size), where its
// feet are (a share of the height: the place a match stands on) and where its head is (shares of the size).
export const MATCH_FRAME = Object.freeze({
  width: ${frame.width},
  height: ${frame.height},
  feet: ${share(shoeFoot - frame.top, frame.height)},
  head: Object.freeze({ left: ${share(headBox.left, frame.width)}, top: ${share(headBox.top, frame.height)}, right: ${share(headBox.right, frame.width)}, bottom: ${share(headBox.bottom, frame.height)} }),
})
`
)
console.log('frame', frame, 'anchors', anchors, 'stick', stickMiddle, stickFoot, 'shoe', shoeLeft, shoeFoot)
