// Draws what the room of the second pages is showing onto a canvas: the picture of the house, its moving things, the
// matches with their shadows, what they wear and what is on their minds. It reads where everything stands on the screen,
// so the shot is the view as it is (the windows and bars over the room are not in it). All its pictures are the site's
// own, so the canvas can be saved.
import { spritePlace } from './room-photo.mjs'

const GROUND = '#172019'
const SHADOW = { alpha: 0.3, matrix: [1, 0, -0.6, 0.372, 0, 0], feet: 0.994 } // as .wandering-character-shadow

const loaded = new Map()
function picture(src) {
  if (!loaded.has(src)) {
    loaded.set(
      src,
      new Promise((resolve) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = () => resolve(null)
        image.src = src
      })
    )
  }
  return loaded.get(src)
}

const ready = (node) => node.tagName === 'CANVAS' || (node.complete && node.naturalWidth > 0)
const urlOf = (value) => /url\(["']?([^"')]+)["']?\)/.exec(value || '')?.[1]

export async function captureRoom(context, root, { x, y, width, height }) {
  const view = root.getBoundingClientRect()
  const scale = width / view.width
  const place = (node) => {
    const box = node.getBoundingClientRect()
    return [x + (box.left - view.left) * scale, y + (box.top - view.top) * scale, box.width * scale, box.height * scale]
  }
  const seen = (node) => {
    const box = node.getBoundingClientRect()
    return box.width > 0 && box.right > view.left && box.left < view.right && box.bottom > view.top && box.top < view.bottom
  }
  const draw = (node) => {
    if (seen(node) && ready(node)) context.drawImage(node, ...place(node))
  }

  context.save()
  context.beginPath()
  context.rect(x, y, width, height)
  context.clip()
  context.fillStyle = GROUND
  context.fillRect(x, y, width, height)
  context.imageSmoothingEnabled = false

  const map = root.querySelector('.house-interior-map-picture')
  if (map) draw(map)

  // the moving things of the house: sheets of poses (drawn at the pose they hold now), the clock and the mushrooms
  for (const node of root.querySelectorAll('.house-fire, .house-flowers, .house-fountain')) {
    const style = getComputedStyle(node)
    const src = urlOf(style.backgroundImage)
    if (!src || !seen(node)) continue
    const sheet = await picture(src)
    if (!sheet) continue
    const box = { width: node.offsetWidth, height: node.offsetHeight }
    const [left, top, w, h] = spritePlace(style.backgroundSize, style.backgroundPosition, box)
    const [boxX, boxY, boxW, boxH] = place(node)
    const unit = boxW / box.width
    context.save()
    context.beginPath()
    context.rect(boxX, boxY, boxW, boxH)
    context.clip()
    context.drawImage(sheet, boxX + left * unit, boxY + top * unit, w * unit, h * unit)
    context.restore()
  }
  for (const node of root.querySelectorAll('.house-clock, img.house-mushroom-head')) draw(node)

  // the matches, the nearer (lower) ones over the farther
  const matches = Array.from(root.querySelectorAll('.wandering-character-entity'))
    .map((entity) => ({ entity, figure: entity.querySelector('.match-figure') }))
    .filter(({ figure }) => figure && seen(figure))
    .sort((a, b) => a.figure.getBoundingClientRect().bottom - b.figure.getBoundingClientRect().bottom)

  for (const { figure, entity } of matches) {
    const [left, top, w, h] = place(figure)
    // its shadow: the shape of the stick and the shoe, black, laid down from its feet
    const shapes = Array.from(figure.querySelectorAll('.match-figure__part--stick, .match-figure__part--head, .match-figure__part--shoe')).filter(ready)
    if (shapes.length) {
      const silhouette = document.createElement('canvas')
      silhouette.width = Math.max(1, Math.round(w))
      silhouette.height = Math.max(1, Math.round(h))
      const ink = silhouette.getContext('2d')
      ink.imageSmoothingEnabled = false
      for (const part of shapes) ink.drawImage(part, 0, 0, silhouette.width, silhouette.height)
      ink.globalCompositeOperation = 'source-in'
      ink.fillStyle = '#000'
      ink.fillRect(0, 0, silhouette.width, silhouette.height)
      const footX = left + w / 2
      const footY = top + h * SHADOW.feet
      context.save()
      context.globalAlpha = SHADOW.alpha
      context.translate(footX, footY)
      context.transform(...SHADOW.matrix)
      context.translate(-footX, -footY)
      context.drawImage(silhouette, left, top, w, h)
      context.restore()
    }
    for (const part of figure.querySelectorAll('img.match-figure__part')) draw(part)
    for (const worn of entity.querySelectorAll('img.wandering-character-accessory')) draw(worn)
  }

  // what is on their minds, line by line as it is broken on the screen
  for (const { entity } of matches) {
    const words = entity.querySelector('.wandering-character-thought')
    const text = words?.firstChild
    if (!text || !words.offsetWidth) continue
    const style = getComputedStyle(words)
    const unit = (words.getBoundingClientRect().width / words.offsetWidth) * scale
    const range = document.createRange()
    const lines = []
    for (let index = 0; index < text.length; index += 1) {
      range.setStart(text, index)
      range.setEnd(text, index + 1)
      const box = range.getClientRects()[0]
      if (!box) continue
      const line = lines.at(-1)
      if (line && Math.abs(line.top - box.top) < box.height / 2) {
        line.text += text.data[index]
        line.left = Math.min(line.left, box.left)
        line.right = Math.max(line.right, box.right)
      } else lines.push({ text: text.data[index], top: box.top, height: box.height, left: box.left, right: box.right })
    }
    context.font = `${style.fontWeight} ${parseFloat(style.fontSize) * unit}px ${style.fontFamily}`
    context.fillStyle = style.color
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    for (const line of lines) {
      context.fillText(line.text.trim(), x + ((line.left + line.right) / 2 - view.left) * scale, y + (line.top + line.height / 2 - view.top) * scale)
    }
  }
  context.restore()
}
