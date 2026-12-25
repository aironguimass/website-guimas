import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createFluidPost } from './createFluidPost'
import type { Mode } from './modes'
import { flat, slab } from './shapes'
import { skyFragmentShader, skyVertexShader } from './sky'
import { createPhoneFeedTexture, createWebTexture, useWallpaper } from './useWallpaper'
import { phoneFitScale } from './phoneLayout'
import { LANTERN_MOBILE_BREAKPOINT } from './lanternState'

type ModeTarget = {
  gravity: number
  expand: number
  sx: number
  sy: number
  ca: number
  fluid: number
}

const TARGETS: Record<Mode, ModeTarget> = {
  'anti-gravity': { gravity: 0.25, expand: 0, sx: 1, sy: 1, ca: -0.04, fluid: 1 },
  gravity: { gravity: 0.85, expand: 0, sx: 1, sy: 1, ca: -0.028, fluid: 0.75 },
  web: { gravity: 0, expand: 1, sx: 2.85, sy: 0.88, ca: -0.012, fluid: 0.35 },
}

const HOME_CAM = new THREE.Vector3(0, 0.25, 6.2)
const ORBIT_RETURN_DURATION = 2400
const SPIN_FRICTION = 3.6
const SPIN_MAX_SPEED = 2.2
const SPIN_START_MIN = 0.16
const SPIN_STOP_SPEED = 0.055
const SPIN_SAMPLE_WINDOW = 120
const SIDE_SHIFT_X = 1.65
const ABOUT_MOBILE_X = 0.55
const LANTERN_TURN = Math.PI / 2
const LANTERN_BEAM_STRENGTH = 0.55
const LANTERN_BEAM_REACH = 2.2
const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

type PoseMode = 'hero' | 'about' | 'work' | 'stack' | 'contact'

type OrbitReturnState = {
  goal: THREE.Vector3
  homeDir: THREE.Vector3
  startQuat: THREE.Quaternion
  startRadius: number
  goalRadius: number
  startedAt: number
}

type DragSample = {
  t: number
  dir: THREE.Vector3
}

