// The rooms of the house on the second pages that have a sound of their own, heard while the followed match is in them or
// near them (components/site/RoomSounds.mjs): where each room is on the floor the matches walk on, how near is near, and
// how its recording is played round and round.

// a room: [left, top, right, bottom] in cells of lib/house-map-walk.mjs (6 x 6 pixels of the sheet; the picture of the
// house lies 88, 50 into the sheet)
export const CLOCK_ROOM = Object.freeze({ left: 144, top: 45, right: 175, bottom: 60.4 })
export const FIREPLACE_ROOM = Object.freeze({ left: 48, top: 72, right: 87, bottom: 90 })

// is a place on the floor (the middle of where a match stands, in cells) in a room?
export const isInRoom = ({ x, y }, { left, top, right, bottom }) => x >= left && x < right && y >= top && y < bottom

// how far outside its room a sound still carries, in cells (a cell is 6 pixels of the sheet; a room is some 30 wide)
export const EARSHOT = 24

// how loud a room's sound is at a place, 0 to 1: all of it in the room, less and less going away from it, and nothing
// from EARSHOT cells off
export function nearness({ x, y }, area) {
  if (isInRoom({ x, y }, area)) return 1
  const far = Math.hypot(Math.max(area.left - x, 0, x - area.right), Math.max(area.top - y, 0, y - area.bottom))
  return far >= EARSHOT ? 0 : (1 - far / EARSHOT) ** 1.5
}

// The clock's sound: eight ticks, one every `period` seconds of the recording. Played `period` times as fast (too little
// to hear) its ticks come a second apart exactly, with the big clock's second hand; and a loop of eight periods keeps the
// beat unbroken.
export const TICKING = Object.freeze({ period: 1.00229, ticks: 8 })
export const TICK_LOOP = TICKING.period * TICKING.ticks // in seconds of the recording

// where in the recording to start, so that its ticks fall at the start of each second: `onset` is where its first tick
// begins (seconds of the recording), `milliseconds` how far into the present second it is
export const tickOffset = (onset, milliseconds) => (onset + (milliseconds / 1000) * TICKING.period) % TICK_LOOP

// where the first tick begins in the decoded sound (a decoder may put a little silence before it)
export function firstTick(samples, rate) {
  const at = samples.findIndex((value) => Math.abs(value) > 0.02)
  return at < 0 ? 0 : at / rate
}

// an mp3 begins and ends with a moment of silence, left out of a loop
const EDGE = 0.05

// Each room's sound: its recording, how loud it is beside the stage's volume (`level`), how fast it is played, and for a
// decoded recording its loop and where in it to begin at a moment (`now`, milliseconds).
export const ROOM_SOUNDS = Object.freeze([
  Object.freeze({
    name: 'clock room',
    area: CLOCK_ROOM,
    src: 'media/clock-ticking.mp3',
    level: 1,
    rate: TICKING.period,
    loop: (recording) => [0, Math.min(TICK_LOOP, recording.duration)],
    startAt: (recording, now) => tickOffset(firstTick(recording.getChannelData(0), recording.sampleRate), now % 1000),
  }),
  Object.freeze({
    name: 'fireplace room',
    area: FIREPLACE_ROOM,
    src: 'media/fireplace-fire.mp3',
    // the fire was recorded quietly
    level: 1.4,
    rate: 1,
    loop: (recording) => [EDGE, recording.duration - EDGE],
    // each time from another place in the fire's crackling
    startAt: (recording, now) => EDGE + ((now / 1000) % (recording.duration - EDGE * 2)),
  }),
])

// the sounds heard at a place, each with how loud: [{ room, level }]
export const soundsAt = (place) => ROOM_SOUNDS.map((room) => ({ room, level: nearness(place, room.area) })).filter(({ level }) => level > 0)
