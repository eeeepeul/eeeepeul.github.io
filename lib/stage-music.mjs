// The record's song carried from page to page. The home page's player (StagePlayer) makes the sound; when the visitor goes
// on to the room of the second pages while a song is playing, the page is changed without being loaded anew
// (components/site/NavigationBridge.tsx), and the player hands its sound over here instead of stopping it. Here it goes
// on, song after song, until a player takes it back: the room's CD Player window (StageCdPlayer) or the home player.

import { assetPath } from './asset-path.mjs'
import { getVolume, subscribeVolume } from './stage-audio.mjs'
import { TRACKS } from './tracks.mjs'

let carried = null // { audio, context, analyser, track, loop }
let release = () => {}
let ask = () => false

// the player on the page tells how to learn whether it is playing; gives back a way to take that back
export function watchMusic(isPlaying) {
  ask = isPlaying
  return () => {
    if (ask === isPlaying) ask = () => false
  }
}

export const isMusicPlaying = () => Boolean(ask())

// the song after this one that can be played, round the record
export function nextTrack(track, tracks = TRACKS) {
  const playable = tracks.map((item, index) => (item.src ? index : -1)).filter((index) => index >= 0)
  return playable.length ? playable[(playable.indexOf(track) + 1) % playable.length] : track
}

// keep a playing song going: `handle` is the sound and where it stands
export function carryMusic(handle) {
  dropMusic()
  carried = { ...handle }
  const { audio } = carried
  const onEnded = () => {
    if (!carried.loop) {
      carried.track = nextTrack(carried.track)
      audio.src = assetPath(TRACKS[carried.track].src)
    }
    audio.currentTime = 0
    audio.play().catch(() => {})
  }
  audio.volume = getVolume()
  const stopVolume = subscribeVolume((value) => {
    audio.volume = value
  })
  audio.addEventListener('ended', onEnded)
  release = () => {
    audio.removeEventListener('ended', onEnded)
    stopVolume()
  }
}

// the carried sound, now the taker's to look after; nothing if none is carried
export function takeMusic() {
  const handle = carried
  release()
  release = () => {}
  carried = null
  return handle
}

// stop a carried song for good
export function dropMusic() {
  const handle = takeMusic()
  if (!handle) return
  handle.audio.pause()
  handle.context?.close?.().catch(() => {})
}
