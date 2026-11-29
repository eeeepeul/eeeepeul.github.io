// Makes the little pictures laid on the colour choices of the second pages' sidebar: a thin spray of dots, thicker
// towards the bottom. The dots are only see-through black, so each picture lies on any colour.
//   node scripts/generate-swatch-art.mjs
// - public/media/swatch/dots-0.png ... dots-3.png: one for each of the four places in a row.
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'

const OUT = 'public/media/swatch'
// one dot is drawn about 3 pixels wide in a choice (97 x 77, less the rim round it)
const WIDTH = 30
const HEIGHT = 23
const FIRST_ROW = 9 // the dots begin here
const THICKEST = 0.5 // at the bottom every other dot at most, so the colour still shows
const DOT = [0, 0, 0, 34]
const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] // the usual 4 x 4 order of an even dither
const PLACES = 4

mkdirSync(OUT, { recursive: true })
await Promise.all(
  Array.from({ length: PLACES }, (_, index) => {
    const pixels = Buffer.alloc(WIDTH * HEIGHT * 4)
    for (let row = 0; row < HEIGHT; row += 1) {
      for (let column = 0; column < WIDTH; column += 1) {
        // the edge of the dots rolls gently, differently in each place
        const reach = (row + Math.sin((column + index * 7) / 5) * 2 - FIRST_ROW) / (HEIGHT - 1 - FIRST_ROW)
        if (Math.min(reach, 1) * THICKEST * 16 > ORDER[(row % 4) * 4 + (column % 4)]) pixels.set(DOT, (row * WIDTH + column) * 4)
      }
    }
    return sharp(pixels, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } }).png().toFile(`${OUT}/dots-${index}.png`)
  })
)
