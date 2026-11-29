// The small map of box 6 on the second pages: which part of the whole house map the room is showing now.
// `view` and `map` are rectangles on the screen ({ left, top, width, height }): the room's window and the whole
// map as it is drawn behind it. The answer is that part as shares (0 to 1) of the map; null while either has no
// size or they do not meet.
export function shownShare(view, map) {
  if (!view?.width || !view?.height || !map?.width || !map?.height) return null
  const left = Math.max(view.left, map.left)
  const top = Math.max(view.top, map.top)
  const right = Math.min(view.left + view.width, map.left + map.width)
  const bottom = Math.min(view.top + view.height, map.top + map.height)
  if (right <= left || bottom <= top) return null
  return {
    left: (left - map.left) / map.width,
    top: (top - map.top) / map.height,
    width: (right - left) / map.width,
    height: (bottom - top) / map.height,
  }
}

// How the map lies in its box: drawn large (MINI_MAP_WIDTH) and moved so that the frame stands in the middle, but never
// showing past the map's own edge; where the frame would not fit the box (the room seen from far off) the map is drawn
// smaller, down to the whole house across the box. `share` is the frame (see shownShare), `box` the box's size.
export const MINI_MAP_WIDTH = 440
export const MINI_MAP_ASPECT = 4 / 3
export const MINI_MAP_ROOM = 0.86 // the most of the box, across or down, the frame may take

export function miniMapLayout(share, box) {
  const fits = share
    ? Math.min((box.width * MINI_MAP_ROOM) / share.width, ((box.height * MINI_MAP_ROOM) / share.height) * MINI_MAP_ASPECT)
    : MINI_MAP_WIDTH
  const width = Math.max(box.width, Math.min(MINI_MAP_WIDTH, fits))
  const height = width / MINI_MAP_ASPECT
  const place = (boxSize, mapSize, middle) =>
    mapSize <= boxSize ? (boxSize - mapSize) / 2 : Math.min(0, Math.max(boxSize - mapSize, boxSize / 2 - middle * mapSize))
  return {
    left: place(box.width, width, share ? share.left + share.width / 2 : 0.5),
    top: place(box.height, height, share ? share.top + share.height / 2 : 0.5),
    width,
    height,
  }
}
