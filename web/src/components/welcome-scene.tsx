"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  Box,
  Camera,
  Cylinder,
  Geometry,
  Mesh,
  Program,
  Renderer,
  Sphere,
  Texture,
  Torus,
  Transform,
  Triangle,
} from "ogl";

type WelcomeSceneProps = {
  progressRef: RefObject<number>;
};

/* -------------------------------------------------------------------------- */
/* Shaders                                                                    */
/* -------------------------------------------------------------------------- */

const CORE_VERTEX = `
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;
uniform float uTime;
uniform float uProgress;

varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec2 vUv;

void main() {
  vUv = uv;
  vLocalPos = position;
  float pulse = 1.0 + sin(uTime * 2.1 + position.y * 4.0) * (0.015 + uProgress * 0.025);
  vec3 displaced = position * pulse;
  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
  vViewPos = -mv.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const CORE_FRAGMENT = `
precision highp float;

uniform float uTime;
uniform float uProgress;

varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.3);

  vec3 keyDir = normalize(vec3(0.55, 0.72, 0.85));
  vec3 rimDir = normalize(vec3(-0.75, -0.35, 0.45));
  float diff = max(dot(N, keyDir), 0.0);
  float spec = pow(max(dot(reflect(-keyDir, N), V), 0.0), 36.0);
  float rim = pow(max(dot(N, rimDir), 0.0), 2.0);

  float lattice = smoothstep(0.92, 0.99, abs(sin(vLocalPos.y * 14.0 - uTime * 1.4)))
                + smoothstep(0.94, 0.99, abs(sin(vLocalPos.x * 14.0 + uTime * 1.1)));

  vec3 deep = vec3(0.11, 0.06, 0.24);
  vec3 violet = vec3(0.66, 0.33, 0.98);
  vec3 cyan = vec3(0.32, 0.91, 1.0);
  vec3 rose = vec3(0.96, 0.56, 0.94);

  vec3 irid = mix(violet, cyan, 0.5 + 0.5 * sin(fresnel * 4.2 + uTime * 0.6 + vLocalPos.y * 2.5));
  irid = mix(irid, rose, fresnel * 0.45);

  vec3 color = deep * (0.45 + diff * 0.75);
  color += irid * (0.28 + fresnel * 1.35 + uProgress * 0.45);
  color += cyan * lattice * (0.35 + uProgress * 0.5);
  color += vec3(0.95, 0.97, 1.0) * spec * 0.9;
  color += violet * rim * 0.45;

  float alpha = 0.82 + fresnel * 0.18;
  gl_FragColor = vec4(color, alpha);
}
`;

const SLAB_VERTEX = `
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;

varying vec3 vNormal;
varying vec3 vLocalNormal;
varying vec3 vViewPos;
varying vec2 vUv;

