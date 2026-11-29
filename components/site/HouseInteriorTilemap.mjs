'use client'

import { createElement, useEffect, useRef } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import {
  HOUSE_INTERIOR_LAYER_ORDER,
  HOUSE_INTERIOR_MAP,
} from '../../lib/house-interior-map.mjs'
import { HOUSE_FIRE } from '../../lib/house-fire-frames.mjs'
import { HOUSE_FLOWERS } from '../../lib/house-flower-frames.mjs'
import { HOUSE_FOUNTAIN } from '../../lib/house-fountain-frames.mjs'
import { HOUSE_MUSHROOM_HEADS, HOUSE_SHEET } from '../../lib/house-mushroom-heads.mjs'
import {
  HOUSE_INTERIOR_PIXEL_HEIGHT,
  HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT,
  HOUSE_INTERIOR_PIXEL_PALETTE,
  HOUSE_INTERIOR_PIXEL_RUNS,
  HOUSE_INTERIOR_PIXEL_SCALE,
  HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH,
  HOUSE_INTERIOR_PIXEL_WIDTH,
  HOUSE_INTERIOR_WALL_THICKNESS,
} from '../../lib/house-interior-pixel-art.mjs'
import {
  HOUSE_INTERIOR_PATTERN_PERIOD,
  isHouseInteriorPatternPixel,
  resolveHouseInteriorPattern,
} from '../../lib/house-interior-patterns.mjs'
import { HouseClock } from './HouseClock.mjs'

const tileStyle = (tile, map) => ({
  left: `${(tile.x / map.width) * 100}%`,
  top: `${(tile.y / map.height) * 100}%`,
  width: `${((tile.width ?? 1) / map.width) * 100}%`,
  height: `${((tile.height ?? 1) / map.height) * 100}%`,
})

const tileClassName = (tile) =>
  `house-interior-tile house-interior-tile--${String(tile.tileId ?? 'plain').replaceAll('_', '-')}`

const renderTile = (tile, map, layerName) =>
  createElement('div', {
    key: tile.id,
    className: tileClassName(tile),
    style: tileStyle(tile, map),
    'data-tile-id': tile.id,
    'data-tile-type': tile.tileId,
    ...(tile.room ? { 'data-room': tile.room } : {}),
    'data-layer': layerName,
    'aria-hidden': 'true',
  })

const tileAt = (regions, x, y) => {
  let tileId = 'floor-void'
  regions.forEach((region) => {
    const isInside =
      x >= region.x &&
      x < region.x + region.width &&
      y >= region.y &&
      y < region.y + region.height
    if (isInside) tileId = region.tileId
  })
  return tileId
}

const createFloorTiles = (map) => {
  const regions = map.layers.floor ?? []
  const tiles = []
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      const tileId = tileAt(regions, x, y)
      tiles.push({ id: `floor-${x}-${y}`, tileId, x, y, width: 1, height: 1 })
    }
  }
  return tiles
}

const renderLayer = (layerName, tiles, map) =>
  createElement(
    'div',
    {
      key: layerName,
      className: `house-interior-map-layer house-interior-map-layer--${layerName}`,
      'data-layer': layerName,
      'aria-hidden': 'true',
      hidden: true,
    },
    tiles.map((tile) => renderTile(tile, map, layerName))
  )

const renderCollisionLayer = (map) =>
  createElement(
    'div',
    {
      key: 'collision',
      className: 'house-interior-data-layer',
      'data-layer': 'collision',
      hidden: true,
    },
    (map.collision ?? []).map(({ x, y }) =>
      createElement('span', {
        key: `${x}:${y}`,
        'data-cell': `${x}:${y}`,
      })
    )
  )

const renderSpawnLayer = (map) =>
  createElement(
    'div',
    {
      key: 'spawn_points',
      className: 'house-interior-data-layer',
      'data-layer': 'spawn_points',
      hidden: true,
    },
    (map.spawn_points ?? []).map(({ id, room, x, y }) =>
      createElement('span', {
        key: id,
        'data-spawn-id': id,
        'data-room': room,
        'data-position': `${x}:${y}`,
      })
    )
  )

const hasWallCell = (wallCells, x, y) => wallCells.has(`${x}:${y}`)

