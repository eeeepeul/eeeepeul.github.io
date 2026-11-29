// Looking round the house while a proof shot is aimed (components/site/StagePhoto.mjs): scrolling or pinching over the
// room brings it nearer or further (lib/room-zoom.mjs), and dragging asks the camera (FollowingCharacterWorld) to move. From the first move the camera stays where the visitor put it,
// following no one, until it is let go (the shot's window is closed).
let asked = { dx: 0, dy: 0 }
let released = false

// move the view by so many of the room's pixels (to the right and down)
export function moveRoomLook(dx, dy) {
  asked = { dx: asked.dx + dx, dy: asked.dy + dy }
}

export function releaseRoomLook() {
  asked = { dx: 0, dy: 0 }
  released = true
}

// what has been asked since the camera last looked
export function takeRoomLook() {
  const taken = { ...asked, released }
  asked = { dx: 0, dy: 0 }
  released = false
  return taken
}

// The middle of the view (in cells of the map) after a move, kept where the picture still fills the view.
// `shown`: the size the whole map is drawn at; `view`: the size of the room's box; both in the room's pixels.
export function movedLook(middle, move, shown, view, map) {
  const along = (at, by, whole, box, cells) => {
    if (whole <= box) return cells / 2
    const half = ((box / 2) / whole) * cells
    return Math.min(cells - half, Math.max(half, at + (by / whole) * cells))
  }
  return {
    x: along(middle.x, move.dx, shown.width, view.width, map.width),
    y: along(middle.y, move.dy, shown.height, view.height, map.height),
  }
}

// A turn of the wheel as how much nearer the view comes (more than 1) or goes (less): turned away from the visitor,
// nearer. A wheel may count in lines or pages; a pinch on a track pad comes as a wheel with ctrl, in small counts.
export function wheelZoom({ deltaY, deltaMode, ctrlKey }, page = 800) {
  const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? page : 1
  // (no one turn jumps further than a step of the status bar's keys)
  const turned = Math.max(-150, Math.min(150, deltaY * unit * (ctrlKey ? 6 : 1)))
  return Math.exp(-turned * 0.0015)
}

// What two fingers did between two moments: spread apart or drawn together (the zoom), and carried along (the move, in
// the same pixels; the view goes the other way).
export function pinchStep(before, after) {
  const apart = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y)
  const middle = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  const from = middle(before)
  const to = middle(after)
  return { factor: apart(before) > 0 ? apart(after) / apart(before) : 1, dx: from.x - to.x, dy: from.y - to.y }
}
