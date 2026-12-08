import type { Box, Copy, FigureView, Point } from './kit'
import type { InteractionData } from './opinions'
import { scaleLinear } from 'd3-scale'
import data from '../../data/figures/interaction.json' with { type: 'json' }
import { fill, formatNumber, histogramBars, histogramOutline, pathThrough, stackedBands, unpackUnit, xRange, yRange } from './kit'
import { DISPLAY, NOISE, OPINION_BINS } from './opinions'

/**
 * Geometry for the Interaction figure: voters alone and voters with two
 * parties at the same noise, where their opinions settle, and how clustered
 * they stay as the noise grows.
 */

export const INTERACTION = data as InteractionData

export const BOXES = {
  runs: {
    width: 320,
    height: 292,
    top: 6,
    right: 8,
    bottom: 22,
    left: 30,
  },
  settled: {
    width: 320,
    height: 118,
    top: 6,
    right: 8,
    bottom: 22,
    left: 8,
  },
  order: {
    width: 320,
    height: 150,
    top: 8,
    right: 12,
    bottom: 22,
    left: 36,
  },
} satisfies Record<string, Box>

/** The two stacked runs, 18 apart. */
const BANDS = stackedBands(BOXES.runs, 18)
const Q_DOMAIN = [0.2, 1.05] as const

export const scales = {
  time: scaleLinear([0, DISPLAY.duration], xRange(BOXES.runs)),
  alone: scaleLinear([0, 1], BANDS[0]),
  parties: scaleLinear([0, 1], BANDS[1]),
  opinion: scaleLinear([0, 1], xRange(BOXES.settled)),
  sigma: scaleLinear([
    NOISE.sigmas[0]!,
    NOISE.sigmas.at(-1)!,
  ], xRange(BOXES.order)),
  q: scaleLinear(Q_DOMAIN, yRange(BOXES.order)),
}

export const TIME_TICKS = [0, 50, 100, 150, 200]
export const OPINION_TICKS = [0, 0.5, 1]
export const SIGMA_TICKS = [0.02, 0.06, 0.1, 0.14]
export const Q_TICKS = [0.4, 0.7, 1]

/** Where the slider starts: the noise at which the two settings differ most plainly. */
export const INITIAL_INDEX = NOISE.sigmas.indexOf(NOISE.initial)

/** The parts that stay put whatever the slider says. */
export function interactionStatics() {
  const curve = (key: 'alone' | 'parties') => pathThrough(INTERACTION.sweep.map(row => [
    scales.sigma(row.sigma),
    scales.q(row[key]),
  ]))
  const label = INTERACTION.sweep[2]!
  return {
    bands: BANDS,
    alone: curve('alone'),
    parties: curve('parties'),
    /** Where each curve's name sits: beside the curves at low noise, where they are far apart. */
    labels: {
      alone: { x: scales.sigma(label.sigma) + 4, y: scales.q(label.alone) + 12 },
      parties: { x: scales.sigma(label.sigma) + 4, y: scales.q(label.parties) - 6 },
    },
  }
}

/** Paths over time; thin voter paths are drawn to whole units. */
function traces(paths: number[][], y: (value: number) => number, digits: 0 | 1): string {
  return paths.map(values => pathThrough(values.map((value, i): Point => [
    scales.time(i * DISPLAY.traceEvery),
    y(value),
  ]), digits)).join('')
}

function settledView([alone, parties]: [number[], number[]]) {
  const y = scaleLinear([0, Math.max(...alone, ...parties) * 1.1], yRange(BOXES.settled))
  return {
    bars: histogramBars(alone, OPINION_BINS, scales.opinion, y),
    outline: histogramOutline(parties, OPINION_BINS, scales.opinion, y),
  }
}

/** Points in each drawn path. */
const POINTS = DISPLAY.duration / DISPLAY.traceEvery + 1

/** A stop's packed paths, cut back into the voters alone, the voters with parties and the parties. */
function unpackPaths(packed: string) {
  const values = unpackUnit(packed)
  const take = (from: number, count: number) => Array.from({ length: count }, (_, i) => values.slice((from + i) * POINTS, (from + i + 1) * POINTS))
  return {
    alone: take(0, DISPLAY.traced),
    withParties: take(DISPLAY.traced, DISPLAY.traced),
    parties: take(2 * DISPLAY.traced, DISPLAY.parties.length),
  }
}

/** What the figure shows at the slider's `index`-th stop. */
export function interactionView(index: number, copy: Copy): FigureView {
  const row = INTERACTION.sweep[index]!
  const paths = unpackPaths(row.paths)
  const settled = settledView(row.settled)
  const x = scales.sigma(row.sigma)
  const sigma = row.sigma.toFixed(2)
  return {
    attrs: {
      'voters-alone': {
        d: traces(paths.alone, scales.alone, 0),
      },
      'voters-parties': {
        d: traces(paths.withParties, scales.parties, 0),
      },
      'parties': {
        d: traces(paths.parties, scales.parties, 1),
      },
      'settled-parties': { d: settled.outline },
      'marker-alone': {
        cx: x,
        cy: scales.q(row.alone),
      },
      'marker-parties': {
        cx: x,
        cy: scales.q(row.parties),
      },
      'guide': { x1: x, x2: x },
    },
    bars: { 'settled-alone': settled.bars },
    text: {
      value: `σ = ${sigma}`,
      readout: fill(copy('interaction.readout'), {
        sigma,
        alone: formatNumber(row.alone, 2),
        parties: formatNumber(row.parties, 2),
      }),
    },
    spoken: fill(copy('interaction.spoken'), { sigma }),
  }
}