const createWallPixelMask = (map) => {
  const scaleX = HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH / map.width
  const scaleY = HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT / map.height
  const paddingX = Math.ceil(scaleX)
  const paddingY = Math.ceil(scaleY)
  const mask = new Set()

  ;(map.layers.walls ?? []).forEach(({ x, y }) => {
    const left = Math.max(0, Math.floor(x * scaleX - paddingX))
    const top = Math.max(0, Math.floor(y * scaleY - paddingY))
    const right = Math.min(
      HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH,
      Math.ceil((x + 1) * scaleX + paddingX)
    )
    const bottom = Math.min(
      HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT,
      Math.ceil((y + 1) * scaleY + paddingY)
    )
    for (let pixelY = top; pixelY < bottom; pixelY += 1) {
      for (let pixelX = left; pixelX < right; pixelX += 1) {
        mask.add(`${pixelX}:${pixelY}`)
      }
    }
  })

  return mask
}

const drawPixelRuns = (context, map) => {
  const wallPixelMask = createWallPixelMask(map)
  const patternCells = createPatternCellMap(map)
  const scaleX = HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH / map.width
  const scaleY = HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT / map.height

  HOUSE_INTERIOR_PIXEL_RUNS.forEach(({ color, x, y, length }) => {
    const renderedColor = color === 'lightBlue' ? 'white' : color
    let segmentStart = null
    let segmentColor = null

    for (let offset = 0; offset <= length; offset += 1) {
      let nextColor = null
      if (offset < length) {
        const pixelX = x + offset
        const tileX = Math.min(map.width - 1, Math.floor(pixelX / scaleX))
        const tileY = Math.min(map.height - 1, Math.floor(y / scaleY))
        const pattern = patternCells[tileY * map.width + tileX]

        if (pattern) {
          nextColor = isHouseInteriorPatternPixel(pattern.motif, pixelX, y)
            ? HOUSE_INTERIOR_PIXEL_PALETTE[pattern.color]
            : HOUSE_INTERIOR_PIXEL_PALETTE.white
        } else if (color !== 'blue' || !wallPixelMask.has(`${pixelX}:${y}`)) {
          const sourceColor = color === 'blue' ? 'teal' : renderedColor
          nextColor = HOUSE_INTERIOR_PIXEL_PALETTE[sourceColor]
        }
      }

      if (nextColor !== segmentColor && segmentStart !== null) {
        context.fillStyle = segmentColor
        context.fillRect(x + segmentStart, y, offset - segmentStart, 1)
        segmentStart = null
      }
      if (nextColor !== null && segmentStart === null) segmentStart = offset
      segmentColor = nextColor
    }
  })
}

const fillPatternCellMap = (cellMap, tiles, map) => {
  tiles.forEach((tile) => {
    const pattern = resolveHouseInteriorPattern(tile.tileId)
    for (let tileY = tile.y; tileY < tile.y + (tile.height ?? 1); tileY += 1) {
      for (let tileX = tile.x; tileX < tile.x + (tile.width ?? 1); tileX += 1) {
        cellMap[tileY * map.width + tileX] = pattern
      }
    }
  })
}

const resolveRugVisualBounds = (rug) => {
  if (rug.id !== 'living-rug') return rug

  const visualHeight = 3
  return {
    ...rug,
    y: rug.y + (rug.height ?? 1) - visualHeight,
    height: visualHeight,
  }
}

const createPatternCellMap = (map) => {
  const cellMap = new Array(map.width * map.height).fill(null)
  const decor = map.layers.decor ?? []
  const rugs = decor
    .filter(({ tileId }) => String(tileId).startsWith('rug-'))
    .map(resolveRugVisualBounds)
  const foregroundDecor = decor.filter(({ tileId }) => !String(tileId).startsWith('rug-'))

  fillPatternCellMap(cellMap, rugs, map)
  fillPatternCellMap(cellMap, map.layers.furniture ?? [], map)
  fillPatternCellMap(cellMap, foregroundDecor, map)
  fillPatternCellMap(cellMap, map.layers.doors_windows ?? [], map)
  return cellMap
}

