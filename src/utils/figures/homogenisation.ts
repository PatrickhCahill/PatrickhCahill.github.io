import type { Bins } from './kit'
import type { Triple } from './lorenz'
import { seededGaussian } from '../seed'
import { densities, rounded } from './kit'
import { attractorStart, BETA, RHO, SIGMA } from './lorenz'

/**
 * Deterministic homogenisation, as on the poster "Is deterministic
 * homogenisation uniform in time?". A slow variable x in R² is driven by
 * Lorenz-63 run 1/ε² times faster:
 *
 *   ẋ = f₀(y)/ε − x,  ẏ = g(y)/ε²,  f₀(y) = (y₁/20, (y₃ − 23.55)/47.2).
 *
 * As ε → 0, x tends to the Ornstein–Uhlenbeck process dX = −X dt + Σ^{1/2} dW,
 * where Σ is set by the fast system alone.
 */

/** The poster's f₀: each coordinate of the fast state, centred and scaled. */
function drive(y1: number, y3: number): [number, number] {
  return [y1 / 20, (y3 - 23.55) / 47.2]
}

export interface SlowSamples {
  x1: number[]
  x2: number[]
}

interface RunOptions {
  /** Slow time units. */
  duration: number
  /** Slow time between samples. */
  sampleEvery: number
  /** Fast time per step: the slow step is this times ε². */
  fastDt?: number
}

/**
 * Samples of the slow variable, starting at `x0` with the fast system at `y0`.
 * Fourth-order Runge–Kutta on all five coordinates, with a step of 0.01 in
 * fast time as on the poster.
 */
export function fastSlow(epsilon: number, x0: [number, number], y0: Triple, { duration, sampleEvery, fastDt = 0.01 }: RunOptions): SlowSamples {
  const dt = fastDt * epsilon ** 2
  const perSample = Math.max(1, Math.round(sampleEvery / dt))
  const samples = Math.round(duration / sampleEvery)
  const s = new Float64Array([
    ...x0,
    ...y0,
  ])
  const k = [
    new Float64Array(5),
    new Float64Array(5),
    new Float64Array(5),
    new Float64Array(5),
  ]
  const tmp = new Float64Array(5)
  const inverse = 1 / epsilon
  const inverseSquare = inverse * inverse
  const rates = (out: Float64Array, p: Float64Array) => {
    const [f1, f2] = drive(p[2]!, p[4]!)
    out[0] = f1 * inverse - p[0]!
    out[1] = f2 * inverse - p[1]!
    out[2] = SIGMA * (p[3]! - p[2]!) * inverseSquare
    out[3] = (p[2]! * (RHO - p[4]!) - p[3]!) * inverseSquare
    out[4] = (p[2]! * p[3]! - BETA * p[4]!) * inverseSquare
  }
  const [k1, k2, k3, k4] = k as [Float64Array, Float64Array, Float64Array, Float64Array]
  const out: SlowSamples = {
    x1: [s[0]!],
    x2: [s[1]!],
  }
  for (let n = 0; n < samples; n++) {
    for (let m = 0; m < perSample; m++) {
      rates(k1, s)
      for (let i = 0; i < 5; i++)
        tmp[i] = s[i]! + dt / 2 * k1[i]!
      rates(k2, tmp)
      for (let i = 0; i < 5; i++)
        tmp[i] = s[i]! + dt / 2 * k2[i]!
      rates(k3, tmp)
      for (let i = 0; i < 5; i++)
        tmp[i] = s[i]! + dt * k3[i]!
      rates(k4, tmp)
      for (let i = 0; i < 5; i++)
        s[i] = s[i]! + dt / 6 * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!)
    }
    out.x1.push(s[0]!)
    out.x2.push(s[1]!)
  }
  return out
}

/**
 * The diagonal of Σ by batch means: integrate f₀ along the fast system over
 * windows of `window` fast time units, and Σ is the variance of each window's
 * integral divided by its length. This is the Green–Kubo integral in another form.
 */
export function limitCovariance(y0: Triple, { window = 50, windows = 400, dt = 0.01 } = {}): [number, number] {
  const perWindow = Math.round(window / dt)
  let [y1, y2, y3] = y0
  const totals: [number[], number[]] = [[], []]
  const rates = (a: number, b: number, c: number): Triple => [SIGMA * (b - a), a * (RHO - c) - b, a * b - BETA * c]
  for (let w = 0; w < windows; w++) {
    let sum1 = 0
    let sum2 = 0
    for (let n = 0; n < perWindow; n++) {
      const [f1, f2] = drive(y1, y3)
      sum1 += f1 * dt
      sum2 += f2 * dt
      const k1 = rates(y1, y2, y3)
      const k2 = rates(y1 + dt / 2 * k1[0], y2 + dt / 2 * k1[1], y3 + dt / 2 * k1[2])
      const k3 = rates(y1 + dt / 2 * k2[0], y2 + dt / 2 * k2[1], y3 + dt / 2 * k2[2])
      const k4 = rates(y1 + dt * k3[0], y2 + dt * k3[1], y3 + dt * k3[2])
      y1 += dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])
      y2 += dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
      y3 += dt / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
    }
    totals[0].push(sum1)
    totals[1].push(sum2)
  }
  return totals.map(values => variance(values) / window) as [number, number]
}

