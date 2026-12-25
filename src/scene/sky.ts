/*
 * Céu procedural usado só para gerar os REFLEXOS do telemóvel (cubemap).
 * Ideia e shader adaptados do exemplo "Orbit a reflective logo" do Motion (motion.dev).
 */
export const skyVertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const skyFragmentShader = /* glsl */ `
  varying vec3 vDirection;

  uniform vec3 sunDirection;
  uniform float sunAngularSize;
  uniform vec3 sunColor;
  uniform float sunIntensity;
  uniform vec3 zenithColor;
  uniform float cloudCoverage;
  uniform vec3 horizonColor;
  uniform float cloudScale;
  uniform vec3 groundColor;
  uniform float groundScale;

  float hash(vec2 point) {
    vec3 q = fract(vec3(point.x, point.y, point.x) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float valueNoise(vec2 point) {
    vec2 cell = floor(point);
    vec2 local = fract(point);
    vec2 weight = local * local * (3.0 - 2.0 * local);
    float a = hash(cell);
    float b = hash(cell + vec2(1.0, 0.0));
    float c = hash(cell + vec2(0.0, 1.0));
    float d = hash(cell + vec2(1.0, 1.0));
    return mix(mix(a, b, weight.x), mix(c, d, weight.x), weight.y);
  }
  float fbm(vec2 point) {
    float sum = 0.0;
    float amplitude = 0.5;
    for (int octave = 0; octave < 5; octave++) {
      sum += amplitude * valueNoise(point);
      point = point * 2.03 + vec2(17.0, 9.0);
      amplitude *= 0.5;
    }
    return sum;
  }
  vec2 cloudLayer(vec3 direction, vec3 sun) {
    float height = max(direction.y, 0.035);
    vec2 plane = direction.xz / height * cloudScale;
    float base = fbm(plane);
    float detail = fbm(plane * 3.1 + vec2(base * 1.6));
    float density = smoothstep(cloudCoverage, cloudCoverage + 0.28, base * 0.75 + detail * 0.35);
    float horizonFade = smoothstep(0.0, 0.12, direction.y);
    float lit = pow(clamp(dot(direction, sun) * 0.5 + 0.5, 0.0, 1.0), 3.0);
    return vec2(density * horizonFade, lit);
  }
  float checkerBox(vec2 point, vec2 width) {
    vec2 pattern = 2.0 * (abs(fract((point - 0.5 * width) * 0.5) - 0.5) - abs(fract((point + 0.5 * width) * 0.5) - 0.5)) / width;
    return 0.5 - 0.5 * pattern.x * pattern.y;
  }
  vec3 ground(vec3 direction, vec3 sun) {
    float depth = max(-direction.y, 0.001);
    vec2 plane = direction.xz / depth * groundScale;
    float fade = 1.0 / (1.0 + dot(plane, plane) * 0.006);
    vec3 color = groundColor * (1.0 + checkerBox(plane, fwidth(plane) + vec2(1e-3)) * 3.4);
    color *= 0.8 + fbm(plane * 0.3) * 0.6;
    color += sunColor * 0.05 * clamp(dot(normalize(vec3(plane.x, 0.0, plane.y)), sun), 0.0, 1.0);
    return mix(horizonColor * 0.22, color, fade);
  }
  void main() {
    vec3 direction = normalize(vDirection);
    vec3 sun = normalize(sunDirection);
    float up = clamp(direction.y, 0.0, 1.0);
    vec3 color = mix(horizonColor, zenithColor, pow(up, 0.75));
    float sunDot = clamp(dot(direction, sun), 0.0, 1.0);
    color += sunColor * pow(sunDot, 60.0) * 0.2;
    color += sunColor * pow(sunDot, 900.0) * 0.8;
    float disk = smoothstep(cos(sunAngularSize * 2.2), cos(sunAngularSize), sunDot);
    color += sunColor * sunIntensity * disk;
    vec2 cloud = cloudLayer(direction, sun);
    vec3 cloudColor = mix(vec3(0.30, 0.34, 0.44), sunColor * 1.05, cloud.y);
    color = mix(color, cloudColor, cloud.x * (1.0 - disk));
    float horizon = smoothstep(-0.14, 0.02, direction.y);
    color = mix(ground(direction, sun), color, horizon);
    gl_FragColor = vec4(color, 1.0);
  }
`;
