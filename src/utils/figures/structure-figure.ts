import type { Box, Copy, FigureView, Point } from './kit'
import type { StructureData } from './lorenz'
import { scaleLinear } from 'd3-scale'
import data from '../../data/figures/structure.json' with { type: 'json' }
import { fill, formatNumber, histogramBars, histogramOutline, pathThrough, xRange, yRange } from './kit'
import { attractorStart, RHO, shownPath, trajectory, X_BINS } from './lorenz'

/**
 * Geometry for the Structure figure: Lorenz-63 with σ and β fixed and ρ on the
 * slider. Each ρ's path is drawn over the classic ρ = 28 attractor, its
 * long-run histogram of x over ρ = 28's, and its top Lyapunov exponent on the
 * curve of λ₁ against ρ.
 */

export const STRUCTURE = data as StructureData

/** Start at the classic ρ = 28. */
export const INITIAL_INDEX = STRUCTURE.stops.findIndex(stop => stop.rho === RHO)

const CLASSIC = STRUCTURE.stops[INITIAL_INDEX]!

export const BOXES = {
  attractor: {
    width: 320,
    height: 292,
    top: 6,
    right: 8,
    bottom: 22,
    left: 24,
  },
  histogram: {
    width: 320,
    height: 118,
    top: 6,
    right: 8,
    bottom: 22,
    left: 8,
  },
  lyapunov: {
    width: 320,
    height: 150,
    top: 8,
    right: 12,
    bottom: 22,
    left: 30,
  },
} satisfies Record<string, Box>

const Z_DOMAIN = [0, 70] as const
const LAMBDA_DOMAIN = [-1.4, 1.3] as const
/** The classic attractor drawn behind each path, in time units. */
const BACKDROP = 30

/** Whether the long run at a stop is chaotic. */
function isChaotic(stop: StructureData['stops'][number]): boolean {
  return stop.spectrum[0] > 0.1
}

/**
 * The histogram's height fits the chaotic stops. Where a path settles on a
 * fixed point its histogram is a single spike, which runs off the top.
 */
const densityTop = Math.max(...STRUCTURE.stops
  .filter(isChaotic)
  .flatMap(stop => stop.density)) * 1.1

export const scales = {
  x: scaleLinear(X_BINS.domain, xRange(BOXES.attractor)),
  z: scaleLinear(Z_DOMAIN, yRange(BOXES.attractor)),
  histogramX: scaleLinear(X_BINS.domain, xRange(BOXES.histogram)),
  density: scaleLinear([0, densityTop], yRange(BOXES.histogram)).clamp(true),
  rho: scaleLinear([0, STRUCTURE.stops.at(-1)!.rho], xRange(BOXES.lyapunov)),
  lambda: scaleLinear(LAMBDA_DOMAIN, yRange(BOXES.lyapunov)),
}

export const X_TICKS = [-20, -10, 0, 10, 20]
export const Z_TICKS = [20, 40, 60]
export const RHO_TICKS = [0, 10, 20, 30, 40]
export const LAMBDA_TICKS = [-1, 0, 1]

const start = attractorStart()

/** The curve of λ₁ against ρ, broken where the long run jumps between a fixed point and chaos. */
function lambdaCurve(): string {
  const pieces: Point[][] = []
  STRUCTURE.stops.forEach((stop, i) => {
    if (i === 0 || isChaotic(stop) !== isChaotic(STRUCTURE.stops[i - 1]!))
      pieces.push([])
    pieces.at(-1)!.push([
      scales.rho(stop.rho),
      scales.lambda(stop.spectrum[0]),
    ])
  })
  return pieces.map(piece => pathThrough(piece)).join('')
}

function inAttractor([x, z]: [number, number]): Point {
  return [
    scales.x(x),
    scales.z(z),
  ]
}

/** The parts that stay put whatever the slider says. */
export function structureStatics() {
  const backdrop = trajectory(start, RHO, { dt: 0.01, steps: BACKDROP * 100, every: 4 })
  return {
    backdrop: pathThrough(backdrop.map(([x, , z]) => inAttractor([x, z])), 0),
    classicBars: histogramBars(CLASSIC.density, X_BINS, scales.histogramX, scales.density),
    curve: lambdaCurve(),
    zero: scales.lambda(0),
    classic: {
      rho: RHO,
      lambda: formatNumber(CLASSIC.spectrum[0], 2),
    },
  }
}

/** What the figure shows at the slider's `index`-th stop. */
export function structureView(index: number, copy: Copy): FigureView {
  const stop = STRUCTURE.stops[index]!
  const rho = String(stop.rho)
  const x = scales.rho(stop.rho)
  const values = {
    rho,
    lambda: formatNumber(stop.spectrum[0], 2),
    distance: formatNumber(stop.distance, 2),
    classic: RHO,
  }
  return {
    attrs: {
      model: {
        d: pathThrough(shownPath(start, stop.rho).map(inAttractor)),
      },
      outline: {
        d: histogramOutline(stop.density, X_BINS, scales.histogramX, scales.density),
      },
      guide: { x1: x, x2: x },
      marker: {
        cx: x,
        cy: scales.lambda(stop.spectrum[0]),
      },
    },
    bars: {},
    text: {
      value: `ρ = ${rho}`,
      legend: fill(copy('structure.model'), values),
      readout: fill(copy(stop.rho === RHO
        ? 'structure.readoutClassic'
        : 'structure.readout'), values),
    },
    spoken: fill(copy('structure.spoken'), values),
  }
}