function variance(values: number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)
}

/**
 * Samples of one coordinate of the limiting OU process dX = −X dt + √Σ dW,
 * stepped exactly, so there is no discretisation error.
 */
export function ouPath(sigma: number, start: number, { duration, sampleEvery, seed }: { duration: number, sampleEvery: number, seed: number }): number[] {
  const normal = seededGaussian(seed)
  const decay = Math.exp(-sampleEvery)
  const spread = Math.sqrt(sigma / 2 * (1 - decay ** 2))
  const out = [start]
  let x = start
  for (let n = 0, count = Math.round(duration / sampleEvery); n < count; n++) {
    x = x * decay + spread * normal()
    out.push(x)
  }
  return out
}

/** The error function, by Abramowitz and Stegun 7.1.26: good to 1.5e-7. */
function erf(x: number): number {
  const sign = Math.sign(x)
  const t = 1 / (1 + 0.3275911 * Math.abs(x))
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))))
  return sign * (1 - poly * Math.exp(-x * x))
}

export function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2))
}

/**
 * The Wasserstein-1 distance between the samples' empirical distribution and
 * the standard normal, once the samples are standardised by `std`: the area
 * between the two cumulative distribution functions.
 */
export function distanceFromNormal(samples: readonly number[], std: number, { reach = 8, step = 0.002 } = {}): number {
  const sorted = samples.map(value => value / std).sort((a, b) => a - b)
  let below = 0
  let area = 0
  for (let z = -reach; z < reach; z += step) {
    while (below < sorted.length && sorted[below]! <= z)
      below++
    area += Math.abs(below / sorted.length - normalCdf(z)) * step
  }
  return area
}

/** The slider's stops, from mild to strong scale separation. */
export const EPSILONS = [
  1,
  0.7,
  0.5,
  0.35,
  0.25,
  0.18,
  0.125,
  0.1,
]
/** Where the slow variable starts, as on the poster. */
const SLOW_START: [number, number] = [1, 2]
/** The stretch of time drawn in the paths panel. */
export const SHOWN = { duration: 10, sampleEvery: 0.05 }
/** Bins for x₁ in units of the limit's standard deviation; values beyond ±4 count in the end bins. */
export const Z_BINS: Bins = {
  domain: [-4, 4],
  count: 32,
}
/** Independent starts for the fast system, each run to the attractor first. */
const FAST_STARTS: Triple[] = [
  [1, 1, 1],
  [-3, 5, 20],
  [2, -4, 30],
]
/** Slow time dropped from the start of each long run. */
const BURN_IN = 5
const LONG_SAMPLE = 0.05

interface ChangeStop {
  epsilon: number
  /** x₁ from SLOW_START, every SHOWN.sampleEvery. */
  path: number[]
  /** The long-run histogram of x₁ / std over Z_BINS. */
  density: number[]
  /** W₁ from the OU limit, in standard deviations. */
  distance: number
}

export interface ChangeData {
  /** Σ₁₁, the variance rate of the limit. */
  sigma: number
  /** A path of the OU limit from the same start. */
  limitPath: number[]
  /** W₁ of OU runs as long as the pooled runs: how close sampling alone can get. */
  floor: number
  stops: ChangeStop[]
}

interface ChangeOptions {
  /** Slow time in each long run. */
  duration?: number
  /** Long runs pooled per stop. */
  runs?: number
  /** Batch-means windows for Σ. */
  windows?: number
  epsilons?: readonly number[]
}

/** Everything the Change figure draws, for every stop of its slider. */
export function changeData({ duration = 5000, runs = 3, windows = 10_000, epsilons = EPSILONS }: ChangeOptions = {}): ChangeData {
  const starts = FAST_STARTS.slice(0, runs).map(p => attractorStart(p))
  const [sigma] = limitCovariance(starts[0]!, { window: 50, windows })
  const std = Math.sqrt(sigma / 2)
  const limit = starts.flatMap((_, i) => ouPath(sigma, 0, { duration, sampleEvery: LONG_SAMPLE, seed: 11 + i }))
  return {
    sigma: Number(sigma.toFixed(5)),
    limitPath: rounded(ouPath(sigma, SLOW_START[0], { ...SHOWN, seed: 1 }), 3),
    floor: Number(distanceFromNormal(limit, std).toFixed(4)),
    stops: epsilons.map((epsilon) => {
      const pooled = starts.flatMap(start => fastSlow(epsilon, [0, 0], start, {
        duration: duration + BURN_IN,
        sampleEvery: LONG_SAMPLE,
      }).x1.slice(Math.round(BURN_IN / LONG_SAMPLE)))
      return {
        epsilon,
        path: rounded(fastSlow(epsilon, SLOW_START, starts[0]!, SHOWN).x1, 3),
        density: rounded(densities(pooled.map(x => x / std), Z_BINS), 4),
        distance: Number(distanceFromNormal(pooled, std).toFixed(4)),
      }
    }),
  }
}