void main() {
  vUv = uv;
  vLocalNormal = normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const SLAB_FRAGMENT = `
precision highp float;

uniform float uTime;
uniform float uLayer;
uniform float uProgress;
uniform vec3 uTintA;
uniform vec3 uTintB;

varying vec3 vNormal;
varying vec3 vLocalNormal;
varying vec3 vViewPos;
varying vec2 vUv;

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vViewPos);

  float isFace = step(0.65, abs(vLocalNormal.z));
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

  vec3 keyDir = normalize(vec3(0.6, 0.8, 0.7));
  vec3 fillDir = normalize(vec3(-0.7, -0.2, 0.5));
  float diff = max(dot(N, keyDir), 0.0);
  float fill = max(dot(N, fillDir), 0.0);
  float spec = pow(max(dot(reflect(-keyDir, N), V), 0.0), 42.0);

  vec2 p = vUv - 0.5;
  float sd = roundedBox(p, vec2(0.455, 0.47), 0.042);
  float frame = smoothstep(0.014, 0.0, abs(sd));

  // Procedural resume / dossier blueprint graphics on the front & back faces
  float inBounds = step(0.09, vUv.x) * step(vUv.x, 0.91) * step(0.08, vUv.y) * step(vUv.y, 0.89);

  // Header bar + verification seal
  float headerBar = smoothstep(0.012, 0.0, abs(vUv.y - 0.82)) * step(0.11, vUv.x) * step(vUv.x, 0.58);
  float subBar = smoothstep(0.007, 0.0, abs(vUv.y - 0.76)) * step(0.11, vUv.x) * step(vUv.x, 0.42);
  float badge = smoothstep(0.042, 0.036, length((vUv - vec2(0.83, 0.80)) * vec2(0.75, 1.0)));
  float badgeRing = smoothstep(0.006, 0.0, abs(length((vUv - vec2(0.83, 0.80)) * vec2(0.75, 1.0)) - 0.045));

  // Layer-specific internal data lines
  float rowIdx = floor(vUv.y * 22.0);
  float colIdx = floor(vUv.x * 4.0);
  float rowWave = smoothstep(0.12, 0.0, abs(fract(vUv.y * 22.0) - 0.5));
  float rowMask = step(0.26, hash(vec2(rowIdx + uLayer * 7.0, colIdx + uLayer * 3.0)));
  float lines = rowWave * rowMask * inBounds * step(vUv.y, 0.71);

  // Subtle metric/node accents on alternating layers
  float gridDot = smoothstep(0.16, 0.06, length(fract(vUv * vec2(10.0, 14.0)) - 0.5)) * inBounds * step(vUv.y, 0.70);
  float pattern = mix(lines, gridDot * 0.8, step(0.5, mod(uLayer, 2.0)) * 0.55);

  // Animated optical scan sweep across the glass plate
  float scanPos = fract(uTime * 0.14 + uLayer * 0.17) * 1.5 - 0.25;
  float sweep = pow(max(0.0, 1.0 - abs(vUv.y - scanPos) * 3.8), 6.0);

  vec3 glassBase = mix(vec3(0.045, 0.035, 0.095), mix(uTintA, uTintB, vUv.y) * 0.24, 0.55);
  vec3 color = glassBase * (0.65 + diff * 0.65 + fill * 0.25);

  vec3 graphicColor = mix(uTintA, uTintB, clamp(vUv.x * 0.55 + vUv.y * 0.45, 0.0, 1.0));
  vec3 faceGlow = graphicColor * (pattern * 0.9 + headerBar * 1.35 + subBar * 0.85 + badge * 0.45 + badgeRing * 1.4);
  faceGlow += mix(uTintB, vec3(1.0), 0.45) * frame * (0.95 + uProgress * 0.65);
  faceGlow += uTintB * sweep * (0.42 + uProgress * 0.28);

  // Side bevel edges catch strong metallic rim light
  vec3 edgeGlow = mix(uTintA, uTintB, 0.5) * (0.55 + fresnel * 1.2) * (1.0 - isFace);

  color += faceGlow * isFace + edgeGlow;
  color += mix(uTintB, vec3(1.0), 0.55) * fresnel * (0.55 + uProgress * 0.35);
  color += vec3(0.94, 0.97, 1.0) * spec * 0.72;

  float depthFade = smoothstep(22.0, 2.5, length(vViewPos));
  float alpha = mix(0.86, 0.42 + frame * 0.42 + fresnel * 0.38 + pattern * 0.2, isFace);
  alpha = clamp(alpha * depthFade, 0.08, 0.96);

  gl_FragColor = vec4(color, alpha);
}
`;

const RING_VERTEX = `
attribute vec3 position;
attribute vec3 normal;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;

varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const RING_FRAGMENT = `
precision highp float;

uniform vec3 uColor;
uniform float uProgress;
uniform float uAlpha;

varying vec3 vNormal;
varying vec3 vViewPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewPos);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 1.8);
  vec3 lightDir = normalize(vec3(0.5, 0.8, 0.6));
  float spec = pow(max(dot(reflect(-lightDir, N), V), 0.0), 28.0);

  vec3 color = uColor * (0.45 + fresnel * 1.25 + uProgress * 0.45) + vec3(1.0) * spec * 0.65;
  float fade = smoothstep(22.0, 3.0, length(vViewPos));
  float alpha = clamp((uAlpha + fresnel * 0.55) * fade, 0.05, 0.92);
  gl_FragColor = vec4(color, alpha);
}
`;

const STRUT_VERTEX = `
attribute vec3 position;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
varying float vDepth;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const STRUT_FRAGMENT = `
precision highp float;
uniform vec3 uColor;
uniform float uAlpha;
varying float vDepth;
void main() {
  float fade = smoothstep(22.0, 3.0, vDepth);
  gl_FragColor = vec4(uColor, uAlpha * fade);
}
`;

