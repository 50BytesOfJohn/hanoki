/**
 * The picture a workspace has before anyone picks one: two or three colours blended under a fine
 * grain, like the app icon's light. The same name always gives the same picture. The colours are
 * artwork, not interface colours: the name picks the hues, while lightness and strength stay in a
 * narrow range so every result sits quietly beside the others.
 */
export function drawNameAvatar(name: string): string {
  const next = createRandom(hash(name.trim().toLocaleLowerCase()));
  const between = (min: number, max: number) => min + next() * (max - min);
  const colour = (lightness: number, chroma: number, hue: number) =>
    `oklch(${lightness.toFixed(3)} ${chroma.toFixed(3)} ${(((hue % 360) + 360) % 360).toFixed(1)})`;

  const hue = next() * 360;
  const turn = next() < 0.5 ? -1 : 1;
  const ground = colour(between(0.24, 0.32), between(0.045, 0.07), hue);
  const lights = [
    colour(between(0.74, 0.82), between(0.065, 0.1), hue + turn * between(45, 95)),
    colour(between(0.58, 0.68), between(0.085, 0.12), hue - turn * between(35, 75)),
  ].slice(0, next() < 0.3 ? 1 : 2);

  // The first light comes in from an edge, the second from across it.
  const angle = next() * Math.PI * 2;
  const blobs = lights.map((_, index) => {
    const at = angle + index * between(2.4, 3.8);
    const reach = between(34, 46);
    return {
      x: (48 + Math.cos(at) * reach).toFixed(1),
      y: (48 + Math.sin(at) * reach).toFixed(1),
      // A light on its own spreads wider, or it reads as a ball.
      r: between(lights.length === 1 ? 84 : 58, lights.length === 1 ? 98 : 76).toFixed(1),
    };
  });
  const gradients = lights.map(
    (light, index) =>
      `<radialGradient id="g${index}" gradientUnits="userSpaceOnUse" cx="${blobs[index]!.x}" cy="${blobs[index]!.y}" r="${blobs[index]!.r}">` +
      `<stop stop-color="${light}"/><stop offset=".45" stop-color="${light}" stop-opacity=".62"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>`,
  );
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><defs>${gradients.join("")}` +
    `<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="${Math.floor(next() * 1000)}"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer></filter></defs>` +
    `<rect width="96" height="96" fill="${ground}"/>` +
    lights.map((_, index) => `<rect width="96" height="96" fill="url(#g${index})"/>`).join("") +
    `<rect width="96" height="96" filter="url(#n)" opacity=".42" style="mix-blend-mode:overlay"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** FNV-1a, then mixed so names one letter apart don't look alike. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (const character of text) {
    value = Math.imul(value ^ character.codePointAt(0)!, 0x01000193);
  }
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  return (value ^ (value >>> 13)) >>> 0;
}

/** Mulberry32: small and repeatable. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
