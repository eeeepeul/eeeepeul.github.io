// Keeps the words over the matches' heads from lying over one another while the matches pass each other: where two would,
// one of them is raised clear above the other for as long as that lasts.

const GAP = 2 // pixels left between one's words and another's

const overlap = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height

// `boxes`: where each one's words would be, [{ id, left, top, width, height }], and how far they were raised last time
// (`lift`). Gives back, by id, how far to raise each now (0: where they belong). One already raised stays the one to
// give way, so words do not jump to and fro between two that are passing.
export function liftWords(boxes) {
  const inTurn = boxes.map((box, order) => ({ ...box, order })).sort((a, b) => (a.lift ?? 0) - (b.lift ?? 0) || a.order - b.order)
  const placed = []
  const lifts = new Map()
  for (const box of inTurn) {
    let { top } = box
    // each time words are in the way, go just above them; going up, it can only meet others higher still
    let inWay = placed.find((other) => overlap({ ...box, top }, other))
    while (inWay) {
      top = inWay.top - box.height - GAP
      inWay = placed.find((other) => overlap({ ...box, top }, other))
    }
    placed.push({ ...box, top })
    lifts.set(box.id, box.top - top)
  }
  return lifts
}
