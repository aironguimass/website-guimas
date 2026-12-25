import * as THREE from 'three'

const FS_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

export type FluidPostOptions = {
  ca: number
  fluid: number
}

type Targets = {
  vel: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  pres: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]
  div: THREE.WebGLRenderTarget
}

export function createFluidPost(renderer: THREE.WebGLRenderer, width: number, height: number) {
  let aspect = width / Math.max(height, 1)
  let targets: Targets
  let texel = new THREE.Vector2(1 / 256, 1 / 256)

  const mkTarget = (rW: number, rH: number) =>
    new THREE.WebGLRenderTarget(rW, rH, {
      type: THREE.HalfFloatType,
      depthBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    })

  function makeTargets() {
    const res = 256
    const rW = Math.round(res * Math.max(aspect, 1))
    const rH = Math.round(res / Math.min(aspect, 1))
    targets = {
      vel: [mkTarget(rW, rH), mkTarget(rW, rH)],
      pres: [mkTarget(rW, rH), mkTarget(rW, rH)],
      div: mkTarget(rW, rH),
    }
    texel = new THREE.Vector2(1 / rW, 1 / rH)
  }
  makeTargets()

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  const scene = new THREE.Scene()
  scene.add(quad)

  const mkMat = (frag: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({
      vertexShader: FS_VERT,
      fragmentShader: `varying vec2 vUv; uniform vec2 uTexel;\n${frag}`,
      uniforms: { uTexel: { value: texel }, ...uniforms },
      depthTest: false,
      depthWrite: false,
    })

  const mAdvect = mkMat(
    `uniform sampler2D uVel; uniform float uDiss, uDt;
     void main() {
       vec2 v = texture2D(uVel, vUv).xy;
       gl_FragColor = vec4(texture2D(uVel, vUv - v * uDt * uTexel).xy * uDiss, 0.0, 1.0);
     }`,
    { uVel: { value: null }, uDiss: { value: 0.969 }, uDt: { value: 1 } },
  )

  const mSplat = mkMat(
    `uniform sampler2D uVel; uniform vec2 uPoint, uForce; uniform float uRadius, uAsp;
     void main() {
       vec2 d = vUv - uPoint;
       d.x *= uAsp;
       float s = exp(-dot(d, d) / (uRadius * uRadius));
       gl_FragColor = vec4(texture2D(uVel, vUv).xy + uForce * s, 0.0, 1.0);
     }`,
    {
      uVel: { value: null },
      uPoint: { value: new THREE.Vector2() },
      uForce: { value: new THREE.Vector2() },
      uRadius: { value: 0.049 },
      uAsp: { value: aspect },
    },
  )

  const mDiv = mkMat(
    `uniform sampler2D uVel;
     void main() {
       float l = texture2D(uVel, vUv - vec2(uTexel.x, 0.0)).x;
       float r = texture2D(uVel, vUv + vec2(uTexel.x, 0.0)).x;
       float b = texture2D(uVel, vUv - vec2(0.0, uTexel.y)).y;
       float t = texture2D(uVel, vUv + vec2(0.0, uTexel.y)).y;
       gl_FragColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
     }`,
    { uVel: { value: null } },
  )

  const mJac = mkMat(
    `uniform sampler2D uP, uDiv; uniform float uDecay;
     void main() {
       float l = texture2D(uP, vUv - vec2(uTexel.x, 0.0)).x;
       float r = texture2D(uP, vUv + vec2(uTexel.x, 0.0)).x;
       float b = texture2D(uP, vUv - vec2(0.0, uTexel.y)).x;
       float t = texture2D(uP, vUv + vec2(0.0, uTexel.y)).x;
       float d = texture2D(uDiv, vUv).x;
       gl_FragColor = vec4((l + r + b + t - d) * 0.25 * uDecay, 0.0, 0.0, 1.0);
     }`,
    { uP: { value: null }, uDiv: { value: null }, uDecay: { value: 0.991 } },
  )

  const mGrad = mkMat(
    `uniform sampler2D uP, uVel;
     void main() {
       float l = texture2D(uP, vUv - vec2(uTexel.x, 0.0)).x;
       float r = texture2D(uP, vUv + vec2(uTexel.x, 0.0)).x;
       float b = texture2D(uP, vUv - vec2(0.0, uTexel.y)).x;
       float t = texture2D(uP, vUv + vec2(0.0, uTexel.y)).x;
       gl_FragColor = vec4(texture2D(uVel, vUv).xy - 0.5 * vec2(r - l, t - b), 0.0, 1.0);
     }`,
    { uP: { value: null }, uVel: { value: null } },
  )

  const postScene = new THREE.Scene()
  const postMat = new THREE.ShaderMaterial({
    vertexShader: FS_VERT,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null },
      tFluid: { value: null },
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(width, height) },
      uVignette: { value: 0.55 },
      uVigColor: { value: new THREE.Color(0.018, 0.023, 0.031) },
      uGrain: { value: 0.055 },
      uCA: { value: -0.04 },
      uFluid: { value: 1 },
    },
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tScene, tFluid;
      uniform float uTime, uVignette, uGrain, uCA, uFluid;
      uniform vec2 uResolution;
      uniform vec3 uVigColor;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }

      vec3 softLight(vec3 a, vec3 b) {
        return mix(
          2.0 * a * b + a * a * (1.0 - 2.0 * b),
          sqrt(a) * (2.0 * b - 1.0) + 2.0 * a * (1.0 - b),
          step(0.5, b)
        );
      }

      vec3 studioBg(vec2 uv) {
        vec2 p = uv - vec2(0.5, 0.46);
        float glow = smoothstep(0.9, 0.0, length(p * vec2(1.15, 1.0)));
        vec3 deep = vec3(0.016, 0.019, 0.024);
        vec3 mid = vec3(0.045, 0.056, 0.078);
        return mix(deep, mid, glow);
      }

      vec3 aces(vec3 x) {
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      }

      vec3 toSRGB(vec3 c) {
        return mix(
          c * 12.92,
          1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055,
          step(vec3(0.0031308), c)
        );
      }

      void main() {
        vec2 fl = texture2D(tFluid, vUv).xy;
        float fm = length(fl);

        // este passe só desenha o fundo; o telemóvel é composto por cima sem sofrer o efeito
        float fluidAmt = uFluid;
        vec2 push = (fm > 1e-4 ? fl / fm : vec2(0.0)) * min(fm, 1.0) * 0.018 * fluidAmt;
        vec2 uv = vUv - push;
        vec2 d = uv - 0.5;
        float r2 = dot(d, d);
        float ca = uCA;

        vec3 c = vec3(0.0);
        vec3 wsum = vec3(0.0);
        float aSum = 0.0;
        float aW = 0.0;
        for (int i = 0; i < 5; i++) {
          float t = float(i) / 4.0;
          vec2 o = d * (1.0 + ca * r2 * t);
          vec4 s = texture2D(tScene, 0.5 + o);
          vec3 w = vec3(1.0 - t, 1.0 - abs(t - 0.5) * 2.0, t);
          float wa = (w.r + w.g + w.b) / 3.0;
          c += s.rgb * w;
          wsum += w;
          aSum += s.a * wa;
          aW += wa;
        }

        vec3 scenePremul = c / wsum;
        float alpha = clamp(aSum / aW, 0.0, 1.0);
        vec3 sceneCol = alpha > 1e-4 ? scenePremul / alpha : vec3(0.0);
        sceneCol = toSRGB(aces(sceneCol * 0.95));

        vec3 col = mix(studioBg(vUv), sceneCol, alpha);
        col += vec3(0.55, 0.72, 1.0) * min(fm, 1.0) * 0.025 * fluidAmt;

        float v = smoothstep(0.85, 0.2, length(vUv - 0.5) * 1.15);
        col = mix(uVigColor, col, mix(1.0, v, uVignette));

        float g = hash(vUv * uResolution + fract(uTime * 7.3) * 91.0);
        col = mix(col, softLight(col, vec3(g)), uGrain * 2.0);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat))

  const pass = (mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget) => {
    quad.material = mat
    renderer.setRenderTarget(target)
    renderer.render(scene, cam)
  }
  const swap = (a: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget]) => {
    const tmp = a[0]
    a[0] = a[1]
    a[1] = tmp
  }

  const last = new THREE.Vector2(-1, -1)

  function disposeTargets() {
    [...targets.vel, ...targets.pres, targets.div].forEach((rt) => rt.dispose())
  }

  return {
    updateFluid(dt: number, px: number, py: number, moved: boolean, w: number, h: number) {
      mAdvect.uniforms.uVel.value = targets.vel[0].texture
      mAdvect.uniforms.uDt.value = Math.max(dt, 0.001)
      pass(mAdvect, targets.vel[1])
      swap(targets.vel)

      if (moved && last.x >= 0) {
        const dx = (px - last.x) / w
        const dy = -(py - last.y) / h
        if (Math.abs(dx) + Math.abs(dy) > 0) {
          mSplat.uniforms.uVel.value = targets.vel[0].texture
          mSplat.uniforms.uPoint.value.set(px / w, 1 - py / h)
          mSplat.uniforms.uForce.value.set(dx * 420, dy * 420)
          pass(mSplat, targets.vel[1])
          swap(targets.vel)
        }
      }
      if (px >= 0) last.set(px, py)

      mDiv.uniforms.uVel.value = targets.vel[0].texture
      pass(mDiv, targets.div)
      mJac.uniforms.uDiv.value = targets.div.texture
      for (let i = 0; i < 12; i++) {
        mJac.uniforms.uP.value = targets.pres[0].texture
        pass(mJac, targets.pres[1])
        swap(targets.pres)
      }
      mGrad.uniforms.uP.value = targets.pres[0].texture
      mGrad.uniforms.uVel.value = targets.vel[0].texture
      pass(mGrad, targets.vel[1])
      swap(targets.vel)
    },

    render(sceneRT: THREE.WebGLRenderTarget, time: number, options: FluidPostOptions) {
      const buf = renderer.getDrawingBufferSize(new THREE.Vector2())
      postMat.uniforms.tScene.value = sceneRT.texture
      postMat.uniforms.tFluid.value = targets.vel[0].texture
      postMat.uniforms.uTime.value = time
      postMat.uniforms.uResolution.value.copy(buf)
      postMat.uniforms.uCA.value = options.ca
      postMat.uniforms.uFluid.value = options.fluid
      renderer.setRenderTarget(null)
      renderer.render(postScene, cam)
    },

    resize(w: number, h: number) {
      aspect = w / Math.max(h, 1)
      disposeTargets()
      makeTargets()
      mAdvect.uniforms.uTexel.value = texel
      mSplat.uniforms.uTexel.value = texel
      mSplat.uniforms.uAsp.value = aspect
      mDiv.uniforms.uTexel.value = texel
      mJac.uniforms.uTexel.value = texel
      mGrad.uniforms.uTexel.value = texel
    },

    dispose() {
      disposeTargets()
      ;[mAdvect, mSplat, mDiv, mJac, mGrad, postMat].forEach((m) => m.dispose())
      quad.geometry.dispose()
      ;(postScene.children[0] as THREE.Mesh).geometry.dispose()
    },
  }
}
