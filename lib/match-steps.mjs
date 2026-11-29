// The matches walk as in stop motion: each holds a pose and a place for a moment and then takes its next little step,
// all at once, with no sliding between. They waddle: lean to one side, hop upright, lean to the other, hop upright.

export const STEP_MS = 140 // how long a pose is held
export const STEP_POSES = 4 // 0 leaning left, 1 up, 2 leaning right, 3 up

// which step a match is at: no two matches step in the very same moment
export const beatAt = (milliseconds, index = 0) => Math.floor((milliseconds + index * 53) / STEP_MS)

// the pose of a step: one of the waddle's while the match goes somewhere, standing straight while it does not
export const poseAt = (beat, moving) => (moving ? String(((beat % STEP_POSES) + STEP_POSES) % STEP_POSES) : 'still')
