import { useEffect, useRef, useState } from "react";

import {
  BUSH_BOX,
  BUSH_PATH,
  sampleGround,
  sampleShape,
  type GrainShape,
} from "#/components/grain-shapes";

const VERTEX = `#version 300 es
in vec3 aFrom; in vec3 aTo; in vec4 aRand;
uniform vec2 uSize, uOrigin, uPointer, uWind;
uniform float uUnit, uTime, uProgress, uReach, uGrain;
out vec4 vColor;

void main() {
  // Each grain leaves at its own moment, left side first.
  float start = aRand.x * .34 + clamp(aFrom.x * .5 + .5, 0., 1.) * .22;
  float t = smoothstep(start, start + .44, uProgress);
  vec2 p = mix(aFrom.xy, aTo.xy, t);
  float light = mix(aFrom.z, aTo.z, t);

  // In flight it is carried by the wind.
  float air = sin(t * 3.14159);
  p += air * vec2(
    .16 + .42 * aRand.y + .1 * sin(uTime * 1.7 + aRand.z * 9.),
    .1 + .3 * aRand.z + .1 * sin(uTime * 2.3 + aRand.y * 12. + p.x * 4.));

  // Settled, it only sways, more the higher it is.
  p.x += sin(uTime * .9 + p.x * 2.4 + p.y * 3.) * .008 * p.y;

  vec2 away = p - uPointer;
  float push = exp(-dot(away, away) * 22.) * uReach;
  p += (normalize(away + 1e-4) * .13 + uWind) * push * (.35 + aRand.y);
  p.y = max(p.y, aRand.z * .012);

  // A few are always letting go.
  float alpha = 1.;
  if (aRand.w > .982) {
    float life = fract(uTime * .045 * (.6 + aRand.y) + aRand.x);
    p += vec2(life * (.7 + 1.5 * aRand.y), life * (.12 + .5 * aRand.z) + .05 * sin(life * 14. + aRand.x * 6.));
    alpha = smoothstep(0., .12, life) * (1. - life);
  }

  float ramp = clamp((mix(aFrom.x, aTo.x, t) * .5 + .5) * .62 + (1. - mix(aFrom.y, aTo.y, t)) * .42 - .08, 0., 1.);
  vec3 color = mix(vec3(.855, .898, .686), vec3(.682, .439, .176), ramp);
  color = mix(color * min(light, 1.), vec3(1., .91, .68), clamp(light - 1., 0., .6) * 1.4);
  color *= .86 + .28 * aRand.z;

  vec2 px = uOrigin + vec2(p.x, -p.y) * uUnit;
  gl_Position = vec4(px / uSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
  gl_PointSize = uGrain * (.75 + .6 * aRand.y);
  vColor = vec4(color, alpha);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 vColor; out vec4 outColor;
void main() {
  float a = smoothstep(.5, .3, length(gl_PointCoord - .5)) * vColor.a;
  outColor = vec4(vColor.rgb * a, a);
}`;

const MORPH_SECONDS = 2.1;

type Scene = { show: (shape: GrainShape) => void; destroy: () => void };

