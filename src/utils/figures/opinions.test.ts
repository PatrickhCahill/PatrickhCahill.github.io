import { describe, expect, it } from 'vitest'
import data from '../../data/figures/interaction.json' with { type: 'json' }
import { seededRandom } from '../seed'
import { NOISE, PAPER, runOpinions, settledOrder, voterForces, voterForcesDirect } from './opinions'

const SMALL = {
  voters: 120,
  duration: 20,
  dt: 0.05,
  recordEvery: 1,
  traced: 5,
}

describe('the voter–party model', () => {
  it('finds the same voter forces by prefix sums as by summing every pair', () => {
    const random = seededRandom(9)
    const values = Array.from({ length: 300 }, () => random()).sort((a, b) => a - b)
    const fast = new Float64Array(values.length)
    voterForces(Float64Array.from(values), PAPER.rVV, fast)
    voterForcesDirect(values, PAPER.rVV).forEach((force, i) => expect(fast[i]).toBeCloseTo(force, 12))
  })

  it('gives Q close to 2R − R² for voters spread evenly', () => {
    const even = Float64Array.from({ length: 2000 }, (_, i) => (i + 0.5) / 2000)
    const q = voterForces(even, PAPER.rVV, new Float64Array(even.length))
    expect(q).toBeCloseTo(2 * PAPER.rVV - PAPER.rVV ** 2, 2)
  })

  it('repeats itself for a seed and keeps every opinion in [0, 1]', () => {
    const run = () => runOpinions({
      ...SMALL,
      sigma: 0.08,
      seed: 4,
      parties: [0.3, 0.7],
    })
    const a = run()
    expect(a).toEqual(run())
    for (const path of [
      ...a.voters,
      ...a.parties,
    ])
      expect(path.every(v => v >= 0 && v <= 1)).toBe(true)
    expect(a.voters[0]).toHaveLength(SMALL.duration / SMALL.recordEvery + 1)
  })

  it('settles voters into a few clusters, about 1/(2R) of them, with no noise', () => {
    const run = runOpinions({
      ...SMALL,
      duration: 60,
      sigma: 0,
      seed: 2,
      parties: [],
      traced: SMALL.voters,
    })
    const final = run.voters.map(path => path.at(-1)!).sort((a, b) => a - b)
    const clusters = 1 + final.slice(1).filter((v, i) => v - final[i]! > 0.05).length
    expect(clusters).toBeGreaterThanOrEqual(2)
    expect(clusters).toBeLessThanOrEqual(4)
  })

  it('spreads voters evenly under heavy noise, so Q settles near 2R − R²', () => {
    const q = settledOrder(runOpinions({
      ...SMALL,
      duration: 60,
      sigma: 0.3,
      seed: 2,
      parties: [],
    }))
    expect(q).toBeCloseTo(2 * PAPER.rVV - PAPER.rVV ** 2, 1)
  })
})

describe('the stored Interaction data', () => {
  it('has a row for every noise level', () => {
    expect(data.sweep.map(row => row.sigma)).toEqual(NOISE.sigmas)
  })

  it('keeps voters with parties clustered at the starting noise, where voters alone have spread', () => {
    const row = data.sweep.find(r => r.sigma === NOISE.initial)!
    expect(row.parties - row.alone).toBeGreaterThan(0.2)
  })
})
