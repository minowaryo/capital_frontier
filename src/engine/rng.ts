// Seeded PRNG (mulberry32) with explicit state so it can be stored in GameState.
// Never call Math.random() inside the engine.

/** Hashes a string seed into a 32-bit unsigned integer (FNV-1a). */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Mutable cursor over a PRNG state. Create one per stream and write `state` back when done. */
export class Rng {
  state: number

  constructor(state: number) {
    this.state = state >>> 0
  }

  /** Uniform float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next()
  }

  /** Integer in [0, n). */
  int(n: number): number {
    return Math.floor(this.next() * n)
  }

  /** Picks an index by weight. Weights must be non-negative with a positive sum. */
  weightedIndex(weights: readonly number[]): number {
    const total = weights.reduce((sum, w) => sum + w, 0)
    let roll = this.next() * total
    for (let i = 0; i < weights.length; i++) {
      if (roll < weights[i]) return i
      roll -= weights[i]
    }
    return weights.length - 1
  }

  /** Picks a key by weight. */
  weighted<K extends string>(entries: readonly (readonly [K, number])[]): K {
    return entries[this.weightedIndex(entries.map(([, w]) => w))][0]
  }
}
