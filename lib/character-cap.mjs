// How many matches the house of the second pages holds: twelve at most, the room's own (the npcs) counted in. A match a
// visitor made stays in the house after the visitor has left (it is kept in the shared storage,
// lib/shared-characters.mjs). When there are too many, the npcs make room first, the one that came in first before the
// others; only when no npc is left do the visitors' matches that came in first go.

export const MAX_CHARACTERS = 12

const isNpc = (id) => id.startsWith('npc-')
const isShared = (id) => id.startsWith('shared-character-')

// `ids`: every match there is, each kind in the order they came in (the shared ones as the storage gives them, oldest
// first). Gives back the ones in the house, in the order they came in.
export function capCharacters(ids, max = MAX_CHARACTERS) {
  const inOrder = [
    // the room's own were there first,
    ...ids.filter(isNpc),
    // then the visitors' matches already recorded,
    ...ids.filter(isShared),
    // and last the ones just put in on this page, still being recorded
    ...ids.filter((id) => !isNpc(id) && !isShared(id)),
  ]
  return inOrder.slice(Math.max(0, inOrder.length - max))
}