export function PhoneScene({ mode }: { mode: Mode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgCanvasRef = useRef<HTMLCanvasElement>(null)
  const modeRef = useRef(mode)
  const wallpaper = useWallpaper(8)

  useEffect(() => {
    modeRef.current = mode
  }, [mode])

  useEffect(() => {
    const canvas = canvasRef.current
    const bgCanvas = bgCanvasRef.current
    if (!canvas || !bgCanvas) return

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.92
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearColor(0x000000, 0)

    const bgRenderer = new THREE.WebGLRenderer({ canvas: bgCanvas, alpha: false, antialias: true, powerPreference: 'high-performance' })
    bgRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    bgRenderer.toneMapping = THREE.ACESFilmicToneMapping
    bgRenderer.toneMappingExposure = 0.92
    bgRenderer.outputColorSpace = THREE.SRGBColorSpace

    const maxAniso = bgRenderer.capabilities.getMaxAnisotropy()
    const feedTexture = createPhoneFeedTexture(Math.min(8, maxAniso))
    const webTexture = createWebTexture(Math.min(8, maxAniso))

    const scene = new THREE.Scene()
    const bgScene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
    camera.position.copy(HOME_CAM)
    const webCam = new THREE.Vector3(0, 0, 5.4)

    const zone = document.querySelector<HTMLElement>('[data-phone-zone]')
    const surface = document.querySelector<HTMLElement>('#inicio') ?? zone ?? canvas
    const controls = new OrbitControls(camera, surface)
    controls.enablePan = false
    controls.enableZoom = false
    controls.enableDamping = false
    controls.minDistance = 3.2
    controls.maxDistance = 20
    controls.target.set(0, 0, 0)
    surface.style.touchAction = 'pan-y'

    const aboutZone = document.querySelector<HTMLElement>('[data-about-zone]')
    const ABOUT_SPIN_GAIN = 0.0068
    const ABOUT_SPIN_MAX = 4.5
    const ABOUT_SPIN_STOP = 0.25
    const ABOUT_SPIN_FRICTION = 3.4
    const ABOUT_RETURN_RATE = 4.2
    const ABOUT_PITCH_LIMIT = 1.15
    let aboutDragging = false
    let aboutCoasting = false
    let aboutYaw = 0
    let aboutPitch = 0
    let aboutVelYaw = 0
    let aboutVelPitch = 0
    let aboutLastX = 0
    let aboutLastY = 0
    let aboutLastT = 0
    let aboutPointerId: number | null = null

    const onAboutDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      aboutDragging = true
      aboutCoasting = false
      aboutVelYaw = 0
      aboutVelPitch = 0
      aboutLastX = e.clientX
      aboutLastY = e.clientY
      aboutLastT = performance.now()
      aboutPointerId = e.pointerId
      aboutZone?.setPointerCapture(e.pointerId)
      aboutZone?.classList.add('is-dragging')
    }

    const onAboutMove = (e: PointerEvent) => {
      if (!aboutDragging || e.pointerId !== aboutPointerId) return
      const now = performance.now()
      const dt = Math.max((now - aboutLastT) / 1000, 0.008)
      const dx = e.clientX - aboutLastX
      const dy = e.clientY - aboutLastY
      const yawDelta = dx * ABOUT_SPIN_GAIN
      const pitchDelta = dy * ABOUT_SPIN_GAIN
      aboutYaw += yawDelta
      aboutPitch = THREE.MathUtils.clamp(aboutPitch + pitchDelta, -ABOUT_PITCH_LIMIT, ABOUT_PITCH_LIMIT)
      aboutVelYaw = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(aboutVelYaw, yawDelta / dt, 0.5),
        -ABOUT_SPIN_MAX,
        ABOUT_SPIN_MAX,
      )
      aboutVelPitch = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(aboutVelPitch, pitchDelta / dt, 0.5),
        -ABOUT_SPIN_MAX,
        ABOUT_SPIN_MAX,
      )
      aboutLastX = e.clientX
      aboutLastY = e.clientY
      aboutLastT = now
    }

    const onAboutUp = (e: PointerEvent) => {
      if (e.pointerId !== aboutPointerId) return
      aboutDragging = false
      aboutPointerId = null
      aboutZone?.classList.remove('is-dragging')
      if (aboutZone?.hasPointerCapture(e.pointerId)) aboutZone.releasePointerCapture(e.pointerId)
      if (Math.hypot(aboutVelYaw, aboutVelPitch) > ABOUT_SPIN_STOP) {
        aboutCoasting = true
      } else {
        aboutVelYaw = 0
        aboutVelPitch = 0
      }
    }

    aboutZone?.addEventListener('pointerdown', onAboutDown)
    aboutZone?.addEventListener('pointermove', onAboutMove)
    aboutZone?.addEventListener('pointerup', onAboutUp)
    aboutZone?.addEventListener('pointercancel', onAboutUp)
    aboutZone?.addEventListener('lostpointercapture', onAboutUp)

    let transitionTo: THREE.Vector3 | null = null
    let orbitReturn: OrbitReturnState | null = null
    let coastSpin: { axis: THREE.Vector3; speed: number } | null = null
    let dragging = false
    let dragSamples: DragSample[] = []
    const identityQuat = new THREE.Quaternion()

    const getDir = () => camera.position.clone().sub(controls.target).normalize()
    const rotateAroundTarget = (axis: THREE.Vector3, angle: number) => {
      const offset = camera.position.clone().sub(controls.target)
      offset.applyAxisAngle(axis, angle)
      camera.position.copy(controls.target).add(offset)
      camera.lookAt(controls.target)
    }

    const beginOrbitReturn = (now: number) => {
      const goal = (modeRef.current === 'web' ? webCam : HOME_CAM).clone()
      const fromOffset = camera.position.clone().sub(controls.target)
      const goalOffset = goal.clone().sub(controls.target)
      const startRadius = fromOffset.length()
      const goalRadius = goalOffset.length()
      if (startRadius < 1e-4 || goalRadius < 1e-4) return
      const fromDir = fromOffset.divideScalar(startRadius)
      const homeDir = goalOffset.divideScalar(goalRadius)
      if (fromDir.distanceToSquared(homeDir) < 1e-7) {
        camera.position.copy(goal)
        camera.lookAt(controls.target)
        return
      }
      orbitReturn = {
        goal,
        homeDir,
        startQuat: new THREE.Quaternion().setFromUnitVectors(homeDir, fromDir),
        startRadius,
        goalRadius,
        startedAt: now,
      }
    }

    const onOrbitStart = () => {
      transitionTo = null
      orbitReturn = null
      coastSpin = null
      dragging = true
      dragSamples = [{ t: performance.now(), dir: getDir() }]
    }

    const onOrbitChange = () => {
      if (!dragging) return
      const now = performance.now()
      dragSamples.push({ t: now, dir: getDir() })
      const cutoff = now - SPIN_SAMPLE_WINDOW * 1.6
      while (dragSamples.length > 2 && dragSamples[0].t < cutoff) dragSamples.shift()
    }

    const onOrbitEnd = () => {
      dragging = false
      const now = performance.now()
      const finalDir = getDir()
      const samples = dragSamples
      dragSamples = []
      let axis: THREE.Vector3 | null = null
      let speed = 0

      if (samples.length > 1 && now - samples[samples.length - 1].t < 100) {
        const cutoff = now - SPIN_SAMPLE_WINDOW
        let base = samples[samples.length - 1]
        for (const sample of samples) {
          if (sample.t >= cutoff) {
            base = sample
            break
          }
        }
        const dt = (now - base.t) / 1000
        if (dt > 0.001) {
          const delta = new THREE.Quaternion().setFromUnitVectors(base.dir, finalDir)
          if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w)
          const len = Math.hypot(delta.x, delta.y, delta.z)
          if (len > 1e-5) {
            const angle = 2 * Math.atan2(len, delta.w)
            speed = angle / dt
            axis = new THREE.Vector3(delta.x / len, delta.y / len, delta.z / len)
          }
        }
      }

      if (axis && speed > SPIN_START_MIN) {
        coastSpin = { axis, speed: Math.min(speed, SPIN_MAX_SPEED) }
        orbitReturn = null
        return
      }
      beginOrbitReturn(now)
    }

    controls.addEventListener('start', onOrbitStart)
    controls.addEventListener('change', onOrbitChange)
    controls.addEventListener('end', onOrbitEnd)

    // Reflexos: o céu procedural só vive no environment (não tapa o fundo de estúdio).
    const envScene = new THREE.Scene()
    const envGeo = new THREE.SphereGeometry(50, 64, 32)
    const envMat = new THREE.ShaderMaterial({
      uniforms: {
        sunDirection: { value: new THREE.Vector3(0.55, 0.3, 0.78).normalize() },
        sunAngularSize: { value: 0.03 },
        sunColor: { value: new THREE.Color().setRGB(1, 0.9, 0.78) },
        sunIntensity: { value: 26 },
        zenithColor: { value: new THREE.Color().setRGB(0.08, 0.14, 0.34) },
        cloudCoverage: { value: 0.56 },
        horizonColor: { value: new THREE.Color().setRGB(0.42, 0.5, 0.7) },
        cloudScale: { value: 0.75 },
        groundColor: { value: new THREE.Color().setRGB(0.05, 0.05, 0.056) },
        groundScale: { value: 4.6 },
      },
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
    })
    const envSky = new THREE.Mesh(envGeo, envMat)
    envSky.frustumCulled = false
    envScene.add(envSky)
    const envRT = new THREE.WebGLCubeRenderTarget(512, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    })
    new THREE.CubeCamera(0.1, 100, envRT).update(renderer, envScene)
    scene.environment = envRT.texture
    scene.environmentIntensity = 0.92

    scene.add(new THREE.AmbientLight(0x9fb4d8, 0.45))
    const keyLight = new THREE.DirectionalLight(0xfff3e0, 1.6)
    keyLight.position.set(4, 3, 5)
    scene.add(keyLight)
    const rimLight = new THREE.DirectionalLight(0xa9c4ff, 3.2)
    rimLight.position.set(-4, 2, -4)
    scene.add(rimLight)
    const pinkLight = new THREE.DirectionalLight(0xff9fd0, 0.8)
    pinkLight.position.set(0, -3, 3)
    scene.add(pinkLight)

    // Camada 2: poço gravitacional discreto por trás do aparelho.
    const gravityUniforms = {
      uTime: { value: 0 },
      uGravity: { value: 0.25 },
      uExpand: { value: 0 },
      uCenter: { value: new THREE.Vector2(0, 0) },
    }
    const wellGeo = new THREE.PlaneGeometry(18, 12)
    const wellMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: gravityUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uGravity;
        uniform float uExpand;
        uniform vec2 uCenter;
        varying vec2 vUv;

        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          vec2 d = p - uCenter;
          float r = length(d) + 0.0001;

          float pull = (0.14 * uGravity * (1.0 - uExpand)) / (1.0 + r * r * 3.2);
          vec2 warped = p + normalize(d) * pull;

          vec2 grid = abs(fract(warped * 9.0 - 0.5) - 0.5) / fwidth(warped * 9.0);
          float line = 1.0 - min(min(grid.x, grid.y), 1.0);

          float mask = smoothstep(1.15, 0.15, length(p)) * (1.0 - uExpand * 0.85);
          float pulse = 0.85 + 0.15 * sin(uTime * 0.8 - r * 5.0);

          float alpha = line * mask * pulse * (0.04 + 0.08 * uGravity);
          gl_FragColor = vec4(vec3(0.78, 0.84, 0.96), alpha);
        }
      `,
    })
    const well = new THREE.Mesh(wellGeo, wellMat)
    well.position.set(0, 0, -3.2)
    bgScene.add(well)

    // Telemóvel Android genérico (punch-hole, cantos contidos, barra horizontal de câmaras).
    const rig = new THREE.Group()
    rig.rotation.order = 'YXZ'
    const tilt = new THREE.Group()
    rig.add(tilt)
    scene.add(rig)

    const W = 1.18, H = 2.42, D = 0.12
    const titanium = { color: '#2b303c', metalness: 0.92, roughness: 0.27, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 1.55 } as const
    const darkGlass = { color: '#07080c', metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8 } as const

    const bodyGeo = slab(W, H, 0.2, D, 0.02)
    const rimGeo = flat(W - 0.035, H - 0.035, 0.17)
    const screenGeo = flat(W - 0.075, H - 0.075, 0.15)
    const bodyMat = new THREE.MeshPhysicalMaterial(titanium)
    const rimMat = new THREE.MeshPhysicalMaterial(darkGlass)
    const screenUniforms = {
      uFeedTex: { value: feedTexture },
      uFeedMix: { value: 0 },
    }
    const screenMat = new THREE.MeshPhysicalMaterial({
      color: '#000000',
      emissive: '#ffffff',
      emissiveMap: wallpaper,
      emissiveIntensity: 1,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
    screenMat.onBeforeCompile = (shader) => {
      shader.uniforms.uFeedTex = screenUniforms.uFeedTex
      shader.uniforms.uFeedMix = screenUniforms.uFeedMix
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <emissivemap_pars_fragment>',
          `#include <emissivemap_pars_fragment>
          uniform sampler2D uFeedTex;
          uniform float uFeedMix;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#ifdef USE_EMISSIVEMAP
            vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
            vec4 feedColor = texture2D( uFeedTex, vEmissiveMapUv );
            totalEmissiveRadiance *= mix( emissiveColor.rgb, feedColor.rgb, uFeedMix );
          #endif`,
        )
    }

    const body = new THREE.Mesh(bodyGeo, bodyMat)
    tilt.add(body)
    const rim = new THREE.Mesh(rimGeo, rimMat)
    rim.position.z = D / 2 + 0.001
    tilt.add(rim)
    const screen = new THREE.Mesh(screenGeo, screenMat)
    screen.position.z = D / 2 + 0.002
    screen.renderOrder = 1
    tilt.add(screen)

    const SW = W - 0.075
    const SH = H - 0.075
    const haloGeo = flat(SW * 1.65, SH * 1.28, 0.3)
    const haloMat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: 0.2 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float d = pow(
            pow(abs(p.x) / 0.606, 4.0) + pow(abs(p.y) / 0.781, 4.0),
            0.25
          );
          float ring = exp(-max(d - 0.96, 0.0) * 2.8) * smoothstep(1.28, 1.0, d);
          float t = clamp((vUv.y - 0.13) / 0.74, 0.0, 1.0);
          vec3 warm = vec3(1.0, 0.6, 0.34);
          vec3 mid = vec3(0.78, 0.5, 1.0);
          vec3 cool = vec3(0.5, 0.68, 1.0);
          vec3 col = t > 0.5 ? mix(mid, cool, (t - 0.5) * 2.0) : mix(warm, mid, t * 2.0);
          col = mix(col, vec3(1.0), 0.25);
          float alpha = clamp(ring * uOpacity, 0.0, 0.85);
          gl_FragColor = vec4(col * (1.0 + ring * 0.25), alpha);
        }
      `,
    })
    const halo = new THREE.Mesh(haloGeo, haloMat)
    halo.position.z = D / 2 + 0.0012
    tilt.add(halo)

    // cone de luz emitido pelo ecrã para o espaço
    const beamGeo = new THREE.BufferGeometry()
    const z0 = D / 2 + 0.006
    const z1 = z0 + 1.9
    const w0 = SW / 2 + 0.004
    const h0 = SH / 2 + 0.004
    const w1 = SW * 0.78
    const h1 = SH * 0.68
    const nBL = [-w0, -h0, z0], nBR = [w0, -h0, z0], nTR = [w0, h0, z0], nTL = [-w0, h0, z0]
    const fBL = [-w1, -h1, z1], fBR = [w1, -h1, z1], fTR = [w1, h1, z1], fTL = [-w1, h1, z1]
    const beamQuads = [
      [nBL, nBR, fBR, fBL],
      [nBR, nTR, fTR, fBR],
      [nTR, nTL, fTL, fTR],
      [nTL, nBL, fBL, fTL],
    ]
    const beamPos: number[] = []
    const beamUv: number[] = []
    const quadUv = [[0, 0], [0, 1], [1, 1], [1, 0]]
    for (const [a, b, c, d] of beamQuads) {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const p = [a, b, c, d][i]
        beamPos.push(p[0], p[1], p[2])
        beamUv.push(quadUv[i][0], quadUv[i][1])
      }
    }
    beamGeo.setAttribute('position', new THREE.Float32BufferAttribute(beamPos, 3))
    beamGeo.setAttribute('uv', new THREE.Float32BufferAttribute(beamUv, 2))
    const beamMat = new THREE.ShaderMaterial({
      uniforms: {
        uHalfH: { value: h0 },
        uOpacity: { value: 0.09 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying float vY;
        void main() {
          vUv = uv;
          vY = position.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uHalfH;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vY;
        void main() {
          float along = clamp(vUv.x, 0.0, 1.0);
          float across = vUv.y;
          float start = smoothstep(0.0, 0.07, along);
          float fade = pow(1.0 - along, 2.2);
          float sides = smoothstep(0.0, 0.32, across) * smoothstep(1.0, 0.68, across);
          float t = clamp(vY / (uHalfH * 2.0) + 0.5, 0.0, 1.0);
          vec3 warm = vec3(1.0, 0.62, 0.36);
          vec3 mid = vec3(0.8, 0.52, 1.0);
          vec3 cool = vec3(0.52, 0.7, 1.0);
          vec3 col = t > 0.5 ? mix(mid, cool, (t - 0.5) * 2.0) : mix(warm, mid, t * 2.0);
          col = mix(col, vec3(1.0), 0.4);
          float alpha = start * fade * sides * uOpacity;
          gl_FragColor = vec4(col * (1.0 + fade * 0.3), alpha);
        }
      `,
    })
    const beam = new THREE.Mesh(beamGeo, beamMat)
    tilt.add(beam)

    const punchGeo = new THREE.CircleGeometry(0.038, 32)
    const punchMat = new THREE.MeshBasicMaterial({
      color: 0x020306,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    })
    const punch = new THREE.Mesh(punchGeo, punchMat)
    punch.position.set(0, H / 2 - 0.13, D / 2 + 0.006)
    punch.renderOrder = 2
    tilt.add(punch)

    // traseira: barra horizontal de câmaras + lentes
    const backGroup = new THREE.Group()
    tilt.add(backGroup)
    const barMat = new THREE.MeshPhysicalMaterial({ color: '#1b1f28', metalness: 0.85, roughness: 0.3, envMapIntensity: 1.4 })
    const barGeo = slab(0.96, 0.26, 0.13, 0.035, 0.008)
    const bar = new THREE.Mesh(barGeo, barMat)
    bar.position.set(0, 0.78, -D / 2 - 0.006)
    backGroup.add(bar)

    const ringGeo = new THREE.CylinderGeometry(0.068, 0.074, 0.024, 40)
    const ringMat = new THREE.MeshPhysicalMaterial({ color: '#454c5c', metalness: 1, roughness: 0.22, envMapIntensity: 1.6 })
    const lensGeo = new THREE.CylinderGeometry(0.048, 0.05, 0.006, 36)
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: '#0a1430',
      metalness: 0.4,
      roughness: 0.08,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      iridescence: 1,
      iridescenceIOR: 1.5,
      emissive: '#102244',
      emissiveIntensity: 0.4,
    })
    for (const x of [-0.275, 0, 0.275]) {
      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.rotation.x = Math.PI / 2
      ring.position.set(x, 0.78, -D / 2 - 0.03)
      backGroup.add(ring)
      const lens = new THREE.Mesh(lensGeo, lensMat)
      lens.rotation.x = Math.PI / 2
      lens.position.set(x, 0.78, -D / 2 - 0.043)
      backGroup.add(lens)
    }
    const flash = new THREE.Mesh(
      new THREE.CircleGeometry(0.02, 20),
      new THREE.MeshStandardMaterial({ color: '#fff2cf', emissive: '#ffe6a8', emissiveIntensity: 0.5, roughness: 0.3 }),
    )
    flash.rotation.y = Math.PI
    flash.position.set(0.44, 0.78, -D / 2 - 0.026)
    backGroup.add(flash)

    // botões laterais (volume à esquerda, energia à direita)
    const sideGroup = new THREE.Group()
    tilt.add(sideGroup)
    const buttonMat = new THREE.MeshPhysicalMaterial({ ...titanium, color: '#3a404d' })
    const addButton = (x: number, y: number, h: number) => {
      const geo = slab(0.02, h, 0.008, 0.032, 0.004)
      const mesh = new THREE.Mesh(geo, buttonMat)
      mesh.position.set(x, y, 0)
      sideGroup.add(mesh)
    }
    addButton(W / 2 + 0.004, 0.26, 0.22)
    addButton(-W / 2 - 0.004, 0.5, 0.14)
    addButton(-W / 2 - 0.004, 0.69, 0.14)

    rig.rotation.set(0.04, -0.28, 0)

    // Pós-processamento: fluido do rato + aberração cromática + vinheta + grão.
    const sceneRT = new THREE.WebGLRenderTarget(1280, 720, {
      type: THREE.HalfFloatType,
      depthBuffer: true,
      samples: 4,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    })
    const fluid = createFluidPost(bgRenderer, 1280, 720)

    let aboutEl = document.querySelector<HTMLElement>('#sobre')
    let aboutTextEl = aboutEl?.querySelector<HTMLElement>('.sec__text') ?? null
    const mobileMedia = window.matchMedia(`(max-width: ${LANTERN_MOBILE_BREAKPOINT}px)`)

    let width = 1
    let height = 1
    let baseScale = 1
    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      width = Math.max(1, Math.round(rect.width))
      height = Math.max(1, Math.round(rect.height))
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      renderer.setPixelRatio(dpr)
      renderer.setSize(width, height, false)
      bgRenderer.setPixelRatio(dpr)
      bgRenderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      baseScale = phoneFitScale(width, height)
      // em ecrãs verticais o monitor expandido precisa de mais distância para caber na largura
      webCam.z = Math.max(5.4, 6.6 / Math.max(camera.aspect, 0.2))
      sceneRT.setSize(Math.max(1, Math.round(width * dpr)), Math.max(1, Math.round(height * dpr)))
      fluid.resize(width, height)
      if (modeRef.current === 'web') transitionTo = webCam
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    resize()

    const pointer = new THREE.Vector2(0, 0)
    const pointerPx = { x: -1, y: -1, moved: false }
    const onPointerMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      const x = (e.clientX - r.left) / Math.max(r.width, 1)
      const y = (e.clientY - r.top) / Math.max(r.height, 1)
      pointer.set(THREE.MathUtils.clamp(x * 2 - 1, -1, 1), THREE.MathUtils.clamp(-(y * 2 - 1), -1, 1))
      pointerPx.x = e.clientX - r.left
      pointerPx.y = e.clientY - r.top
      pointerPx.moved = true
    }
    window.addEventListener('pointermove', onPointerMove)

    const state = { gravity: 0.25, expand: 0, sx: 1, sy: 1, ca: -0.04, fluid: 1 }
    const centerTarget = new THREE.Vector2()
    let webScreen = false
    let feedMix = 0
    let lastMode = modeRef.current
    let raf = 0
    let last = performance.now()
    let elapsed = 0
    let beamIn = 0
    let poseY = 0
    let aboutLight = 0
    let wasHeroActive = window.scrollY < window.innerHeight * 0.15
    const beamDir = new THREE.Vector3()
    const beamHit = new THREE.Vector3()
    const beamNdc = new THREE.Vector3()

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate)
      if (!aboutEl?.isConnected) {
        aboutEl = document.querySelector<HTMLElement>('#sobre')
        aboutTextEl = aboutEl?.querySelector<HTMLElement>('.sec__text') ?? null
      }
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      elapsed += dt
      const modeNow = modeRef.current
      const heroActive = window.scrollY < window.innerHeight * 0.15
      // Gravity em toda a página: poço forte e telemóvel de frente
      const tgt = TARGETS[modeNow]
      const damp = THREE.MathUtils.damp

      state.gravity = damp(state.gravity, tgt.gravity, 4, dt)
      state.expand = damp(state.expand, tgt.expand, 4, dt)
      state.sx = damp(state.sx, tgt.sx, 4.5, dt)
      state.sy = damp(state.sy, tgt.sy, 4.5, dt)
      state.ca = damp(state.ca, tgt.ca, 3, dt)
      state.fluid = damp(state.fluid, tgt.fluid, 3, dt)

      gravityUniforms.uTime.value = elapsed
      gravityUniforms.uGravity.value = state.gravity
      gravityUniforms.uExpand.value = state.expand
      centerTarget.set(pointer.x * 0.14 * (1 - state.expand), pointer.y * 0.14 * (1 - state.expand))
      gravityUniforms.uCenter.value.lerp(centerTarget, Math.min(dt * 5, 1))

      // expansão do telemóvel para proporção de monitor
      tilt.scale.x = state.sx
      tilt.scale.y = state.sy
      const wantWeb = state.expand > 0.45
      if (wantWeb !== webScreen) {
        webScreen = wantWeb
        screenMat.emissiveMap = wantWeb ? webTexture : wallpaper
        screenMat.emissiveIntensity = wantWeb ? 0.9 : 1
        screenMat.needsUpdate = true
      }
      punch.visible = state.expand < 0.35
      backGroup.visible = state.expand < 0.45
      sideGroup.visible = state.expand < 0.5

      // rotação livre; só reposiciona a câmara ao trocar de modo
      if (modeNow !== lastMode) {
        lastMode = modeNow
        transitionTo = modeNow === 'web' ? webCam : HOME_CAM
        orbitReturn = null
        coastSpin = null
      }
      if (transitionTo) {
        camera.position.lerp(transitionTo, 1 - Math.exp(-5 * dt))
        if (camera.position.distanceToSquared(transitionTo) < 1e-5) {
          camera.position.copy(transitionTo)
          transitionTo = null
        }
      } else if (!dragging && coastSpin) {
        rotateAroundTarget(coastSpin.axis, coastSpin.speed * dt)
        coastSpin.speed *= Math.exp(-SPIN_FRICTION * dt)
        if (coastSpin.speed < SPIN_STOP_SPEED) {
          coastSpin = null
          beginOrbitReturn(now)
        }
      } else if (!dragging && orbitReturn) {
        const progress = Math.min(1, (now - orbitReturn.startedAt) / ORBIT_RETURN_DURATION)
        const eased = smootherstep(progress)
        const rotation = new THREE.Quaternion().slerpQuaternions(orbitReturn.startQuat, identityQuat, eased)
        const direction = orbitReturn.homeDir.clone().applyQuaternion(rotation)
        const radius = THREE.MathUtils.lerp(orbitReturn.startRadius, orbitReturn.goalRadius, eased)
        camera.position.copy(controls.target).addScaledVector(direction, radius)
        camera.lookAt(controls.target)
        if (progress >= 1) {
          camera.position.copy(orbitReturn.goal)
          camera.lookAt(controls.target)
          orbitReturn = null
        }
      }
      if (heroActive !== wasHeroActive) {
        wasHeroActive = heroActive
        dragging = false
        dragSamples = []
        coastSpin = null
        beginOrbitReturn(now)
      }
      controls.enabled = heroActive
      controls.update()

      // cada secção define a pose do telemóvel (lanterna para o conteúdo respetivo)
      const restX = modeNow === 'anti-gravity' ? 0.04 : 0
      const restY = modeNow === 'anti-gravity' ? -0.28 : 0
      const isMobile = mobileMedia.matches
      const viewportHeight = window.innerHeight
      const line = viewportHeight * 0.5
      const containsLine = (el: HTMLElement | null) => {
        if (!el) return false
        const r = el.getBoundingClientRect()
        return r.top <= line && r.bottom > line
      }
       let targetMode: PoseMode = 'hero'
       // O telemóvel só acompanha até "O que eu faço" (about) e não desce para as secções seguintes.
       if (containsLine(aboutEl) || (aboutEl && window.scrollY > aboutEl.offsetTop)) {
         targetMode = 'about'
       }

      const wantFeed = !wantWeb && (targetMode !== 'hero' || window.scrollY > viewportHeight * 0.35)
      feedMix = damp(feedMix, wantFeed ? 1 : 0, 3.2, dt)
      screenUniforms.uFeedMix.value = wantWeb ? 0 : feedMix

      const camDist = camera.position.distanceTo(controls.target)
      const worldPerPx = (2 * camDist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / Math.max(height, 1)

      let targetX = 0
      let targetY = window.scrollY * worldPerPx
      let targetRotX = restX
      let targetRotY = restY
      const targetRotZ = 0
      let targetScale = baseScale
      let beamTarget = 0
      let directY = true

      if (targetMode === 'about') {
        const aboutRect = aboutEl?.getBoundingClientRect()
        const exitingBottom = aboutRect ? Math.max(0, viewportHeight - aboutRect.bottom) : 0
        if (!aboutDragging) {
          if (aboutCoasting) {
            aboutYaw += aboutVelYaw * dt
            aboutPitch = THREE.MathUtils.clamp(aboutPitch + aboutVelPitch * dt, -ABOUT_PITCH_LIMIT, ABOUT_PITCH_LIMIT)
            const decay = Math.exp(-ABOUT_SPIN_FRICTION * dt)
            aboutVelYaw *= decay
            aboutVelPitch *= decay
            if (Math.hypot(aboutVelYaw, aboutVelPitch) < ABOUT_SPIN_STOP) {
              aboutCoasting = false
              aboutVelYaw = 0
              aboutVelPitch = 0
            }
          } else {
            aboutYaw = damp(aboutYaw, 0, ABOUT_RETURN_RATE, dt)
            aboutPitch = damp(aboutPitch, 0, ABOUT_RETURN_RATE, dt)
          }
        }
        if (aboutYaw > Math.PI) aboutYaw -= Math.PI * 2
        else if (aboutYaw < -Math.PI) aboutYaw += Math.PI * 2
        targetX = isMobile ? ABOUT_MOBILE_X : SIDE_SHIFT_X
        targetY = exitingBottom * worldPerPx
        targetRotX = restX + aboutPitch
        targetRotY = -LANTERN_TURN + aboutYaw
        targetScale = baseScale * (isMobile ? 0.58 : 1)
        beamTarget = aboutRect && aboutRect.bottom > 0 ? 1 : 0
        directY = exitingBottom > 0
      } else {
        aboutYaw = 0
        aboutPitch = 0
        aboutVelYaw = 0
        aboutVelPitch = 0
        aboutCoasting = false
        if (aboutDragging) {
          aboutDragging = false
          aboutPointerId = null
          aboutZone?.classList.remove('is-dragging')
        }
      }

      if (directY) {
        poseY = targetY
      } else {
        poseY = damp(poseY, targetY, 3.5, dt)
      }

      rig.position.y = poseY
      rig.position.x = damp(rig.position.x, targetX, 3.5, dt)
      rig.position.z = 0
      const rotRate = targetMode === 'about' ? 8 : 4
      rig.rotation.x = damp(rig.rotation.x, targetRotX, rotRate, dt)
      rig.rotation.y = damp(rig.rotation.y, targetRotY, rotRate, dt)
      rig.rotation.z = damp(rig.rotation.z, targetRotZ, rotRate, dt)
      rig.scale.setScalar(damp(rig.scale.x, targetScale, 5, dt))

      beamDir.set(0, 0, 1).applyQuaternion(rig.quaternion)
      const beamHorizontal = Math.hypot(beamDir.x, beamDir.z)
      const facing = beamHorizontal > 0.001 ? THREE.MathUtils.clamp(-beamDir.x / beamHorizontal, 0, 1) : 0
      let aboutLightTarget = 0
      if (targetMode === 'about' && aboutTextEl) {
        const aim = THREE.MathUtils.smoothstep(facing, 0.82, 0.99)
        if (aim > 0.001) {
          const rect = aboutTextEl.getBoundingClientRect()
          const textWorldX = (rect.left + rect.width * 0.55 - width * 0.5) * worldPerPx
          const travel = (rig.position.x - textWorldX) / Math.max(0.12, -beamDir.x)
          beamHit.set(rig.position.x, rig.position.y, rig.position.z).addScaledVector(beamDir, travel)
          beamNdc.copy(beamHit).project(camera)
          const hitScreenY = (-beamNdc.y * 0.5 + 0.5) * height
          const localY = THREE.MathUtils.clamp(hitScreenY - rect.top, -rect.height * 0.75, rect.height * 1.75)
          aboutTextEl.style.setProperty('--about-y', `${localY.toFixed(1)}px`)
          const outsideY = hitScreenY < rect.top ? rect.top - hitScreenY : hitScreenY > rect.bottom ? hitScreenY - rect.bottom : 0
          const reach = 1 - THREE.MathUtils.clamp(outsideY / Math.max(1, rect.height * 0.22), 0, 1)
          const contact = THREE.MathUtils.smoothstep(reach, 0.2, 0.95)
          aboutLightTarget = aim * contact
        }
      }
      aboutLight = damp(aboutLight, aboutLightTarget, 6, dt)
      aboutEl?.style.setProperty('--about-light', aboutLight.toFixed(3))

      beamIn = damp(beamIn, beamTarget, 3, dt)
      beamMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(0.09, LANTERN_BEAM_STRENGTH, beamIn)
      const beamReach = THREE.MathUtils.lerp(1, LANTERN_BEAM_REACH, beamIn)
      beam.scale.z = beamReach
      beam.position.z = z0 * (1 - beamReach)

      // fundo (poço gravitacional) -> RT transparente
      bgRenderer.setRenderTarget(sceneRT)
      bgRenderer.setClearColor(0x000000, 0)
      bgRenderer.clear()
      bgRenderer.render(bgScene, camera)

      // fluido + pós só no fundo
      fluid.updateFluid(dt, pointerPx.x, pointerPx.y, pointerPx.moved, width, height)
      pointerPx.moved = false
      fluid.render(sceneRT, elapsed, { ca: state.ca, fluid: state.fluid })

      // telemóvel por cima, nítido e sem distorção do rato
      renderer.setRenderTarget(null)
      renderer.clear()
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      aboutZone?.removeEventListener('pointerdown', onAboutDown)
      aboutZone?.removeEventListener('pointermove', onAboutMove)
      aboutZone?.removeEventListener('pointerup', onAboutUp)
      aboutZone?.removeEventListener('pointercancel', onAboutUp)
      aboutZone?.removeEventListener('lostpointercapture', onAboutUp)
      aboutZone?.classList.remove('is-dragging')
      aboutEl?.style.removeProperty('--about-light')
      aboutTextEl?.style.removeProperty('--about-y')
      controls.removeEventListener('start', onOrbitStart)
      controls.removeEventListener('change', onOrbitChange)
      controls.removeEventListener('end', onOrbitEnd)
      controls.dispose()
      fluid.dispose()
      sceneRT.dispose()
      envRT.dispose()
      envGeo.dispose()
      envMat.dispose()
      wellGeo.dispose()
      wellMat.dispose()
      bodyGeo.dispose()
      rimGeo.dispose()
      screenGeo.dispose()
      bodyMat.dispose()
      rimMat.dispose()
      screenMat.dispose()
      haloGeo.dispose()
      haloMat.dispose()
      beamGeo.dispose()
      beamMat.dispose()
      punchGeo.dispose()
      punchMat.dispose()
      barGeo.dispose()
      barMat.dispose()
      ringGeo.dispose()
      ringMat.dispose()
      lensGeo.dispose()
      lensMat.dispose()
      flash.geometry.dispose()
      ;(flash.material as THREE.Material).dispose()
      sideGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose()
      })
      buttonMat.dispose()
      wallpaper.dispose()
      feedTexture.dispose()
      webTexture.dispose()
      renderer.dispose()
      bgRenderer.dispose()
    }
  }, [wallpaper])

  return (
    <>
      <canvas ref={bgCanvasRef} className="phone-canvas phone-canvas--bg" aria-hidden="true" />
      <canvas ref={canvasRef} className="phone-canvas phone-canvas--fg" aria-label="Telemóvel 3D Android: arrasta para rodar" />
    </>
  )
}
