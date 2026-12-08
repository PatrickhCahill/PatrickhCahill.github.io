import type { Bins } from './kit'
import { densities, rounded, sampleDistance } from './kit'

/** Lorenz-63's classic parameters. The Structure figure keeps σ and β and moves ρ. */
export const SIGMA = 10
export const RHO = 28
export const BETA = 8 / 3

/** Lorenz-63's vector field at (x, y, z), written into `out`. */
export function field(out: Float64Array, x: number, y: number, z: number, rho: number): void {
  out[0] = SIGMA * (y - x)
  out[1] = x * (rho - z) - y
  out[2] = x * y - BETA * z
}

/** The Jacobian at (x, y, z), row by row. */
export function jacobian(x: number, y: number, z: number, rho: number): number[] {
  return [
    -SIGMA,
    SIGMA,
    0,
    rho - z,
    -1,
    -x,
    y,
    x,
    -BETA,
  ]
}

/**
 * The state and three tangent vectors move together: 12 numbers. The tangent
 * vectors follow the linearised flow v̇ = J(x) v.
 */
function rates(out: Float64Array, s: Float64Array, rho: number, withTangents: boolean): void {
  const x = s[0]!
  const y = s[1]!
  const z = s[2]!
  field(out, x, y, z, rho)
  if (!withTangents)
    return
  const j = jacobian(x, y, z, rho)
  for (let v = 3; v < 12; v += 3) {
    const v0 = s[v]!
    const v1 = s[v + 1]!
    const v2 = s[v + 2]!
    out[v] = j[0]! * v0 + j[1]! * v1 + j[2]! * v2
    out[v + 1] = j[3]! * v0 + j[4]! * v1 + j[5]! * v2
    out[v + 2] = j[6]! * v0 + j[7]! * v1 + j[8]! * v2
  }
}

/** A fourth-order Runge–Kutta stepper that reuses its buffers. */
function stepper(rho: number, withTangents: boolean) {
  const size = withTangents ? 12 : 3
  const k1 = new Float64Array(12)
  const k2 = new Float64Array(12)
  const k3 = new Float64Array(12)
  const k4 = new Float64Array(12)
  const tmp = new Float64Array(12)
  return (s: Float64Array, dt: number) => {
    rates(k1, s, rho, withTangents)
    for (let i = 0; i < size; i++)
      tmp[i] = s[i]! + dt / 2 * k1[i]!
    rates(k2, tmp, rho, withTangents)
    for (let i = 0; i < size; i++)
      tmp[i] = s[i]! + dt / 2 * k2[i]!
    rates(k3, tmp, rho, withTangents)
    for (let i = 0; i < size; i++)
      tmp[i] = s[i]! + dt * k3[i]!
    rates(k4, tmp, rho, withTangents)
    for (let i = 0; i < size; i++)
      s[i] = s[i]! + dt / 6 * (k1[i]! + 2 * k2[i]! + 2 * k3[i]! + k4[i]!)
  }
}

export type Triple = [number, number, number]

/** States every `every` steps over `steps` steps of length `dt`, after the start. */
export function trajectory(start: Triple, rho: number, { dt, steps, every = 1 }: { dt: number, steps: number, every?: number }): Triple[] {
  const s = new Float64Array(12)
  s.set(start)
  const step = stepper(rho, false)
  const states: Triple[] = []
  for (let i = 1; i <= steps; i++) {
    step(s, dt)
    if (i % every === 0)
      states.push([s[0]!, s[1]!, s[2]!])
  }
  return states
}

/**
 * Orthonormalise the three tangent vectors in place by Gram–Schmidt and
 * return how much each one was stretched.
 */
function reorthonormalise(s: Float64Array): Triple {
  const stretch: Triple = [0, 0, 0]
  for (let v = 0; v < 3; v++) {
    const at = 3 + 3 * v
    for (let u = 0; u < v; u++) {
      const from = 3 + 3 * u
      const dot = s[at]! * s[from]! + s[at + 1]! * s[from + 1]! + s[at + 2]! * s[from + 2]!
      for (let i = 0; i < 3; i++)
        s[at + i] = s[at + i]! - dot * s[from + i]!
    }
    const norm = Math.hypot(s[at]!, s[at + 1]!, s[at + 2]!)
    for (let i = 0; i < 3; i++)
      s[at + i] = s[at + i]! / norm
    stretch[v] = norm
  }
  return stretch
}

interface SpectrumOptions {
  dt: number
  /** Time units averaged over. */
  duration: number
  /** Steps between re-orthonormalisations. */
  every?: number
}

