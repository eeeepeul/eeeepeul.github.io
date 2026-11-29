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
