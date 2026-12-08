import type { ScaleLinear } from 'd3-scale'
import { curveStepAfter, line } from 'd3-shape'

/**
 * Shared pieces of the Questions figures: panel geometry, paths, histograms and
 * copy with placeholders. The build draws each figure's first state with these,
 * and the browser redraws it with the same functions.
 */

export type Point = [number, number]

export interface Box {
  width: number
  height: number
  top: number
  right: number
  bottom: number
  left: number
}

export interface Bar {
  x: number
  y: number
  width: number
  height: number
}

/** A histogram's range and number of bins. */
export interface Bins {
  domain: readonly [number, number]
  count: number
}

export function xRange(box: Box): [number, number] {
  return [box.left, box.width - box.right]
}

export function yRange(box: Box): [number, number] {
  return [box.height - box.bottom, box.top]
}

/** The vertical ranges of two panels stacked in one box, `gap` apart: upper, then lower. */
export function stackedBands({ height, top, bottom }: Box, gap: number): [[number, number], [number, number]] {
  const size = (height - top - bottom - gap) / 2
  const lower = top + size + gap
  return [
    [top + size, top],
    [lower + size, lower],
  ]
}

/** Path writers to whole units, for faint or thin lines, and to tenths. */
const toPath = [
  line<Point>().digits(0),
  line<Point>().digits(1),
] as const
const toSteps = line<Point>().curve(curveStepAfter).digits(1)

export function pathThrough(points: Point[], digits: 0 | 1 = 1): string {
  return toPath[digits](points) ?? ''
}

/** Each value's share of the samples per unit length, bin by bin. Values outside the range count in the end bins. */
export function densities(values: readonly number[], { domain: [from, to], count }: Bins): number[] {
  const width = (to - from) / count
  const counts = Array.from<number>({ length: count }).fill(0)
  for (const value of values) {
    const index = Math.min(count - 1, Math.max(0, Math.floor((value - from) / width)))
    counts[index]!++
  }
  return counts.map(n => n / (values.length * width))
}

function binEdge({ domain: [from, to], count }: Bins, index: number): number {
  return from + (to - from) * index / count
}

/** A histogram as bars, a pixel apart. */
export function histogramBars(density: readonly number[], bins: Bins, x: ScaleLinear<number, number>, y: ScaleLinear<number, number>): Bar[] {
  return density.map((value, i) => ({
    x: x(binEdge(bins, i)) + 0.5,
    y: y(value),
    width: Math.max(0, x(binEdge(bins, i + 1)) - x(binEdge(bins, i)) - 1),
    height: y(0) - y(value),
  }))
}

/** A histogram as a stepped outline across the tops of its bins. */
export function histogramOutline(density: readonly number[], bins: Bins, x: ScaleLinear<number, number>, y: ScaleLinear<number, number>): string {
  const points: Point[] = density.map((value, i) => [
    x(binEdge(bins, i)),
    y(value),
  ])
  points.push([
    x(binEdge(bins, density.length)),
    points.at(-1)![1],
  ])
  return toSteps(points) ?? ''
}

/**
 * The Wasserstein-1 distance between two samples' distributions: the mean gap
 * between matching quantiles.
 */
export function sampleDistance(u: readonly number[], v: readonly number[]): number {
  const a = [...u].sort((p, q) => p - q)
  const b = [...v].sort((p, q) => p - q)
  const n = Math.max(a.length, b.length)
  let sum = 0
  for (let i = 0; i < n; i++)
    sum += Math.abs(a[Math.floor(i * a.length / n)]! - b[Math.floor(i * b.length / n)]!)
  return sum / n
}

/** Round every number to `digits` decimals, to keep the stored data small. */
export function rounded(values: readonly number[], digits: number): number[] {
  return values.map(value => Number(value.toFixed(digits)))
}

/** Fill `{name}` placeholders in a line of copy. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values[name] ?? placeholder))
}

/** Looks up a line of copy: `text` on the server, `uiText` in the browser. */
export type Copy = (key: string) => string

/**
 * Everything about a figure that changes with its slider. The build renders
 * the first stop from this; the browser applies later ones to the same parts.
 */
export interface FigureView {
  /** Attributes of each named part. */
  attrs: Record<string, Record<string, string | number>>
  /** The bars of each named histogram, in order. */
  bars: Record<string, Bar[]>
  /** The text of each named part, such as the slider's value and the readout. */
  text: Record<string, string>
  /** What a screen reader says for the slider's value. */
  spoken: string
}

/** Tick values from `from` to `to` in steps of `step`, free of rounding noise. */
export function ticks(from: number, to: number, step: number): number[] {
  const count = Math.round((to - from) / step)
  return Array.from({ length: count + 1 }, (_, i) => Number((from + i * step).toFixed(10)))
}

/** A number as the figures print it: a true minus sign and fixed decimals. */
export function formatNumber(value: number, digits: number): string {
  const text = Math.abs(value).toFixed(digits)
  return value < 0 && Number(text) !== 0
    ? `−${text}`
    : text
}

/** Values in [0, 1] packed one byte each, as base64: fine enough for lines drawn to the nearest pixel. */
export function packUnit(values: readonly number[]): string {
  return btoa(String.fromCharCode(...values.map(value => Math.round(Math.min(1, Math.max(0, value)) * 255))))
}

export function unpackUnit(packed: string): number[] {
  return Array.from(atob(packed), character => character.charCodeAt(0) / 255)
}