function createScene(canvas: HTMLCanvasElement, stage: HTMLElement): Scene | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) return null;

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const count = window.innerWidth < 720 ? 26_000 : 62_000;
  const buffer = (name: string, size: number, data: Float32Array) => {
    const target = gl.createBuffer();
    const location = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, target);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    return (next: Float32Array) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, target);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, next);
    };
  };

  const shapes = new Map<GrainShape, Float32Array>();
  const grainsOf = (shape: GrainShape) => {
    const known = shapes.get(shape) ?? sampleShape(shape, count);
    shapes.set(shape, known);
    return known;
  };

  let current: GrainShape = "bush";
  let waiting: GrainShape | null = null;
  let settled = grainsOf(current);
  let progress = 0;
  const setFrom = buffer("aFrom", 3, sampleGround(count));
  const setTo = buffer("aTo", 3, settled);
  buffer(
    "aRand",
    4,
    Float32Array.from({ length: count * 4 }, () => Math.random()),
  );

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const u = {
    size: uniform("uSize"),
    origin: uniform("uOrigin"),
    pointer: uniform("uPointer"),
    wind: uniform("uWind"),
    unit: uniform("uUnit"),
    time: uniform("uTime"),
    progress: uniform("uProgress"),
    reach: uniform("uReach"),
    grain: uniform("uGrain"),
  };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let unit = 1;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio, 2);
    const { clientWidth: width, clientHeight: height } = canvas;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    // 1.12 units tall at most, inside the room the layout leaves for it.
    unit = Math.min(stage.clientHeight / 1.12, width * 0.42);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.size, width, height);
    gl.uniform2f(u.origin, width / 2, height);
    gl.uniform1f(u.unit, unit);
    // Enough paint to cover the shape, whatever its size.
    gl.uniform1f(u.grain, Math.max(1.5, Math.sqrt((unit * unit * 3.6) / count)) * dpr);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  const pointer = { x: 9, y: 9, toX: 9, toY: 9, reach: 0, toReach: 0 };
  const onMove = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    pointer.toX = (event.clientX - box.left - box.width / 2) / unit;
    pointer.toY = (box.bottom - event.clientY) / unit;
    if (pointer.reach < 0.01) {
      pointer.x = pointer.toX;
      pointer.y = pointer.toY;
    }
    pointer.toReach = event.pointerType === "mouse" ? 1 : 0;
  };
  const onLeave = () => {
    pointer.toReach = 0;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);

  let raf = 0;
  let last = 0;
  let time = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += delta;
    if (progress < 1) progress = Math.min(1, progress + delta / MORPH_SECONDS);
    else if (waiting && waiting !== current) {
      setFrom(settled);
      current = waiting;
      settled = grainsOf(current);
      setTo(settled);
      progress = 0;
    }

    const ease = 1 - Math.exp(-delta * 9);
    const stepX = (pointer.toX - pointer.x) * ease;
    const stepY = (pointer.toY - pointer.y) * ease;
    pointer.x += stepX;
    pointer.y += stepY;
    pointer.reach += (pointer.toReach - pointer.reach) * ease;

    gl.uniform1f(u.time, time);
    gl.uniform1f(u.progress, progress);
    gl.uniform2f(u.pointer, pointer.x, pointer.y);
    gl.uniform2f(u.wind, stepX * 2.4, stepY * 2.4);
    gl.uniform1f(u.reach, pointer.reach);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.POINTS, 0, count);
  };

  // Nothing runs once the hero has scrolled away.
  const visibility = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    if (!entry?.isIntersecting) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  });
  visibility.observe(canvas);

  return {
    show: (shape) => {
      waiting = shape;
    },
    destroy: () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      visibility.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    },
  };
}

/** The bush on top of the window, made of grains that can settle into other things. Without
 *  WebGL, or when motion is reduced, it is simply the logo's bush. */
export function GrainScene({ shape }: { shape: GrainShape }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const [isStill, setIsStill] = useState(false);

  useEffect(() => {
    if (!canvas.current || !stage.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIsStill(true);
      return;
    }
    scene.current = createScene(canvas.current, stage.current);
    if (!scene.current) setIsStill(true);
    return () => scene.current?.destroy();
  }, []);

  useEffect(() => scene.current?.show(shape), [shape]);

  const { x, y, width, height } = BUSH_BOX;
  const still = (
    <svg viewBox={`${x} ${y} ${width} ${height}`} className="grain-still">
      <defs>
        <linearGradient id="grain-still" x2="95%" y2="85%">
          <stop stopColor="#DAE5AF" />
          <stop offset="1" stopColor="#AE702D" />
        </linearGradient>
      </defs>
      <path d={BUSH_PATH} fill="url(#grain-still)" />
    </svg>
  );

  return (
    <div ref={stage} className="grain-stage" aria-hidden>
      <canvas ref={canvas} hidden={isStill} />
      {isStill ? still : <noscript>{still}</noscript>}
    </div>
  );
}
