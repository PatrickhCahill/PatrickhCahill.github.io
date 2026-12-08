import type { Bins } from './kit'
import { seededGaussian, seededRandom } from '../seed'
import { densities, packUnit, rounded } from './kit'

/**
 * The modified Hegselmann–Krause model of Cahill and Gottwald (Physica A, 2025)
 * in one dimension. Voters v_i and parties p_α hold opinions in [0, 1]:
 *
 *   dv_i = μvv F_vv dt + μpv F_pv dt + σ dW,   dp_α = μvp F_vp dt − μpp F_pp dt + σp dW.
 *
 * Each force averages the pull of everyone within a confidence radius R. F_pp
 * enters with a minus sign, so parties push each other apart.
 */
export const PAPER = {
  muVV: 1,
  muPV: 1,
  muVP: 0.03,
  muPP: 0.01,
  rVV: 0.15,
  rPV: 0.1,
  rVP: 0.3,
  rPP: 0.1,
  sigmaP: 0.005,
}

export interface OpinionOptions {
  voters: number
  /** Where the parties start; empty for voters alone. */
  parties: number[]
  /** Voter noise σ. */
  sigma: number
  duration: number
  dt: number
  seed: number
  /** Time between recorded frames. */
  recordEvery: number
  /** How many voters' paths to record. */
  traced: number
  /** Time between recorded points of the voters' and parties' paths; Q is recorded every recordEvery. */
  traceEvery?: number
  /** Time between snapshots of every voter in the second half of the run. */
  settleEvery?: number
}

export interface OpinionRun {
  /** Each traced voter's opinion at each recorded time. */
  voters: number[][]
  /** Each party's opinion at each recorded time. */
  parties: number[][]
  /** The order parameter at each recorded time. */
  q: number[]
  /** Every voter's opinion at snapshots through the second half: where opinions settle. */
  settled: number[]
}

/** Fold a position back into [0, 1] as if it bounced off the walls. */
function reflect(value: number): number {
  if (value < 0)
    return Math.min(1, -value)
  if (value > 1)
    return Math.max(0, 2 - value)
  return value
}

/** Sort `order` by `positions`. Opinions move little each step, so insertion sort is close to linear. */
function resort(order: Uint32Array, positions: Float64Array): void {
  for (let i = 1; i < order.length; i++) {
    const index = order[i]!
    const value = positions[index]!
    let j = i - 1
    while (j >= 0 && positions[order[j]!]! > value) {
      order[j + 1] = order[j]!
      j--
    }
    order[j + 1] = index
  }
}

/** The first index whose value is at least `bound`, by binary search. */
function lowerBound(sorted: Float64Array, bound: number): number {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sorted[mid]! < bound)
      lo = mid + 1
    else
      hi = mid
  }
  return lo
}

/**
 * The voter–voter force on each voter, given the opinions in increasing order:
 * the mean over all voters of (v_j − v_i) for those within `radius`. Prefix
 * sums make it O(N). Also returns the order parameter Q, the share of voter
 * pairs within `radius` of each other.
 */
export function voterForces(sorted: Float64Array, radius: number, out: Float64Array): number {
  const n = sorted.length
  const prefix = new Float64Array(n + 1)
  for (let i = 0; i < n; i++)
    prefix[i + 1] = prefix[i]! + sorted[i]!
  let lo = 0
  let hi = 0
  let pairs = 0
  for (let i = 0; i < n; i++) {
    const value = sorted[i]!
    while (sorted[lo]! <= value - radius)
      lo++
    while (hi < n && sorted[hi]! < value + radius)
      hi++
    const count = hi - lo
    pairs += count
    out[i] = (prefix[hi]! - prefix[lo]! - count * value) / n
  }
  return pairs / (n * n)
}

/** The same force by summing over every pair: the check for voterForces. */
export function voterForcesDirect(positions: readonly number[], radius: number): number[] {
  return positions.map(v => positions.reduce((sum, u) => Math.abs(u - v) < radius
    ? sum + (u - v)
    : sum, 0) / positions.length)
}

/** The summed pull on `from` of every point within `radius`: Σ (p − from). */
function pullWithin(points: ArrayLike<number>, from: number, radius: number): number {
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    const gap = points[i]! - from
    if (Math.abs(gap) < radius)
      sum += gap
  }
  return sum
}

/** The same sum over opinions in increasing order, visiting only those within reach. */
function pullWithinSorted(sorted: Float64Array, from: number, radius: number): number {
  let sum = 0
  for (let j = lowerBound(sorted, from - radius), end = lowerBound(sorted, from + radius); j < end; j++)
    sum += sorted[j]! - from
  return sum
}

interface Crowd {
  positions: Float64Array
  parties: Float64Array
  order: Uint32Array
  sorted: Float64Array
  forces: Float64Array
}

/** Sort the voters, fill in the voter–voter forces, and return Q. */
function survey(crowd: Crowd): number {
  resort(crowd.order, crowd.positions)
  crowd.order.forEach((index, i) => {
    crowd.sorted[i] = crowd.positions[index]!
  })
  return voterForces(crowd.sorted, PAPER.rVV, crowd.forces)
}