/**
 * All three Lyapunov exponents by Benettin's method: carry three tangent
 * vectors along a trajectory, re-orthonormalise them every few steps, and
 * average the logarithm of each one's stretch.
 */
export function lyapunovSpectrum(start: Triple, rho: number, { dt, duration, every = 10 }: SpectrumOptions): Triple {
  const s = new Float64Array(12)
  s.set(start)
  // Not the coordinate axes: at the origin the axes span invariant subspaces, and vectors started on them never leave.
  s.set([1, 1, 1, 1, -1, 0.5, 0.3, 0.7, -1], 3)
  reorthonormalise(s)
  const step = stepper(rho, true)
  const steps = Math.round(duration / dt)
  const sums: Triple = [0, 0, 0]
  for (let i = 1; i <= steps; i++) {
    step(s, dt)
    if (i % every === 0 || i === steps) {
      const stretch = reorthonormalise(s)
      for (let v = 0; v < 3; v++)
        sums[v] += Math.log(stretch[v])
    }
  }
  return sums.map(sum => sum / (steps * dt)) as Triple
}

/** Where a run of `steps` steps from `start` ends, without keeping the states on the way. */
function finalState(start: Triple, rho: number, dt: number, steps: number): Triple {
  return trajectory(start, rho, { dt, steps, every: steps })[0]!
}

/** A point on the classic attractor: `from` run at ρ = 28 until its transient has gone. */
export function attractorStart(from: Triple = [1, 1, 1]): Triple {
  return finalState(from, RHO, 0.01, 3000)
}

/** The slider's stops: ρ from 0 to 40 in halves. */
export const RHOS = Array.from({ length: 81 }, (_, i) => i / 2)
/** Bins for x, which stays within ±25 for every ρ up to 40. */
export const X_BINS: Bins = {
  domain: [-25, 25],
  count: 25,
}
const DT = 0.005
/** The path drawn: the first 12 time units from the shared start, a point every 0.03. */
const SHOWN = {
  duration: 12,
  every: 6,
}
/**
 * Below ρ ≈ 24 a path can stay chaotic for a long time before it settles on a
 * fixed point: at ρ = 23 it takes about 1,000 time units. So the long-run
 * numbers start after 2,000.
 */
const BURN_IN = 2000
const WINDOW = 2000
const SAMPLE_EVERY = 0.05

/** The first stretch of the path at `rho` from the shared start, as (x, z) pairs. */
export function shownPath(start: Triple, rho: number): [number, number][] {
  return trajectory(start, rho, {
    dt: DT,
    steps: Math.round(SHOWN.duration / DT),
    every: SHOWN.every,
  }).map(([x, , z]) => [x, z])
}

interface LongRun {
  spectrum: Triple
  xs: number[]
}

function longRun(start: Triple, rho: number): LongRun {
  const settled = finalState(start, rho, DT, Math.round(BURN_IN / DT))
  return {
    spectrum: lyapunovSpectrum(settled, rho, { dt: DT, duration: WINDOW }),
    xs: trajectory(settled, rho, {
      dt: DT,
      steps: Math.round(WINDOW / DT),
      every: Math.round(SAMPLE_EVERY / DT),
    }).map(p => p[0]),
  }
}

interface StructureStop {
  rho: number
  spectrum: Triple
  /** The long-run histogram of x over X_BINS. */
  density: number[]
  /** W₁ between this ρ's long-run x and the classic ρ = 28's, in standard deviations of the latter. */
  distance: number
}

export interface StructureData {
  /** W₁ between two long runs at ρ = 28 from different starts: the sampling floor. */
  floor: number
  stops: StructureStop[]
}

/** Everything the Structure figure draws from long runs, for every stop of its slider. */
export function structureData({ rhos = RHOS }: { rhos?: readonly number[] } = {}): StructureData {
  const start = attractorStart()
  const classicRun = longRun(start, RHO)
  const classic = classicRun.xs
  const mean = classic.reduce((sum, x) => sum + x, 0) / classic.length
  const sd = Math.sqrt(classic.reduce((sum, x) => sum + (x - mean) ** 2, 0) / classic.length)
  const other = longRun(attractorStart([-3, 2, 30]), RHO).xs
  return {
    floor: Number((sampleDistance(other, classic) / sd).toFixed(4)),
    stops: rhos.map((rho) => {
      const run = rho === RHO
        ? classicRun
        : longRun(start, rho)
      return {
        rho,
        spectrum: rounded(run.spectrum, 4) as Triple,
        density: rounded(densities(run.xs, X_BINS), 5),
        distance: Number((sampleDistance(run.xs, classic) / sd).toFixed(4)),
      }
    }),
  }
}