const BAND_VERTEX = `
attribute vec3 position;
attribute vec2 uv;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;

varying vec2 vUv;
varying vec3 vViewPos;

void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const BAND_FRAGMENT = `
precision highp float;

uniform sampler2D tMap;
uniform float uOffset;
uniform float uOpacity;

varying vec2 vUv;
varying vec3 vViewPos;

void main() {
  vec2 uv = vec2(fract(vUv.x * 2.0 + uOffset), vUv.y);
  vec4 tex = texture2D(tMap, uv);
  float facing = gl_FrontFacing ? 1.0 : 0.28;
  float depthFade = smoothstep(20.0, 3.0, length(vViewPos));
  float alpha = tex.a * uOpacity * facing * depthFade;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(tex.rgb, alpha);
}
`;

const PARTICLE_VERTEX = `
attribute vec3 position;
attribute float aSeed;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform float uTime;
uniform float uProgress;

varying float vSeed;
varying float vFade;

void main() {
  vec3 p = position;
  float drift = 0.14 + uProgress * 0.28;
  p.x += cos(uTime * 0.14 + aSeed * 19.0) * drift;
  p.y += sin(uTime * 0.19 + aSeed * 23.0) * drift;
  p.z += sin(uTime * 0.11 + aSeed * 31.0) * drift;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float size = 1.1 + aSeed * 3.1;
  gl_PointSize = size * (165.0 / max(1.0, -mv.z));
  vSeed = aSeed;
  vFade = smoothstep(24.0, 4.0, -mv.z);
}
`;

const PARTICLE_FRAGMENT = `
precision highp float;

