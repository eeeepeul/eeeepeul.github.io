// The info key blinks to ask a first visitor to press it, until it has been pressed once. The browser remembers that,
// for each page by itself: the guides of the main page and of the second pages tell different things.

export const infoSeenKey = (page) => `epeul:info-seen:${page}`

// (a private window, or blocked site data, may refuse the storage: the key then blinks again on the next visit)
const browserStorage = () => {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

export function hasSeenInfo(page, storage = browserStorage()) {
  try {
    return storage?.getItem(infoSeenKey(page)) === '1'
  } catch {
    return false
  }
}

export function rememberInfoSeen(page, storage = browserStorage()) {
  try {
    storage?.setItem(infoSeenKey(page), '1')
  } catch {
    // nothing to remember it in
  }
}