/** One Euler–Maruyama step for every voter and party, using the forces from survey(). */
function advance(crowd: Crowd, { dt, noise, partyNoise, normal }: { dt: number, noise: number, partyNoise: number, normal: () => number }): void {
  const { muVV, muPV, muVP, muPP, rPV, rVP, rPP } = PAPER
  const { positions, parties, order, sorted, forces } = crowd
  const share = parties.length
    ? 1 / parties.length
    : 0
  // Voters pull each party (F_vp); parties within R_pp of each other push apart (F_pp).
  const partyMoves = Array.from(parties, p => muVP * pullWithinSorted(sorted, p, rVP) / sorted.length - muPP * pullWithin(parties, p, rPP) * share)
  sorted.forEach((v, i) => {
    const drift = muVV * forces[i]! + muPV * pullWithin(parties, v, rPV) * share
    positions[order[i]!] = reflect(v + drift * dt + noise * normal())
  })
  partyMoves.forEach((move, alpha) => {
    parties[alpha] = reflect(parties[alpha]! + move * dt + partyNoise * normal())
  })
}

/** One run of the model, recording a few voters, every party and Q as it goes. */
export function runOpinions(options: OpinionOptions): OpinionRun {
  const { voters: n, sigma, duration, dt, seed, recordEvery, traced, settleEvery = 10 } = options
  const perTrace = Math.round((options.traceEvery ?? recordEvery) / dt)
  const uniform = seededRandom(seed)
  const crowd: Crowd = {
    positions: Float64Array.from({ length: n }, () => uniform()),
    parties: Float64Array.from(options.parties),
    order: Uint32Array.from({ length: n }, (_, i) => i),
    sorted: new Float64Array(n),
    forces: new Float64Array(n),
  }
  const motion = {
    dt,
    noise: sigma * Math.sqrt(dt),
    partyNoise: PAPER.sigmaP * Math.sqrt(dt),
    normal: seededGaussian(seed + 1),
  }
  const steps = Math.round(duration / dt)
  const perRecord = Math.round(recordEvery / dt)
  const perSnapshot = Math.round(settleEvery / dt)
  const run: OpinionRun = {
    voters: Array.from({ length: traced }, () => []),
    parties: Array.from({ length: crowd.parties.length }, () => []),
    q: [],
    settled: [],
  }

  for (let stepIndex = 0; stepIndex <= steps; stepIndex++) {
    const q = survey(crowd)
    if (stepIndex % perTrace === 0) {
      run.voters.forEach((path, t) => path.push(crowd.positions[t]!))
      run.parties.forEach((path, alpha) => path.push(crowd.parties[alpha]!))
    }
    if (stepIndex % perRecord === 0)
      run.q.push(q)
    if (stepIndex > steps / 2 && stepIndex % perSnapshot === 0)
      run.settled.push(...crowd.positions)
    if (stepIndex < steps)
      advance(crowd, motion)
  }
  return run
}

/** The mean of Q over the second half of a run, once the start has been forgotten. */
export function settledOrder(run: OpinionRun): number {
  const tail = run.q.slice(Math.floor(run.q.length / 2))
  return tail.reduce((sum, q) => sum + q, 0) / tail.length
}

/** The slider's stops for the voter noise σ, and where it starts. */
export const NOISE = {
  sigmas: Array.from({ length: 15 }, (_, i) => (i + 1) / 100),
  initial: 0.08,
}

/** The runs the figure draws: the paper's Fig. 2 setting with 400 voters, two parties starting at 1/3 and 2/3. */
export const DISPLAY = {
  voters: 400,
  duration: 200,
  dt: 0.05,
  seed: 7,
  recordEvery: 2,
  traced: 20,
  traceEvery: 4,
  parties: [1 / 3, 2 / 3],
}

const SWEEP_SEEDS = [7, 11, 23]

/** Bins for where opinions settle. */
export const OPINION_BINS: Bins = {
  domain: [0, 1],
  count: 25,
}

/** Voters alone and voters with parties, from the same start and noise. */
function displayRuns(sigma: number): { alone: OpinionRun, parties: OpinionRun } {
  return {
    alone: runOpinions({ ...DISPLAY, sigma, parties: [] }),
    parties: runOpinions({ ...DISPLAY, sigma }),
  }
}

/** What the figure draws at one noise level, so the browser never runs the model. */
interface DisplayStop {
  /** The traced voters alone, the traced voters with parties, then the parties, packed by packUnit. */
  paths: string
  /** Histograms of where opinions settle: alone, then with parties. */
  settled: [number[], number[]]
}

function displayStop(sigma: number): DisplayStop {
  const { alone, parties } = displayRuns(sigma)
  return {
    paths: packUnit([
      ...alone.voters,
      ...parties.voters,
      ...parties.parties,
    ].flat()),
    settled: [
      rounded(densities(alone.settled, OPINION_BINS), 3),
      rounded(densities(parties.settled, OPINION_BINS), 3),
    ],
  }
}

export interface InteractionData {
  /** Settled Q at each noise level, the mean over SWEEP_SEEDS, and what the figure draws there. */
  sweep: ({ sigma: number, alone: number, parties: number } & DisplayStop)[]
}

/** The clustering sweep the Interaction figure plots against noise. */
export function interactionData({ seeds = SWEEP_SEEDS, duration = DISPLAY.duration, sigmas = NOISE.sigmas }: { seeds?: number[], duration?: number, sigmas?: number[] } = {}): InteractionData {
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  return {
    sweep: sigmas.map((sigma) => {
      const runs = seeds.map((seed) => {
        const base = {
          ...DISPLAY,
          duration,
          sigma,
          seed,
          traced: 0,
        }
        return [
          settledOrder(runOpinions({ ...base, parties: [] })),
          settledOrder(runOpinions(base)),
        ] as const
      })
      return {
        sigma,
        alone: Number(mean(runs.map(r => r[0])).toFixed(4)),
        parties: Number(mean(runs.map(r => r[1])).toFixed(4)),
        ...displayStop(sigma),
      }
    }),
  }
}