varying float vSeed;
varying float vFade;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p);
  float disc = smoothstep(0.5, 0.04, d);
  float alpha = disc * vFade * (0.2 + vSeed * 0.65);
  vec3 color = mix(vec3(0.32, 0.88, 1.0), vec3(0.75, 0.42, 1.0), vSeed);
  color = mix(color, vec3(1.0, 0.84, 0.96), step(0.84, vSeed) * 0.55);
  gl_FragColor = vec4(color, alpha);
}
`;

const AURORA_VERTEX = `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const AURORA_FRAGMENT = `
precision highp float;

uniform float uTime;
uniform float uProgress;
uniform vec2 uPointer;
uniform vec2 uResolution;

varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.05;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
  vec2 p = (vUv - 0.5) * aspect;
  vec2 ptr = uPointer * 0.14;

  float t = uTime * 0.12;
  vec2 q = vec2(
    fbm(p * 1.4 + vec2(t, -t * 0.7) + ptr),
    fbm(p * 1.6 + vec2(-t * 0.6, t * 0.9) - ptr * 0.8)
  );
  float field = fbm(p * 1.85 + q * 1.6 + vec2(uProgress * 0.65, -uProgress * 0.35));

  // Flowing cosmic aurora ribbons
  float ribbon1 = smoothstep(0.38, 0.86, sin(p.x * 2.6 + q.y * 3.8 + t * 2.1) * 0.5 + 0.5);
  float ribbon2 = smoothstep(0.42, 0.9, cos(p.y * 2.9 - q.x * 3.4 - t * 1.6 + uProgress * 2.2) * 0.5 + 0.5);

  vec3 spaceBase = vec3(0.032, 0.024, 0.075);
  vec3 nebulaViolet = vec3(0.38, 0.16, 0.76);
  vec3 auroraCyan = vec3(0.08, 0.68, 0.82);
  vec3 auroraRose = vec3(0.76, 0.24, 0.64);

  vec3 color = spaceBase;
  color += nebulaViolet * (0.28 + field * 0.62);
  color += auroraCyan * ribbon1 * field * (0.34 + uProgress * 0.16);
  color += auroraRose * ribbon2 * (1.0 - field * 0.4) * 0.26;

  // Radial core glow behind centerpiece
  float centerGlow = exp(-dot(p - vec2(0.12 - uProgress * 0.12, 0.0), p - vec2(0.12 - uProgress * 0.12, 0.0)) * 2.2);
  color += vec3(0.32, 0.18, 0.64) * centerGlow * 0.42;

  // Soft edge vignette so typography stays legible
  float vig = smoothstep(1.35, 0.28, length((vUv - 0.5) * vec2(1.15, 1.05)));
  color *= 0.58 + 0.42 * vig;

  gl_FragColor = vec4(color, 1.0);
}
`;

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const SLAB_PALETTE: Array<[[number, number, number], [number, number, number]]> = [
  [
    [0.32, 0.86, 1.0],
    [0.64, 0.34, 1.0],
  ],
  [
    [0.95, 0.36, 0.78],
    [0.36, 0.92, 1.0],
  ],
  [
    [0.38, 1.0, 0.76],
    [0.28, 0.58, 1.0],
  ],
  [
    [1.0, 0.68, 0.32],
    [0.92, 0.3, 0.72],
  ],
  [
    [0.62, 0.45, 1.0],
    [0.32, 0.9, 1.0],
  ],
  [
    [0.96, 0.88, 0.72],
    [0.68, 0.36, 1.0],
  ],
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function makeOrbitalTypographyTexture(gl: Renderer["gl"]): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle top & bottom hairline rules
    const lineGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    lineGrad.addColorStop(0, "rgba(103, 232, 249, 0.16)");
    lineGrad.addColorStop(0.5, "rgba(196, 181, 253, 0.5)");
    lineGrad.addColorStop(1, "rgba(103, 232, 249, 0.16)");
    ctx.fillStyle = lineGrad;
    ctx.fillRect(0, 18, canvas.width, 2);
    ctx.fillRect(0, canvas.height - 20, canvas.width, 2);

    const textGrad = ctx.createLinearGradient(0, 0, canvas.width, 0);
    textGrad.addColorStop(0, "#e9d5ff");
    textGrad.addColorStop(0.35, "#67e8f9");
    textGrad.addColorStop(0.7, "#f5d0fe");
    textGrad.addColorStop(1, "#e9d5ff");

    ctx.font = '600 54px "Geist", ui-sans-serif, system-ui, sans-serif';
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(168, 85, 247, 0.65)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = textGrad;
    ctx.fillText(
      "RESUME TAILOR  ·  PROOF-FIRST PLACEMENT OS  ·  MEASURE EVERY CLAIM  ·",
      canvas.width / 2,
      canvas.height / 2 + 2,
      canvas.width - 48,
    );
  }

  const texture = new Texture(gl, {
    image: canvas,
    wrapS: gl.REPEAT,
    wrapT: gl.CLAMP_TO_EDGE,
    minFilter: gl.LINEAR,
    magFilter: gl.LINEAR,
  });
  return texture;
}

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export function WelcomeScene({ progressRef }: WelcomeSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: Renderer;
    try {
      renderer = new Renderer({
        alpha: true,
        antialias: true,
        depth: true,
        dpr: Math.min(window.devicePixelRatio || 1, 1.75),
      });
    } catch {
      host.dataset.scene = "fallback";
      return;
    }

    const gl = renderer.gl;
    if (!gl) {
      host.dataset.scene = "fallback";
      return;
    }

    gl.clearColor(0, 0, 0, 0);
    const canvas = gl.canvas;
    canvas.className = "welcome-scene__canvas";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);

    const camera = new Camera(gl, { fov: 38, near: 0.1, far: 80 });
    const scene = new Transform();

    // 0. Lively Flowing Cosmic Aurora Backdrop
    const auroraProgram = new Program(gl, {
      vertex: AURORA_VERTEX,
      fragment: AURORA_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uPointer: { value: [0, 0] },
        uResolution: { value: [1, 1] },
      },
    });
    const auroraMesh = new Mesh(gl, {
      geometry: new Triangle(gl),
      program: auroraProgram,
    });

    const rig = new Transform();
    rig.setParent(scene);

    // 1. Inner Proof Core (faceted crystal + glowing inner sphere)
    const coreGroup = new Transform();
    coreGroup.setParent(rig);

    const coreProgram = new Program(gl, {
      vertex: CORE_VERTEX,
      fragment: CORE_FRAGMENT,
      transparent: true,
      depthTest: true,
      depthWrite: true,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
      },
    });
    const innerCoreMesh = new Mesh(gl, {
      geometry: new Sphere(gl, { radius: 0.46, widthSegments: 10, heightSegments: 7 }),
      program: coreProgram,
    });
    innerCoreMesh.setParent(coreGroup);

    const outerCageProgram = new Program(gl, {
      vertex: RING_VERTEX,
      fragment: RING_FRAGMENT,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: [0.42, 0.91, 1.0] },
        uProgress: { value: 0 },
        uAlpha: { value: 0.25 },
      },
    });
    outerCageProgram.setBlendFunc(gl.SRC_ALPHA, gl.ONE);
    const outerCageMesh = new Mesh(gl, {
      geometry: new Sphere(gl, { radius: 0.66, widthSegments: 8, heightSegments: 6 }),
      program: outerCageProgram,
      mode: gl.LINES,
    });
    outerCageMesh.setParent(coreGroup);

    // 2. Six Solid 3D Dossier Slabs (real thickness + lit bevels + blueprint shaders)
    const slabGeometry = new Box(gl, {
      width: 1.72,
      height: 2.34,
      depth: 0.065,
      widthSegments: 1,
      heightSegments: 1,
      depthSegments: 1,
    });

    const slabs = SLAB_PALETTE.map((tints, index) => {
      const program = new Program(gl, {
        vertex: SLAB_VERTEX,
        fragment: SLAB_FRAGMENT,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        cullFace: false,
        uniforms: {
          uTime: { value: 0 },
          uLayer: { value: index },
          uProgress: { value: 0 },
          uTintA: { value: tints[0] },
          uTintB: { value: tints[1] },
        },
      });
      program.setBlendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      const mesh = new Mesh(gl, { geometry: slabGeometry, program });
      mesh.setParent(rig);
      return { mesh, program, index };
    });

    // 3. Radial Micro-Struts linking the Core to each exploded Dossier Slab
    const strutGeo = new Geometry(gl, {
      position: {
        size: 3,
        data: new Float32Array([0, 0, 0, 0, 0, 1]),
      },
    });
    const struts = slabs.map((_, index) => {
      const program = new Program(gl, {
        vertex: STRUT_VERTEX,
        fragment: STRUT_FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uColor: { value: SLAB_PALETTE[index][0] },
          uAlpha: { value: 0 },
        },
      });
      program.setBlendFunc(gl.SRC_ALPHA, gl.ONE);
      const mesh = new Mesh(gl, { geometry: strutGeo, program, mode: gl.LINES });
      mesh.setParent(rig);
      return { mesh, program };
    });

    // 4. Three 3D Gyroscopic Torus Rings + Orbiting Skill Nodes
    const torusGeo = new Torus(gl, {
      radius: 1,
      tube: 0.015,
      radialSegments: 12,
      tubularSegments: 96,
    });
    const nodeGeo = new Sphere(gl, { radius: 0.068, widthSegments: 8, heightSegments: 6 });

    const ringSpecs = [
      { color: [0.36, 0.9, 1.0], alpha: 0.34, tilt: [1.22, 0.28, 0.14], baseScale: 2.05, speed: 0.24 },
      { color: [0.78, 0.4, 1.0], alpha: 0.28, tilt: [0.48, 1.15, -0.22], baseScale: 2.52, speed: -0.18 },
      { color: [0.45, 1.0, 0.78], alpha: 0.24, tilt: [0.95, -0.72, 0.34], baseScale: 2.95, speed: 0.2 },
    ];

    const rings = ringSpecs.map((spec, idx) => {
      const ringHolder = new Transform();
      ringHolder.setParent(rig);
      ringHolder.rotation.set(spec.tilt[0], spec.tilt[1], spec.tilt[2]);

      const program = new Program(gl, {
        vertex: RING_VERTEX,
        fragment: RING_FRAGMENT,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        uniforms: {
          uColor: { value: spec.color },
          uProgress: { value: 0 },
          uAlpha: { value: spec.alpha },
        },
      });
      program.setBlendFunc(gl.SRC_ALPHA, gl.ONE);

      const mesh = new Mesh(gl, { geometry: torusGeo, program });
      mesh.setParent(ringHolder);

      // 4 satellite skill nodes attached to each ring
      const nodes = Array.from({ length: 4 }, (_, nodeIdx) => {
        const nodeProgram = new Program(gl, {
          vertex: CORE_VERTEX,
          fragment: CORE_FRAGMENT,
          transparent: true,
          depthTest: true,
          depthWrite: false,
          uniforms: {
            uTime: { value: idx + nodeIdx },
            uProgress: { value: 0 },
          },
        });
        const nodeMesh = new Mesh(gl, { geometry: nodeGeo, program: nodeProgram });
        nodeMesh.setParent(ringHolder);
        return { mesh: nodeMesh, program: nodeProgram, angle: (nodeIdx / 4) * Math.PI * 2 };
      });

      return { holder: ringHolder, mesh, program, nodes, baseScale: spec.baseScale, speed: spec.speed };
    });

    // 5. 360° Revolving Orbital Typography Band around the 3D Proof Core
    const bandTexture = makeOrbitalTypographyTexture(gl);
    const bandProgram = new Program(gl, {
      vertex: BAND_VERTEX,
      fragment: BAND_FRAGMENT,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      cullFace: false,
      uniforms: {
        tMap: { value: bandTexture },
        uOffset: { value: 0 },
        uOpacity: { value: 0.72 },
      },
    });
    bandProgram.setBlendFunc(gl.SRC_ALPHA, gl.ONE);

    const bandMesh = new Mesh(gl, {
      geometry: new Cylinder(gl, {
        radiusTop: 2.38,
        radiusBottom: 2.38,
        height: 0.38,
        radialSegments: 96,
        heightSegments: 1,
        openEnded: true,
      }),
      program: bandProgram,
    });
    bandMesh.setParent(rig);
    bandMesh.rotation.set(0.18, 0, -0.14);

    // 6. Cosmic Starfield & Dust Particles
    const particleCount = 920;
    const positions = new Float32Array(particleCount * 3);
    const seeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const radius = 2.6 + Math.random() * 8.5;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius * 1.18;
      positions[i * 3 + 1] = Math.cos(phi) * radius * 0.85;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
      seeds[i] = Math.random();
    }
    const particleGeo = new Geometry(gl, {
      position: { size: 3, data: positions },
      aSeed: { size: 1, data: seeds },
    });
    const particleProgram = new Program(gl, {
      vertex: PARTICLE_VERTEX,
      fragment: PARTICLE_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
      },
    });
    particleProgram.setBlendFunc(gl.SRC_ALPHA, gl.ONE);
    const particles = new Mesh(gl, {
      geometry: particleGeo,
      program: particleProgram,
      mode: gl.POINTS,
    });
    particles.setParent(scene);

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = 1;
    let height = 1;
    let baseScale = 1;
    let elapsed = 0;
    let last = performance.now();
    let smoothed = 0;
    let visible = true;
    let raf = 0;
    let running = false;
    let alive = true;
    let pointerX = 0;
    let pointerY = 0;
    let targetPX = 0;
    let targetPY = 0;

    const resize = () => {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      renderer.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      renderer.setSize(width, height);
      camera.perspective({
        aspect: width / height,
        fov: width < 760 ? 48 : 38,
        near: 0.1,
        far: 80,
      });
      baseScale = width < 760 ? 0.68 : 0.96;
      if (reducedMotion) requestRender();
    };

    const draw = (now: number) => {
      if (!alive) return;
      const delta = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!reducedMotion) {
        elapsed += delta;
        pointerX += (targetPX - pointerX) * (1 - Math.exp(-delta * 5));
        pointerY += (targetPY - pointerY) * (1 - Math.exp(-delta * 5));
      }

      const target = clamp(progressRef.current ?? 0, 0, 1);
      smoothed += (target - smoothed) * (reducedMotion ? 1 : 1 - Math.exp(-delta * 5.2));
      if (Math.abs(target - smoothed) < 0.0004) smoothed = target;

      // Explode curve: peaks during the 360° middle inspection phase, settles gracefully
      const explode = smoothstep(0.06, 0.74, smoothed);
      const settle = smoothstep(0.84, 1.0, smoothed);
      const expansion = explode * (1 - settle * 0.25);

      // Realistic 360° camera fly-around: shifts from right-offset hero framing -> full centered 360° orbit
      const heroShift = (1 - smoothstep(0.0, 0.26, smoothed)) * (width < 760 ? 0.0 : -1.15);
      const orbitAngle =
        (reducedMotion ? -0.35 : -0.42 + elapsed * 0.09) + smoothed * Math.PI * 2.0;
      const radius =
        (width < 760 ? 8.2 : 6.9) -
        Math.sin(smoothed * Math.PI) * 1.15 +
        settle * 0.7;
      const camY =
        0.55 +
        Math.sin(smoothed * Math.PI * 2.0) * 1.15 +
        (reducedMotion ? 0 : pointerY * 0.45);

      camera.position.set(
        Math.sin(orbitAngle) * radius + heroShift + (reducedMotion ? 0 : pointerX * 0.4),
        camY,
        Math.cos(orbitAngle) * radius,
      );
      camera.lookAt([heroShift * 0.45, 0, 0]);

      // Rig scale & subtle zero-gravity float
      const floatY = reducedMotion ? 0 : Math.sin(elapsed * 0.7) * 0.06;
      rig.position.set(0, floatY, 0);
      const rigScale = baseScale * (1 + expansion * 0.14);
      rig.scale.set(rigScale, rigScale, rigScale);

      // Inner Proof Core spin & scale
      coreGroup.rotation.y = (reducedMotion ? 0 : elapsed * 0.42) + smoothed * Math.PI * 1.5;
      coreGroup.rotation.x = (reducedMotion ? 0.2 : Math.sin(elapsed * 0.5) * 0.25) + smoothed * 0.7;
      const coreScale = 0.72 + expansion * 0.58;
      coreGroup.scale.set(coreScale, coreScale, coreScale);
      coreProgram.uniforms.uTime.value = elapsed;
      coreProgram.uniforms.uProgress.value = smoothed;
      outerCageProgram.uniforms.uProgress.value = smoothed;

      // Exploded Dossier Slabs in a radial architectural spiral
      slabs.forEach(({ mesh, program, index }) => {
        const count = slabs.length;
        const norm = (index - (count - 1) / 2) / ((count - 1) / 2); // -1 .. +1
        const spiralAngle = (index / count) * Math.PI * 2 + smoothed * 1.4;
        const radial = expansion * (1.28 + (index % 2) * 0.28);

        const assembledX = norm * 0.04;
        const assembledY = norm * 0.025;
        const assembledZ = -index * 0.09 + 0.22;

        const explodedX = Math.cos(spiralAngle) * radial;
        const explodedY = norm * expansion * 0.95 + (reducedMotion ? 0 : Math.sin(elapsed * 0.9 + index) * 0.045);
        const explodedZ = Math.sin(spiralAngle) * radial - norm * 0.2;

        const x = assembledX + (explodedX - assembledX) * expansion;
        const y = assembledY + (explodedY - assembledY) * expansion;
        const z = assembledZ + (explodedZ - assembledZ) * expansion;

        mesh.position.set(x, y, z);
        mesh.rotation.y = norm * 0.04 + (spiralAngle + Math.PI * 0.5) * expansion * 0.45;
        mesh.rotation.x = -0.05 + norm * expansion * 0.18;
        mesh.rotation.z = norm * 0.02 + norm * expansion * 0.12;

        const slabScale = 1 - expansion * 0.14;
        mesh.scale.set(slabScale, slabScale, 1);

        program.uniforms.uTime.value = elapsed;
        program.uniforms.uProgress.value = smoothed;

        // Connect each slab back to the Proof Core as it explodes
        const strut = struts[index];
        strut.mesh.position.set(0, 0, 0);
        strut.mesh.lookAt([x, y, z]);
        const dist = Math.hypot(x, y, z);
        strut.mesh.scale.set(1, 1, dist);
        strut.program.uniforms.uAlpha.value = expansion * 0.38;
      });

      // Gyroscopic rings + skill satellites expand in rotational view
      rings.forEach((ring, index) => {
        ring.holder.rotation.z += reducedMotion ? 0 : ring.speed * delta;
        ring.holder.rotation.y += reducedMotion ? 0 : ring.speed * 0.65 * delta;
        const ringScale = ring.baseScale * (0.72 + expansion * (0.48 + index * 0.16));
        ring.mesh.scale.set(ringScale, ringScale, ringScale);
        ring.program.uniforms.uProgress.value = smoothed;

        ring.nodes.forEach((node, nodeIdx) => {
          const a = node.angle + (reducedMotion ? 0 : elapsed * ring.speed * 1.4) + smoothed * 2.2;
          node.mesh.position.set(Math.cos(a) * ringScale, Math.sin(a) * ringScale, 0);
          node.mesh.rotation.y = elapsed + nodeIdx;
          node.program.uniforms.uTime.value = elapsed + nodeIdx;
          node.program.uniforms.uProgress.value = smoothed;
        });
      });

      // 360° Revolving Orbital Typography Band
      const bandScale = 0.85 + expansion * 0.42;
      bandMesh.scale.set(bandScale, 1 + expansion * 0.12, bandScale);
      bandMesh.rotation.y = (reducedMotion ? 0 : -elapsed * 0.22) - smoothed * Math.PI * 1.6;
      bandMesh.rotation.x = 0.16 - smoothed * 0.28;
      bandProgram.uniforms.uOffset.value = (reducedMotion ? 0 : elapsed * 0.03) + smoothed * 0.45;
      bandProgram.uniforms.uOpacity.value = 0.48 + expansion * 0.42 - settle * 0.2;

      // Particles drift
      particles.rotation.y = (reducedMotion ? 0 : elapsed * 0.025) + smoothed * 0.35;
      particleProgram.uniforms.uTime.value = elapsed;
      particleProgram.uniforms.uProgress.value = smoothed;

      auroraProgram.uniforms.uTime.value = elapsed;
      auroraProgram.uniforms.uProgress.value = smoothed;
      auroraProgram.uniforms.uPointer.value = [pointerX, pointerY];
      auroraProgram.uniforms.uResolution.value = [width, height];

      renderer.autoClear = false;
      renderer.render({ scene: auroraMesh, clear: true });
      renderer.render({ scene, camera, clear: false });

      if (!reducedMotion && visible) {
        raf = requestAnimationFrame(draw);
      } else {
        running = false;
      }
    };

    const start = () => {
      if (reducedMotion || running || !visible || !alive) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(draw);
    };

    const requestRender = () => {
      if (!alive) return;
      if (reducedMotion) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(draw);
      } else {
        start();
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (reducedMotion || event.pointerType === "touch") return;
      targetPX = clamp((event.clientX / Math.max(1, window.innerWidth)) * 2 - 1, -1, 1);
      targetPY = clamp((event.clientY / Math.max(1, window.innerHeight)) * 2 - 1, -1, 1);
    };

    const onScroll = () => {
      if (reducedMotion) requestRender();
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        running = false;
      } else if (reducedMotion) {
        requestRender();
      } else {
        start();
      }
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        if (reducedMotion) requestRender();
        else start();
      } else {
        cancelAnimationFrame(raf);
        running = false;
      }
    });
    intersectionObserver.observe(host);

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);

    resize();
    if (reducedMotion) requestRender();
    else start();

    return () => {
      alive = false;
      visible = false;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    };
  }, [progressRef]);

  return (
    <div className="welcome-scene" ref={hostRef} aria-hidden="true">
      <div className="welcome-scene__aura" />
    </div>
  );
}
