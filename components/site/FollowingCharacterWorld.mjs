'use client'

import { getRoomZoom } from '../../lib/room-zoom.mjs'
import { movedLook, takeRoomLook } from '../../lib/room-look.mjs'
import { createElement, useEffect, useRef } from 'react'
import { MATCH_FRAME } from '../../lib/match-figure-frame.mjs'
import { FLAME_CHOICES, SHADOW_SRC, choiceOf, shoeSrc } from '../../lib/match-parts.mjs'
import { MatchFigure } from './MatchFigure.mjs'
import { HOUSE_INTERIOR_MAP } from '../../lib/house-interior-map.mjs'
import {
  createInteriorNavigation,
  createWanderState,
} from '../../lib/house-interior-navigation.mjs'
import { beatAt, poseAt } from '../../lib/match-steps.mjs'
import { scatterCell } from '../../lib/match-scatter.mjs'
import { START_WAIT, freePlaceNear, walkAmongOthers } from '../../lib/match-walk.mjs'
import { liftWords } from '../../lib/word-layout.mjs'

const LIVING_ROOM_CAMERA_FOCUS = { x: 31, y: 24 }
// Where the camera looks while no match is being followed: the part of the house picture of the supplied view (the
// dining room, the bedroom under it and the pond), in map cells. A match that is added still starts in the living room
// (LIVING_ROOM_CAMERA_FOCUS) and the camera follows it as before.
export const OVERVIEW_CAMERA_FOCUS = { x: 24, y: 37.4 }

// A map may ask for its matches to stand in the middle of their cells (cellCenter: 0.5); the earlier room has them at
// the corner, as before.
const getMapPoint = (state, map) => ({
  x: ((state.x + (map.cellCenter ?? 0)) / map.width) * 100,
  y: ((state.y + (map.cellCenter ?? 0)) / map.height) * 100,
})

