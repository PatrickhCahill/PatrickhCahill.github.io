import type { ChangeData } from './homogenisation'
import type { Box, Copy, FigureView, Point } from './kit'
import { scaleLinear, scaleLog } from 'd3-scale'
import data from '../../data/figures/change.json' with { type: 'json' }
import { SHOWN, Z_BINS } from './homogenisation'
import { fill, formatNumber, histogramBars, pathThrough, stackedBands, xRange, yRange } from './kit'

/**
 * Geometry for the Change figure: the slow variable driven by Lorenz-63 beside
 * its OU limit, the long-run histogram against the limit's Gaussian, and the
 * distance between the two as ε shrinks.
 */

export const CHANGE = data as ChangeData

/** Start at ε = 1, where the slow variable is furthest from its limit. */
export const INITIAL_INDEX = 0

export const BOXES = {
  paths: {
    width: 320,
    height: 292,
    top: 6,
    right: 8,
    bottom: 22,
    left: 30,
  },
  histogram: {
    width: 320,
    height: 132,
    top: 6,
    right: 8,
    bottom: 22,
    left: 8,
  },
  distance: {
    width: 320,
    height: 150,
    top: 8,
    right: 12,
    bottom: 22,
    left: 36,
  },
} satisfies Record<string, Box>

/** The two stacked paths, 18 apart. */
const BANDS = stackedBands(BOXES.paths, 18)
const PATH_DOMAIN = [-1.1, 1.3] as const
/** The standard normal density's peak. */
const NORMAL_PEAK = 1 / Math.sqrt(2 * Math.PI)
const DISTANCE_TOP = 0.16

const densityTop = Math.max(NORMAL_PEAK, ...CHANGE.stops.flatMap(stop => stop.density)) * 1.08

export const scales = {
  time: scaleLinear([0, SHOWN.duration], xRange(BOXES.paths)),
  driven: scaleLinear(PATH_DOMAIN, BANDS[0]),
  limit: scaleLinear(PATH_DOMAIN, BANDS[1]),
  z: scaleLinear(Z_BINS.domain, xRange(BOXES.histogram)),
  density: scaleLinear([0, densityTop], yRange(BOXES.histogram)),
  epsilon: scaleLog([1, 0.1], xRange(BOXES.distance)),
  distance: scaleLinear([0, DISTANCE_TOP], yRange(BOXES.distance)),
}

export const PATH_TICKS = [-1, 0, 1]
export const Z_TICKS = [-4, -2, 0, 2, 4]
export const EPSILON_TICKS = [1, 0.5, 0.25, 0.1]
export const DISTANCE_TICKS = [0, 0.05, 0.1, 0.15]

function series(values: readonly number[], y: (value: number) => number): string {
  return pathThrough(values.map((value, i) => [
    scales.time(i * SHOWN.sampleEvery),
    y(value),
  ]))
}

/** The parts that stay put whatever the slider says. */
export function changeStatics() {
  const gaussian: Point[] = []
  for (let z = Z_BINS.domain[0]; z <= Z_BINS.domain[1] + 1e-9; z += 0.05) {
    gaussian.push([
      scales.z(z),
      scales.density(NORMAL_PEAK * Math.exp(-z * z / 2)),
    ])
  }
  return {
    limit: series(CHANGE.limitPath, scales.limit),
    gaussian: pathThrough(gaussian),
    curve: pathThrough(CHANGE.stops.map(stop => [
      scales.epsilon(stop.epsilon),
      scales.distance(stop.distance),
    ])),
    dots: CHANGE.stops.map(stop => ({
      cx: scales.epsilon(stop.epsilon),
      cy: scales.distance(stop.distance),
    })),
    floor: scales.distance(CHANGE.floor),
    bands: BANDS,
  }
}

/** What the figure shows at the slider's `index`-th stop. */
export function changeView(index: number, copy: Copy): FigureView {
  const stop = CHANGE.stops[index]!
  const x = scales.epsilon(stop.epsilon)
  const epsilon = String(stop.epsilon)
  return {
    attrs: {
      driven: {
        d: series(stop.path, scales.driven),
      },
      marker: {
        cx: x,
        cy: scales.distance(stop.distance),
      },
      guide: { x1: x, x2: x },
    },
    bars: {
      density: histogramBars(stop.density, Z_BINS, scales.z, scales.density),
    },
    text: {
      value: `ε = ${epsilon}`,
      readout: fill(copy('change.readout'), {
        epsilon,
        distance: formatNumber(stop.distance, 3),
      }),
    },
    spoken: fill(copy('change.spoken'), { epsilon }),
  }
}