const drawPatternedRugs = (context, map) => {
  const scaleX = HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH / map.width
  const scaleY = HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT / map.height
  const inset = 2

  ;(map.layers.decor ?? [])
    .filter(({ tileId }) => String(tileId).startsWith('rug-'))
    .map(resolveRugVisualBounds)
    .forEach((rug) => {
      const pattern = resolveHouseInteriorPattern(rug.tileId)
      if (!pattern) return

      const left = Math.round(rug.x * scaleX) + inset
      const top = Math.round(rug.y * scaleY) + inset
      const right = Math.round((rug.x + (rug.width ?? 1)) * scaleX) - inset
      const bottom = Math.round((rug.y + (rug.height ?? 1)) * scaleY) - inset

      context.fillStyle = HOUSE_INTERIOR_PIXEL_PALETTE[pattern.color]
      for (let pixelY = top; pixelY < bottom; pixelY += 1) {
        let segmentStart = null
        for (let pixelX = left; pixelX <= right; pixelX += 1) {
          const isPatternPixel =
            pixelX < right &&
            isHouseInteriorPatternPixel(pattern.motif, pixelX, pixelY)
          if (isPatternPixel && segmentStart === null) segmentStart = pixelX
          if (!isPatternPixel && segmentStart !== null) {
            context.fillRect(segmentStart, pixelY, pixelX - segmentStart, 1)
            segmentStart = null
          }
        }
      }
    })
}

const drawRugInsets = (context, map) => {
  const scaleX = HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH / map.width
  const scaleY = HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT / map.height
  const inset = 2

  context.fillStyle = HOUSE_INTERIOR_PIXEL_PALETTE.white
  ;(map.layers.decor ?? [])
    .filter(({ tileId }) => String(tileId).startsWith('rug-'))
    .map(resolveRugVisualBounds)
    .forEach((rug) => {
      const left = Math.round(rug.x * scaleX)
      const top = Math.round(rug.y * scaleY)
      const right = Math.round((rug.x + (rug.width ?? 1)) * scaleX)
      const bottom = Math.round((rug.y + (rug.height ?? 1)) * scaleY)
      const width = right - left
      const height = bottom - top

      context.fillRect(left, top, width, inset)
      context.fillRect(left, bottom - inset, width, inset)
      context.fillRect(left, top, inset, height)
      context.fillRect(right - inset, top, inset, height)
    })
}

const firstPatternCenter = (start) => {
  const centerOffset = HOUSE_INTERIOR_PATTERN_PERIOD / 2
  return (
    Math.ceil((start - centerOffset) / HOUSE_INTERIOR_PATTERN_PERIOD) *
      HOUSE_INTERIOR_PATTERN_PERIOD +
    centerOffset
  )
}

const drawHorizontalWallSegment = (context, left, top, width, thickness) => {
  context.fillRect(left, top, width, thickness)
  for (
    let pixelX = firstPatternCenter(left);
    pixelX < left + width;
    pixelX += HOUSE_INTERIOR_PATTERN_PERIOD
  ) {
    context.fillRect(pixelX, Math.round(top) - 2, 1, 5)
  }
}

const drawVerticalWallSegment = (context, left, top, height, thickness) => {
  context.fillRect(left, top, thickness, height)
  for (
    let pixelY = firstPatternCenter(top);
    pixelY < top + height;
    pixelY += HOUSE_INTERIOR_PATTERN_PERIOD
  ) {
    context.fillRect(Math.round(left) - 2, pixelY, 5, 1)
  }
}

