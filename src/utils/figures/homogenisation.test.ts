import { describe, expect, it } from 'vitest'
import data from '../../data/figures/change.json' with { type: 'json' }
import { seededGaussian } from '../seed'
import { distanceFromNormal, EPSILONS, fastSlow, limitCovariance, normalCdf, ouPath, SHOWN, Z_BINS } from './homogenisation'
import { attractorStart } from './lorenz'

describe('homogenisation helpers', () => {
  it('gives the standard normal CDF', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6)
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3)
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3)
  })

  it('puts normal samples near zero distance from the normal, and wider ones far from it', () => {
    const normal = seededGaussian(3)
    const samples = Array.from({ length: 20_000 }, () => normal())
    expect(distanceFromNormal(samples, 1)).toBeLessThan(0.02)
    expect(distanceFromNormal(samples.map(x => 2 * x), 1)).toBeGreaterThan(0.6)
  })

  it('steps the OU process to its stationary variance Σ/2', () => {
    const path = ouPath(0.3, 0, { duration: 20_000, sampleEvery: 0.5, seed: 5 })
    const variance = path.reduce((sum, x) => sum + x * x, 0) / path.length
    expect(variance).toBeCloseTo(0.15, 1)
  })

  it('estimates a positive Σ from the fast system alone', () => {
    const [s1, s2] = limitCovariance(attractorStart(), { window: 20, windows: 60 })
    expect(s1).toBeGreaterThan(0.05)
    expect(s2).toBeGreaterThan(0)
  })

  it('starts the slow variable where asked and repeats itself exactly', () => {
    const run = () => fastSlow(0.5, [1, 2], attractorStart(), { duration: 1, sampleEvery: 0.1 })
    expect(run().x1[0]).toBe(1)
    expect(run().x2[0]).toBe(2)
    expect(run()).toEqual(run())
  })
})

describe('the stored Change data', () => {
  it('has a stop for every ε, each with a full path and histogram', () => {
    expect(data.stops.map(stop => stop.epsilon)).toEqual(EPSILONS)
    for (const stop of data.stops) {
      expect(stop.path).toHaveLength(Math.round(SHOWN.duration / SHOWN.sampleEvery) + 1)
      expect(stop.density).toHaveLength(Z_BINS.count)
    }
    expect(data.limitPath).toHaveLength(data.stops[0]!.path.length)
  })

  it('shows the distance from the limit falling toward the noise floor', () => {
    const distances = data.stops.map(stop => stop.distance)
    expect(distances[0]!).toBeGreaterThan(5 * data.floor)
    expect(distances.at(-1)!).toBeLessThan(2 * data.floor)
  })
})
