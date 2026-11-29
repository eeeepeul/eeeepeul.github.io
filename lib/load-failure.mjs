// A page left open while the site is published anew asks for pieces of code that are gone, and the page stops with an
// error. Loading it again brings the new pieces, so that is done once by itself (app/global-error.tsx).
export const RELOADED_KEY = 'reloaded-for-missing-code'
const AGAIN_AFTER_MS = 30_000 // a page that fails again so soon is not loaded again by itself, so it never goes round

export const isMissingCode = (error) =>
  error?.name === 'ChunkLoadError' ||
  /Loading (CSS )?chunk [\w-]+ failed|Failed to load chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    String(error?.message ?? '')
  )

// Whether to load the page again by itself, noting that it is being done. `storage` keeps the note for this tab; where
// it cannot be kept, the page is left for the visitor to open again.
export function takeReload(error, storage, now = Date.now()) {
  if (!isMissingCode(error)) return false
  try {
    const last = Number(storage.getItem(RELOADED_KEY))
    if (last && now - last < AGAIN_AFTER_MS) return false
    storage.setItem(RELOADED_KEY, String(now))
    return true
  } catch {
    return false
  }
}