const drawWallSegments = (context, map) => {
  const scaleX = HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH / map.width
  const scaleY = HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT / map.height
  const wallCells = new Set((map.layers.walls ?? []).map(({ x, y }) => `${x}:${y}`))
  const thickness = HOUSE_INTERIOR_WALL_THICKNESS

  context.fillStyle = HOUSE_INTERIOR_PIXEL_PALETTE.wall
  ;(map.layers.walls ?? []).forEach(({ x, y }) => {
    const left = x * scaleX
    const top = y * scaleY
    const hasAbove = hasWallCell(wallCells, x, y - 1)
    const hasBelow = hasWallCell(wallCells, x, y + 1)
    const hasLeft = hasWallCell(wallCells, x - 1, y)
    const hasRight = hasWallCell(wallCells, x + 1, y)
    const isHorizontalSegment = (hasLeft || hasRight) && !hasAbove && !hasBelow
    const isVerticalSegment = (hasAbove || hasBelow) && !hasLeft && !hasRight

    if (isHorizontalSegment) {
      drawHorizontalWallSegment(context, left, top, scaleX, thickness)
      if (!hasLeft) drawVerticalWallSegment(context, left, top, scaleY, thickness)
      if (!hasRight) {
        drawVerticalWallSegment(
          context,
          (x + 1) * scaleX - thickness,
          top,
          scaleY,
          thickness
        )
      }
      return
    }

    if (isVerticalSegment) {
      drawVerticalWallSegment(context, left, top, scaleY, thickness)
      if (!hasAbove) drawHorizontalWallSegment(context, left, top, scaleX, thickness)
      if (!hasBelow) {
        drawHorizontalWallSegment(
          context,
          left,
          (y + 1) * scaleY - thickness,
          scaleX,
          thickness
        )
      }
      return
    }

    if (!hasAbove) {
      drawHorizontalWallSegment(context, left, top, scaleX, thickness)
    }
    if (!hasBelow) {
      drawHorizontalWallSegment(
        context,
        left,
        (y + 1) * scaleY - thickness,
        scaleX,
        thickness
      )
    }
    if (!hasLeft) {
      drawVerticalWallSegment(context, left, top, scaleY, thickness)
    }
    if (!hasRight) {
      drawVerticalWallSegment(
        context,
        (x + 1) * scaleX - thickness,
        top,
        scaleY,
        thickness
      )
    }
  })
}

export const drawPixelScene = (context, map = HOUSE_INTERIOR_MAP) => {
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH, HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT)
  context.fillStyle = HOUSE_INTERIOR_PIXEL_PALETTE.white
  context.fillRect(0, 0, HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH, HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT)

  drawPatternedRugs(context, map)

  drawPixelRuns(context, map)

  drawRugInsets(context, map)

  drawWallSegments(context, map)
}

