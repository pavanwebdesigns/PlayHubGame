/**
 * Mix slug, seed and round into a 32-bit mulberry32 state.
 * seed + round is not used: seed 5 round 2 would equal seed 6 round 1.
 */
export function hashSeed(slug: string, seed: number, round: number): number {
  let hash = 2166136261;
  const text = `${slug}:${seed >>> 0}:${round >>> 0}`;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= seed >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  hash ^= round >>> 0;
  return (hash ^ (hash >>> 16)) >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngFor(slug: string, seed: number, round: number): () => number {
  return mulberry32(hashSeed(slug, seed, round));
}

export function randomInt(random: () => number, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}
