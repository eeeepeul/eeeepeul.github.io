'use client'

import { Fragment, createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { assetPath } from '../../lib/asset-path.mjs'
import {
  CHARACTER_WORLD_ID,
  SHARED_CHARACTER_EVENT,
  createRandomCharacterCustomization,
  normalizeCharacterCustomization,
  startSharedCharacterFeed,
} from '../../lib/shared-characters.mjs'
import { getSharedCharacterStore } from '../../lib/supabase-browser.mjs'
import { getAccessories } from '../../lib/character-accessories.mjs'
import {
  drawForSilent,
  drawThoughts,
  isFromBeforeOpening,
  readMatchThoughts,
  readMyThought,
  rememberMatchThought,
  subscribeMyThought,
} from '../../lib/match-thoughts.mjs'
import { capCharacters } from '../../lib/character-cap.mjs'
import { DrawingPad } from './DrawingPad.mjs'
import { CustomSidebarContent } from './CustomSidebarContent.mjs'
import { HouseInteriorWorld } from './HouseInteriorWorld.mjs'
import { RoomSounds } from './RoomSounds.mjs'
import { LandingFrame } from './LandingFrame.mjs'
import { StageLoadingDialog } from './StageLoadingDialog.mjs'
import { StageCdPlayer } from './StageCdPlayer.mjs'
import { StagePaint } from './StagePaint.mjs'
import { StagePhoto } from './StagePhoto.mjs'
import { MapViewportRulers } from './MapViewportRulers.mjs'

const INITIAL_CHARACTER_IDS = Array.from({ length: 6 }, (_, index) => `npc-${index + 1}`)
const SHARED_CHARACTER_PREFIX = 'shared-character-'
const DEFAULT_CUSTOMIZATION = {
  'match-color': 0,
  expression: 0,
  'flame-color': 0,
  'flame-shape': 0,
  shoes: 0,
}
const SHARED_CHARACTER_WINDOW_MS = 24 * 60 * 60 * 1000

export function SecondaryLanding({ initialCustomView = false }) {
  // The custom page keeps the same house interior world built for /second/;
  // only the sidebar changes to the Figma character custom controls.
  const [isCustomView, setIsCustomView] = useState(initialCustomView)
  const [activeCharacterId, setActiveCharacterId] = useState(null)
  const [characterIds, setCharacterIds] = useState(INITIAL_CHARACTER_IDS)
  const [characterCustomizations, setCharacterCustomizations] = useState({})
  // the matches in the house: twelve at most, npcs leaving first (lib/character-cap.mjs)
  const housedIds = useMemo(() => capCharacters(characterIds), [characterIds])
  // the shared matches made before the official opening: npcs too, each showing a line of the list
  const [earlyIds, setEarlyIds] = useState([])
  useEffect(() => {
    const npcs = housedIds.filter((id) => INITIAL_CHARACTER_IDS.includes(id) || earlyIds.includes(id))
    setCharacterThoughts((current) => drawForSilent(current, npcs))
  }, [housedIds, earlyIds])
  // What was drawn and put on the match, worn by the characters this visitor added.
  const [characterAccessories, setCharacterAccessories] = useState({})
  // the words over the matches' heads (lib/match-thoughts.mjs)
  const [characterThoughts, setCharacterThoughts] = useState({})
  const activeCharacterRef = useRef(null)
  activeCharacterRef.current = activeCharacterId
  const nextCharacterNumber = useRef(7)
  // the "Loading..." window that shows while a character is being put in (see StageLoadingDialog)
  const [loadingJob, setLoadingJob] = useState(null)
  // the window closing is the same whether it was cancelled or has finished; what differs is whether the character was put in first
  const closeLoading = useCallback((job) => setLoadingJob((current) => (current && job && current.id !== job.id ? current : null)), [])

  useEffect(() => {
    setCharacterCustomizations((currentCustomizations) => {
      const nextCustomizations = { ...currentCustomizations }
      INITIAL_CHARACTER_IDS.forEach((id) => {
        if (!nextCustomizations[id]) {
          nextCustomizations[id] = createRandomCharacterCustomization()
        }
      })
      return nextCustomizations
    })
  }, [])

  // the room's own matches each get a line at random; the matches this browser put in before keep their words
  useEffect(() => {
    setCharacterThoughts((current) => ({ ...readMatchThoughts(), ...drawThoughts(INITIAL_CHARACTER_IDS), ...current }))
    // words written while the visitor's match is in the house go over its head at once
    return subscribeMyThought((words) => {
      const mine = activeCharacterRef.current
      if (!mine || !words) return
      setCharacterThoughts((current) => ({ ...current, [mine]: words }))
      if (mine.startsWith(SHARED_CHARACTER_PREFIX)) rememberMatchThought(mine, words)
    })
  }, [])

  useEffect(() => {
    const customPathname = new URL(
      `${assetPath('second/custom')}/`,
      window.location.origin
    ).pathname
    const handlePopState = () => {
      setIsCustomView(window.location.pathname === customPathname)
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const handleRouteSelect = (route, event) => {
    if (
      route.id !== 'custom' ||
      isCustomView ||
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button > 0
    ) {
      return
    }

    event.preventDefault()
    flushSync(() => setIsCustomView(true))
    window.history.pushState(null, '', route.href)
  }

  useEffect(() => {
    const feed = startSharedCharacterFeed({
      store: getSharedCharacterStore(),
      getSinceMs: () => Date.now() - SHARED_CHARACTER_WINDOW_MS,
      onCharacters: (characters) => {
        const remoteIds = characters.map(({ id }) => `${SHARED_CHARACTER_PREFIX}${id}`)
        setEarlyIds(characters.filter(isFromBeforeOpening).map(({ id }) => `${SHARED_CHARACTER_PREFIX}${id}`))
        setCharacterIds((currentIds) => [
          ...currentIds.filter((id) => !id.startsWith(SHARED_CHARACTER_PREFIX)),
          ...remoteIds,
        ])
        setCharacterCustomizations((currentCustomizations) => {
          const nextCustomizations = { ...currentCustomizations }
          characters.forEach(({ id, customization }) => {
            nextCustomizations[`${SHARED_CHARACTER_PREFIX}${id}`] = customization
          })
          Object.keys(nextCustomizations).forEach((id) => {
            if (id.startsWith(SHARED_CHARACTER_PREFIX) && !remoteIds.includes(id)) {
              delete nextCustomizations[id]
            }
          })
          return nextCustomizations
        })
      },
    })

    return () => {
      void feed.cleanup()
    }
  }, [])

  const addCharacter = (customization) => {
    const selectedCustomization = normalizeCharacterCustomization(customization) ?? {
      ...DEFAULT_CUSTOMIZATION,
    }
    const localCharacterId = `character-${nextCharacterNumber.current}`
    nextCharacterNumber.current += 1
    // The match as dressed in the sidebar at this moment goes into the room with it.
    const worn = getAccessories().map((item) => ({ ...item }))
    if (worn.length) setCharacterAccessories((current) => ({ ...current, [localCharacterId]: worn }))
    setCharacterIds((currentIds) => [...currentIds, localCharacterId])
    setCharacterCustomizations((currentCustomizations) => ({
      ...currentCustomizations,
      [localCharacterId]: selectedCustomization,
    }))
    setActiveCharacterId(localCharacterId)
    const words = readMyThought()
    if (words) setCharacterThoughts((current) => ({ ...current, [localCharacterId]: words }))

    const store = getSharedCharacterStore()
    if (!store) return Promise.resolve()

    return store
      .recordCharacter(selectedCustomization, CHARACTER_WORLD_ID)
      .then((character) => {
        const sharedCharacterId = `${SHARED_CHARACTER_PREFIX}${character.id}`
        setCharacterIds((currentIds) => [
          ...currentIds.filter((id) => id !== localCharacterId),
          ...(currentIds.includes(sharedCharacterId) ? [] : [sharedCharacterId]),
        ])
        setCharacterCustomizations((currentCustomizations) => {
          const nextCustomizations = { ...currentCustomizations, [sharedCharacterId]: character.customization }
          delete nextCustomizations[localCharacterId]
          return nextCustomizations
        })
        setCharacterAccessories((current) => {
          if (!current[localCharacterId]) return current
          const { [localCharacterId]: worn, ...rest } = current
          return { ...rest, [sharedCharacterId]: worn }
        })
        setActiveCharacterId(sharedCharacterId)
        // (the words may have been written anew while the match was being recorded)
        const latest = readMyThought()
        if (latest) {
          setCharacterThoughts((current) => ({ ...current, [sharedCharacterId]: latest }))
          rememberMatchThought(sharedCharacterId, latest)
        }
        window.dispatchEvent(new CustomEvent(SHARED_CHARACTER_EVENT, { detail: { character } }))
      })
      .catch(() => {
        // The local character stays visible when shared storage is unavailable.
      })
  }

  // the input key: the "Loading..." window comes up first; the character goes into the room when its bar is full, and
  // "Cancel" before that takes the input back (nothing is put in)
  const handleInput = (customization) => {
    setLoadingJob({ id: Date.now(), customization })
  }
  const completeLoading = useCallback((job) => {
    void addCharacter(job.customization)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return createElement(LandingFrame, {
    stage: true,
    houseHref: assetPath(''),
    houseLabel: '메인 화면으로 이동',
    navigationCurrent: isCustomView ? 'custom' : '',
    onRouteSelect: handleRouteSelect,
    playfield: createElement(
      Fragment,
      null,
      createElement(HouseInteriorWorld, {
        activeCharacterId,
        characterIds: housedIds,
        characterCustomizations,
        characterAccessories,
        characterThoughts,
      }),
      // the sounds of the rooms, heard while the followed match is in them
      createElement(RoomSounds),
      // the main page's rulers, along the top and the left of the room
      createElement('div', { className: 'stage-rulers' }, createElement(MapViewportRulers)),
      // box 4-1 of the stage: the pad is there on both pages, not only on the custom one
      createElement(DrawingPad),
      createElement(StageCdPlayer),
      createElement(StagePaint),
      // the proof shot's window, opened by the camera key of the tool bar
      createElement(StagePhoto),
      createElement(StageLoadingDialog, { job: loadingJob, onComplete: completeLoading, onCancel: closeLoading })
    ),
    // the right bar is the same on both pages (the pad in box 4-1 is too), so nothing disappears between them
    panelLabel: '캐릭터 커스터마이징 사이드바',
    panel: createElement(CustomSidebarContent, { onInput: handleInput }),
  })
}