export function HouseInteriorTilemap({ map = HOUSE_INTERIOR_MAP }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    const tilemap = canvas.closest('.house-interior-tilemap')
    const draw = () => {
      const context = canvas.getContext('2d')
      if (!context) return
      canvas.width = HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH
      canvas.height = HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT
      drawPixelScene(context, map)
      tilemap?.setAttribute('data-pixel-ready', 'true')
    }

    draw()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [map])

  const layers = [
    renderLayer('floor', createFloorTiles(map), map),
    renderLayer('walls', map.layers.walls ?? [], map),
    renderLayer('doors_windows', map.layers.doors_windows ?? [], map),
    renderLayer('furniture', map.layers.furniture ?? [], map),
    renderLayer('decor', map.layers.decor ?? [], map),
    renderCollisionLayer(map),
    renderSpawnLayer(map),
  ]

  return createElement(
    'div',
    {
      className: 'house-interior-tilemap',
      'data-map-width': map.width,
      'data-map-height': map.height,
      'data-tile-size': map.tileSize,
      'data-layer-order': HOUSE_INTERIOR_LAYER_ORDER.join(','),
      'aria-label': '미발화하우스 실내 배경',
      role: 'img',
    },
    createElement('img', {
      className: 'house-interior-pixel-poster',
      src: assetPath('media/house-interior-poster.png'),
      width: HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH,
      height: HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT,
      alt: '',
      fetchPriority: 'high',
      decoding: 'sync',
      draggable: false,
      'aria-hidden': 'true',
    }),
    createElement('canvas', {
      ref: canvasRef,
      className: 'house-interior-pixel-canvas',
      width: HOUSE_INTERIOR_PIXEL_BUFFER_WIDTH,
      height: HOUSE_INTERIOR_PIXEL_BUFFER_HEIGHT,
      'data-pixel-width': HOUSE_INTERIOR_PIXEL_WIDTH,
      'data-pixel-height': HOUSE_INTERIOR_PIXEL_HEIGHT,
      'data-pixel-scale': HOUSE_INTERIOR_PIXEL_SCALE,
      draggable: false,
      'aria-hidden': 'true',
    }),
    // The picture of the house seen from above (the supplied furnished plan, 1024 x 800, laid in the middle of a 1200 x 900
    // sheet of its dark outside so that it is 4:3 as the map is, and drawn in a fine grain twice as wide and high,
    // 2400 x 1800; scripts/generate-house-map.mjs makes it), laid over the drawn room as the background the matches walk
    // on. Each of its pixels is drawn hard-edged (image-rendering: pixelated), 2 of the room's pixels wide when the room is
    // shown at its size (4800 / 2400), so it does not blur when it is made larger. The map under it (where the matches may
    // walk) is made from the same plan (lib/house-map-walk.mjs).
    createElement('img', {
      className: 'house-interior-map-picture',
      src: assetPath('media/house-map-room.png'),
      width: 2400,
      height: 1800,
      alt: '',
      decoding: 'async',
      draggable: false,
      'aria-hidden': 'true',
    }),
    // The warm light the fire throws round the fireplace, flickering with it.
    createElement('div', { className: 'house-fire-glow', 'aria-hidden': 'true' }),
    // The fire in the fireplace: its poses side by side in one picture, shown one after another in jumps.
    createElement('div', {
      className: 'house-fire',
      'aria-hidden': 'true',
      style: {
        left: `${(HOUSE_FIRE.x / HOUSE_SHEET.width) * 100}%`,
        top: `${(HOUSE_FIRE.y / HOUSE_SHEET.height) * 100}%`,
        width: `${(HOUSE_FIRE.width / HOUSE_SHEET.width) * 100}%`,
        height: `${(HOUSE_FIRE.height / HOUSE_SHEET.height) * 100}%`,
        backgroundImage: `url(${HOUSE_FIRE.src})`,
        backgroundSize: `${HOUSE_FIRE.frames * 100}% 100%`,
      },
    }),
    // The hands of the big clock in the clock room, telling the time in Korea.
    createElement(HouseClock),
    // The flowers of the garden's beds, swaying: their poses side by side in one picture, shown one after another in jumps.
    createElement('div', {
      className: 'house-flowers',
      'aria-hidden': 'true',
      style: {
        left: `${(HOUSE_FLOWERS.x / HOUSE_SHEET.width) * 100}%`,
        top: `${(HOUSE_FLOWERS.y / HOUSE_SHEET.height) * 100}%`,
        width: `${(HOUSE_FLOWERS.width / HOUSE_SHEET.width) * 100}%`,
        height: `${(HOUSE_FLOWERS.height / HOUSE_SHEET.height) * 100}%`,
        backgroundImage: `url(${HOUSE_FLOWERS.src})`,
        backgroundSize: `${HOUSE_FLOWERS.frames * 100}% 100%`,
      },
    }),
    // The water of the garden's fountain: its poses side by side in one picture, shown one after another in jumps.
    createElement('div', {
      className: 'house-fountain',
      'aria-hidden': 'true',
      style: {
        left: `${(HOUSE_FOUNTAIN.x / HOUSE_SHEET.width) * 100}%`,
        top: `${(HOUSE_FOUNTAIN.y / HOUSE_SHEET.height) * 100}%`,
        width: `${(HOUSE_FOUNTAIN.width / HOUSE_SHEET.width) * 100}%`,
        height: `${(HOUSE_FOUNTAIN.height / HOUSE_SHEET.height) * 100}%`,
        backgroundImage: `url(${HOUSE_FOUNTAIN.src})`,
        backgroundSize: `${HOUSE_FOUNTAIN.frames * 100}% 100%`,
      },
    }),
    // The mushrooms' heads, laid over their stems in the picture, each nodding from side to side by one of the
    // picture's pixels in jumps, as in stop motion; no two in step.
    createElement(
      'div',
      { className: 'house-mushrooms', 'aria-hidden': 'true' },
      HOUSE_MUSHROOM_HEADS.map((head, index) =>
        createElement('img', {
          key: head.name,
          className: 'house-mushroom-head',
          src: head.src,
          width: head.width,
          height: head.height,
          alt: '',
          draggable: false,
          style: {
            left: `${(head.x / HOUSE_SHEET.width) * 100}%`,
            top: `${(head.y / HOUSE_SHEET.height) * 100}%`,
            width: `${(head.width / HOUSE_SHEET.width) * 100}%`,
            height: `${(head.height / HOUSE_SHEET.height) * 100}%`,
            // one picture pixel, as a share of the head's own width
            '--nod': `${100 / head.width}%`,
            animationDuration: `${1.4 + (index % 4) * 0.2}s`,
            animationDelay: `-${((index * 7) % 16) / 10}s`,
          },
        })
      )
    ),
    layers
  )
}
