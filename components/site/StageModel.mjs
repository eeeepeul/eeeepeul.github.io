'use client'

import { createElement, useEffect, useRef } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import { HOUSE_DOT_HEIGHT, HOUSE_DOTS, HOUSE_DUST, dustPoints, houseDotKind, steadyRandom, thinPoints } from '../../lib/house-dots.mjs'

// Box 6 of the second pages: the supplied model of the house made of particles (media/red-particle-house.glb), drawn as
// grey and white dots on black (lib/house-dots.mjs), turning slowly about its upright axis, a full turn in TURN_SECONDS.
// The volume inside the house is drawn in the ground's black, so the dots on the far side are hidden behind it. The model
// is loaded once the page is up, so it does not hold up the first screen.
const TURN_SECONDS = 24
const LOOK_DOWN = 0.32 // radians the view is raised above level
const FRAME_MS = 33

export function StageModel({ src = 'media/red-particle-house.glb' }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    let cancelled = false
    let frame = 0
    let stop = () => {}

    const start = async () => {
      const [THREE, { GLTFLoader }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/loaders/GLTFLoader.js'),
      ])
      if (cancelled) return
      const gltf = await new GLTFLoader().loadAsync(assetPath(src))
      if (cancelled) return

      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
      renderer.setClearColor(0x000000, 0)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      const scene = new THREE.Scene()
      gltf.scene.updateMatrixWorld(true)
      const model = new THREE.Group()
      const materials = []
      const geometries = []
      const dots = [] // [material, size at the box's usual height]
      const collected = {}
      gltf.scene.traverse((node) => {
        if (!node.isMesh) return
        if (!node.geometry.attributes.color) {
          // the volume inside, set a little back so the dots lying on its faces stay in front of it
          const material = new THREE.MeshBasicMaterial({ color: 0x0d0d0d, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })
          const geometry = node.geometry.clone().applyMatrix4(node.matrixWorld)
          materials.push(material)
          geometries.push(geometry)
          model.add(new THREE.Mesh(geometry, material))
          return
        }
        const positions = node.geometry.attributes.position
        const point = new THREE.Vector3()
        const kind = houseDotKind(node.name || node.parent?.name || '')
        const list = (collected[kind] ??= [])
        for (let index = 0; index < positions.count; index += 1) {
          point.fromBufferAttribute(positions, index).applyMatrix4(node.matrixWorld)
          list.push(point.x, point.y, point.z)
        }
      })
      const random = steadyRandom(3)
      const addDots = (kind, points) => {
        const { colour, size, stray } = HOUSE_DOTS[kind]
        const base = new THREE.Color(colour)
        const colours = new Float32Array(points.length)
        for (let index = 0; index < points.length; index += 3) {
          const light = 1 + (random() - 0.5) * 2 * stray
          colours[index] = base.r * light
          colours[index + 1] = base.g * light
          colours[index + 2] = base.b * light
        }
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
        geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
        const material = new THREE.PointsMaterial({ vertexColors: true, size, sizeAttenuation: false })
        materials.push(material)
        geometries.push(geometry)
        dots.push([material, size])
        model.add(new THREE.Points(geometry, material))
      }
      const all = []
      for (const [kind, points] of Object.entries(collected)) {
        const thinned = thinPoints(points, HOUSE_DOTS[kind].cell)
        all.push(...thinned)
        addDots(kind, thinned)
      }
      const reach = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).length() * 0.09
      // stand the house on its middle, so it turns in place
      const box = new THREE.Box3().setFromObject(model)
      const centre = box.getCenter(new THREE.Vector3())
      const size = box.getSize(new THREE.Vector3())
      // (the dust is added after the house is measured, so it does not make the house smaller in its box)
      addDots('dust', dustPoints(all, HOUSE_DUST, reach))
      model.position.sub(centre)
      const pivot = new THREE.Group()
      pivot.add(model)
      scene.add(pivot)

      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
      const radius = 0.5 * Math.hypot(size.x, size.y, size.z)
      const resize = () => {
        const rect = canvas.getBoundingClientRect()
        if (!rect.width || !rect.height) return
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
        renderer.setSize(rect.width, rect.height, false)
        for (const [material, dot] of dots) material.size = dot * Math.max(0.8, rect.height / HOUSE_DOT_HEIGHT)
        camera.aspect = rect.width / rect.height
        // the house as large as the box allows: the sphere round it is a little larger than the house seen from any side
        const fit = Math.min(camera.fov, (2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) * 180) / Math.PI)
        const distance = (radius * 0.9) / Math.sin((fit * Math.PI) / 360)
        camera.position.set(0, Math.sin(LOOK_DOWN) * distance, Math.cos(LOOK_DOWN) * distance)
        camera.lookAt(0, 0, 0)
        camera.updateProjectionMatrix()
      }
      const observer = new ResizeObserver(resize)
      observer.observe(canvas)
      resize()

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const begin = performance.now()
      let last = 0
      const draw = (now) => {
        frame = window.requestAnimationFrame(draw)
        if (now - last < FRAME_MS) return
        last = now
        pivot.rotation.y = reduced ? 0 : (((now - begin) / 1000 / TURN_SECONDS) % 1) * Math.PI * 2
        renderer.render(scene, camera)
      }
      frame = window.requestAnimationFrame(draw)
      canvas.dataset.ready = 'true'

      stop = () => {
        observer.disconnect()
        geometries.forEach((geometry) => geometry.dispose())
        materials.forEach((material) => material.dispose())
        renderer.dispose()
      }
    }

    // after the first screen is up
    const timer = window.setTimeout(() => {
      start().catch(() => {})
    }, 300)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.cancelAnimationFrame(frame)
      stop()
    }
  }, [src])

  return createElement('canvas', {
    ref: canvasRef,
    className: 'stage-model',
    role: 'img',
    'aria-label': '점으로 된 집, 천천히 돈다',
  })
}