// `zoom` is how much the room is enlarged about the view (see lib/room-zoom.mjs); the middle of the view, in cells of the
// map, is left on the world for the status bar to read
const applyCamera = (cameraWorld, viewport, target, map, zoom = 1) => {
  const worldWidth = cameraWorld.clientWidth
  const worldHeight = cameraWorld.clientHeight
  const viewportWidth = viewport.clientWidth
  const viewportHeight = viewport.clientHeight
  if (!worldWidth || !worldHeight || !viewportWidth || !viewportHeight) return

  const shownWidth = worldWidth * zoom
  const shownHeight = worldHeight * zoom
  const targetX = (target.x / map.width) * shownWidth
  const targetY = (target.y / map.height) * shownHeight
  const minX = Math.min(0, viewportWidth - shownWidth)
  const minY = Math.min(0, viewportHeight - shownHeight)
  const x = Math.min(0, Math.max(minX, viewportWidth / 2 - targetX))
  const y = Math.min(0, Math.max(minY, viewportHeight / 2 - targetY))

  cameraWorld.style.transformOrigin = '0 0'
  cameraWorld.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${zoom})`
  cameraWorld.dataset.viewX = (((viewportWidth / 2 - x) / shownWidth) * map.width).toFixed(2)
  cameraWorld.dataset.viewY = (((viewportHeight / 2 - y) / shownHeight) * map.height).toFixed(2)
}

const DEFAULT_LOOK = Object.freeze({ 'match-color': 0, expression: 0, 'flame-color': 0, 'flame-shape': 0, shoes: 0 })

// Raises the words of any match whose words would lie over another's (lib/word-layout.mjs). All in the page's own
// pixels, before the camera enlarges them.
const keepWordsApart = (nodes) => {
  const boxes = []
  nodes.forEach((node, id) => {
    const words = node.querySelector?.('.wandering-character-thought')
    if (!words) return
    // a match stands on its feet: it is drawn half its width to the left of its place and nearly all its height above
    boxes.push({
      id,
      words,
      left: node.offsetLeft - words.offsetWidth / 2,
      top: node.offsetTop - node.offsetHeight * MATCH_FRAME.feet + words.offsetTop,
      width: words.offsetWidth,
      height: words.offsetHeight,
      lift: Number(words.dataset.lift) || 0,
    })
  })
  const lifts = liftWords(boxes)
  boxes.forEach(({ id, words }) => {
    const lift = Math.round(lifts.get(id))
    words.dataset.lift = String(lift)
    words.style.translate = lift ? `0 ${-lift}px` : ''
  })
}

export function FollowingCharacterWorld({
  activeCharacterId,
  characterIds,
  characterCustomizations = {},
  characterAccessories = {},
  characterThoughts = {},
  map = HOUSE_INTERIOR_MAP,
  cameraWorldRef,
  viewportRef,
}) {
  const activeCharacterRef = useRef(activeCharacterId)
  const characterNodesRef = useRef(new Map())
  const motionStatesRef = useRef(new Map())
  // the last step each match took: which beat, and where it stood
  const stepsRef = useRef(new Map())
  const worldRef = useRef(null)
  const navigationRef = useRef(null)
  // where the visitor has moved the view while aiming a proof shot (lib/room-look.mjs); nowhere: the camera is its own.
  // (kept apart from the walking below, which starts over whenever the matches in the house change)
  const lookRef = useRef(null)

  activeCharacterRef.current = activeCharacterId

  useEffect(() => {
    navigationRef.current = createInteriorNavigation(map)
  }, [map])

  useEffect(() => {
    const characterWorld = worldRef.current
    const viewport = viewportRef?.current
    const cameraWorld = cameraWorldRef?.current
    if (!characterWorld || !viewport || !cameraWorld) return undefined

    const navigation = navigationRef.current ?? createInteriorNavigation(map)
    navigationRef.current = navigation
    let frameId = 0
    let previousTime = performance.now()
    let zoomNow = getRoomZoom()

    // one that has left the house is forgotten: should it come back, it finds a free place anew
    for (const id of [...motionStatesRef.current.keys()]) {
      if (!characterIds.includes(id)) {
        motionStatesRef.current.delete(id)
        stepsRef.current.delete(id)
      }
    }

    // where the other matches in the house stand
    const placesBut = (characterId) =>
      characterIds.filter((id) => id !== characterId).map((id) => motionStatesRef.current.get(id)).filter(Boolean)

    const getInitialState = (characterId) => {
      // the visitor's own match starts where the camera finds it (in the house picture, the front corridor), at once
      if (characterId === activeCharacterRef.current) {
        const wanted = navigation.resolveWalkableCell(map.startCell ?? LIVING_ROOM_CAMERA_FOCUS)
        return createWanderState(freePlaceNear(wanted, navigation, placesBut(characterId)), Math.random)
      }
      // every other somewhere of its own, away from those already in the house (lib/match-scatter.mjs), and sets out when
      // it likes (lib/match-walk.mjs)
      const taken = placesBut(characterId)
      return { ...createWanderState(scatterCell(navigation.walkableCells, taken), Math.random), rest: Math.random() * START_WAIT }
    }

    const animate = (currentTime) => {
      const deltaSeconds = Math.min(0.05, Math.max(0, (currentTime - previousTime) / 1000))
      previousTime = currentTime

      let stepped = false
      characterNodesRef.current.forEach((character, characterId) => {
        const index = characterIds.indexOf(characterId)
        const previousState = motionStatesRef.current.get(characterId) ?? getInitialState(characterId)
        // it walks on among the others, passing them freely but not going along with one
        const nextState = walkAmongOthers(
          previousState,
          navigation,
          deltaSeconds,
          map.walkSpeed,
          placesBut(characterId),
          previousState.random ?? Math.random
        )

        motionStatesRef.current.set(characterId, nextState)
        // the match is moved on the page a step at a time (lib/match-steps.mjs), not at every frame
        const beat = beatAt(currentTime, Math.max(0, index))
        const last = stepsRef.current.get(characterId)
        if (last?.beat === beat && last.node === character) return
        const moving = Boolean(last) && Math.hypot(nextState.x - last.x, nextState.y - last.y) > 0.01
        stepsRef.current.set(characterId, { beat, node: character, x: nextState.x, y: nextState.y })
        const point = getMapPoint(nextState, map)
        character.style.left = `${point.x}%`
        character.style.top = `${point.y}%`
        character.dataset.step = poseAt(beat, moving)
        stepped = true
      })
      if (stepped) keepWordsApart(characterNodesRef.current)

      // (a match that has left the house is not followed)
      const activeId = characterIds.includes(activeCharacterRef.current) ? activeCharacterRef.current : null
      const activeState = activeId ? motionStatesRef.current.get(activeId) : null
      const ownTarget = activeState ?? map.overviewFocus ?? OVERVIEW_CAMERA_FOCUS
      // the zoom the keys ask for is reached smoothly, not in one jump
      const wanted = getRoomZoom()
      zoomNow += (wanted - zoomNow) * (1 - Math.exp(-deltaSeconds / 0.1))
      if (Math.abs(wanted - zoomNow) < 0.0005) zoomNow = wanted
      const asked = takeRoomLook()
      if (asked.released) lookRef.current = null
      if (asked.dx || asked.dy) {
        // (from where the view is now)
        const from = lookRef.current ?? { x: Number(cameraWorld.dataset.viewX ?? ownTarget.x), y: Number(cameraWorld.dataset.viewY ?? ownTarget.y) }
        lookRef.current = movedLook(
          from,
          asked,
          { width: cameraWorld.clientWidth * zoomNow, height: cameraWorld.clientHeight * zoomNow },
          { width: viewport.clientWidth, height: viewport.clientHeight },
          map
        )
      }
      applyCamera(cameraWorld, viewport, lookRef.current ?? ownTarget, map, zoomNow)
      cameraWorld.dataset.cameraMode = activeState ? 'following' : 'living-room'
      // where the followed match stands, in cells of the map, for what depends on the room it is in (RoomSounds)
      if (activeState) {
        cameraWorld.dataset.followX = (activeState.x + (map.cellCenter ?? 0)).toFixed(2)
        cameraWorld.dataset.followY = (activeState.y + (map.cellCenter ?? 0)).toFixed(2)
      } else {
        delete cameraWorld.dataset.followX
        delete cameraWorld.dataset.followY
      }

      frameId = requestAnimationFrame(animate)
    }

    frameId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frameId)
  }, [cameraWorldRef, characterIds, map, viewportRef])

  return createElement(
    'div',
    {
      ref: worldRef,
      className: `character-world${activeCharacterId ? ' is-following' : ''}`,
      'data-active-character': activeCharacterId ?? '',
    },
    characterIds.map((characterId) => {
      // (until its choices are known a match shows the first of each)
      const customization = characterCustomizations[characterId] ?? DEFAULT_LOOK
      const shape = choiceOf(customization['flame-shape'], FLAME_CHOICES)
      const shoe = choiceOf(customization.shoes)

      return createElement(
        'span',
        {
          key: characterId,
          ref: (node) => {
            if (node) characterNodesRef.current.set(characterId, node)
            else characterNodesRef.current.delete(characterId)
          },
          className: `wandering-character-entity${shape === null ? '' : ' has-flame'}${shoe === null ? '' : ' has-shoe'}`,
          style: { transform: 'translate3d(-50%, -50%, 0)' },
        },
        // its shadow on the floor: the shape of the match and its shoes, thrown up and to the right from its feet
        createElement(
          'span',
          { className: 'wandering-character-shadow', 'aria-hidden': 'true' },
          createElement('i', { className: 'wandering-character-shadow-body', style: { '--character-shadow-image': `url(${SHADOW_SRC})` } }),
          shoe === null
            ? null
            : createElement('i', { className: 'wandering-character-shadow-body', style: { '--character-shadow-image': `url(${shoeSrc(shoe)})` } })
        ),
        // what is on its mind, small over its head
        characterThoughts[characterId]
          ? createElement('span', { className: 'wandering-character-thought' }, characterThoughts[characterId])
          : null,
        createElement(MatchFigure, {
          customization,
          'data-character-id': characterId,
          'data-character-role': characterId === activeCharacterId ? 'player' : 'npc',
        }),
        characterAccessories[characterId]?.length
          ? createElement(
              'span',
              { className: 'wandering-character-accessories', 'aria-hidden': 'true' },
              characterAccessories[characterId].map((item) =>
                createElement('img', {
                  key: item.id,
                  className: 'wandering-character-accessory',
                  src: item.src,
                  alt: '',
                  draggable: false,
                  style: {
                    left: `${item.x * 100}%`,
                    top: `${item.y * 100}%`,
                    width: `${item.width * 100}%`,
                    aspectRatio: String(item.aspect),
                  },
                })
              )
            )
          : null
      )
    })
  )
}
