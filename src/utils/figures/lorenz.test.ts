import { describe, expect, it } from 'vitest'
import data from '../../data/figures/structure.json' with { type: 'json' }
import { attractorStart, BETA, field, jacobian, lyapunovSpectrum, RHO, RHOS, shownPath, SIGMA, trajectory, X_BINS } from './lorenz'

const TRACE = -(SIGMA + 1 + BETA)

describe('lorenz-63 with ρ free', () => {
  it('rests at its fixed points (±√(β(ρ − 1)), ±√(β(ρ − 1)), ρ − 1)', () => {
    for (const rho of [5, RHO]) {
      const c = Math.sqrt(BETA * (rho - 1))
      const out = new Float64Array(3)
      field(out, c, c, rho - 1, rho)
      expect(Math.hypot(...out)).toBeLessThan(1e-12)
    }
  })

  it('has the Jacobian of its field, by finite differences', () => {
    const point = [3, -2, 25] as const
    const j = jacobian(...point, 17)
    const h = 1e-6
    for (let col = 0; col < 3; col++) {
      const up = new Float64Array(3)
      const down = new Float64Array(3)
      const shifted = (sign: number) => point.map((p, i) => i === col
        ? p + sign * h
        : p) as [number, number, number]
      field(up, ...shifted(1), 17)
      field(down, ...shifted(-1), 17)
      for (let row = 0; row < 3; row++)
        expect(j[row * 3 + col]).toBeCloseTo((up[row]! - down[row]!) / (2 * h), 4)
    }
  })

  it('agrees with half-size steps over a short run, as fourth-order accuracy should', () => {
    const start = attractorStart()
    const coarse = trajectory(start, RHO, { dt: 0.01, steps: 100 }).at(-1)!
    const fine = trajectory(start, RHO, { dt: 0.005, steps: 200 }).at(-1)!
    expect(Math.hypot(coarse[0] - fine[0], coarse[1] - fine[1], coarse[2] - fine[2])).toBeLessThan(1e-4)
  })

  it('draws a path inside the figure’s axes for every ρ on the slider', () => {
    for (const rho of [0, 23, 40]) {
      for (const [x, z] of shownPath(attractorStart(), rho)) {
        expect(Math.abs(x)).toBeLessThan(X_BINS.domain[1])
        expect(z).toBeGreaterThan(0)
        expect(z).toBeLessThan(70)
      }
    }
  })
})

describe('the Lyapunov spectrum', () => {
  it('is near the classic attractor’s known (0.906, 0, −14.57)', () => {
    const [l1, l2, l3] = lyapunovSpectrum(attractorStart(), RHO, { dt: 0.01, duration: 200 })
    expect(l1).toBeGreaterThan(0.84)
    expect(l1).toBeLessThan(0.97)
    expect(Math.abs(l2)).toBeLessThan(0.05)
    expect(l3).toBeCloseTo(-14.57, 0)
  })

  it('is the origin’s eigenvalues when ρ < 1, where every path decays to rest', () => {
    const rho = 0.5
    const root = Math.sqrt((SIGMA - 1) ** 2 + 4 * SIGMA * rho)
    const rested = trajectory(attractorStart(), rho, { dt: 0.01, steps: 50_000 }).at(-1)!
    const spectrum = lyapunovSpectrum(rested, rho, { dt: 0.01, duration: 200 })
    expect(spectrum[0]).toBeCloseTo((-(SIGMA + 1) + root) / 2, 2)
    expect(spectrum[1]).toBeCloseTo(-BETA, 2)
    expect(spectrum[2]).toBeCloseTo((-(SIGMA + 1) - root) / 2, 2)
  })

  it('sums to the divergence −(σ + 1 + β) for any ρ', () => {
    for (const rho of [5, 20, 35])
      expect(lyapunovSpectrum(attractorStart(), rho, { dt: 0.005, duration: 40 }).reduce((a, b) => a + b)).toBeCloseTo(TRACE, 2)
  })
})

describe('the stored Structure data', () => {
  it('has a stop for every ρ, each with a full histogram and spectrum', () => {
    expect(data.stops.map(stop => stop.rho)).toEqual(RHOS)
    for (const stop of data.stops) {
      expect(stop.density).toHaveLength(X_BINS.count)
      expect(stop.spectrum).toHaveLength(3)
    }
  })

  it('jumps from a fixed point to chaos as ρ passes about 24', () => {
    const at = (rho: number) => data.stops.find(stop => stop.rho === rho)!
    expect(at(23.5).spectrum[0]).toBeLessThan(0)
    expect(at(23.5).distance).toBeGreaterThan(1)
    expect(at(24).spectrum[0]).toBeGreaterThan(0.7)
    expect(at(24).distance).toBeLessThan(0.1)
    expect(at(RHO).distance).toBe(0)
  })
})
