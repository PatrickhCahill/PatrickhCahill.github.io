// @env node
/**
 * Runs the numerics behind the Questions figures and writes what they draw to
 * src/data/figures/*.json. Run `pnpm figures` after changing anything in
 * src/utils/figures, or `pnpm figures change` for one figure. The longest
 * runs take about a minute.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import process from 'node:process'
import { changeData } from '../src/utils/figures/homogenisation.ts'
import { structureData } from '../src/utils/figures/lorenz.ts'
import { interactionData } from '../src/utils/figures/opinions.ts'

const builders = {
  change: () => {
    const data = changeData()
    console.log(`  Σ₁₁ = ${data.sigma}, noise floor W₁ = ${data.floor}`)
    for (const stop of data.stops)
      console.log(`  ε = ${stop.epsilon}: W₁ = ${stop.distance}`)
    return data
  },
  structure: () => {
    const data = structureData()
    console.log(`  sampling floor W₁ = ${data.floor} sd`)
    for (const stop of data.stops) {
      const sum = stop.spectrum.reduce((a, b) => a + b)
      console.log(`  ρ = ${stop.rho}: λ = ${stop.spectrum.join(', ')} (sum ${sum.toFixed(3)}), W₁(x) = ${stop.distance} sd`)
    }
    return data
  },
  interaction: () => {
    const data = interactionData()
    for (const row of data.sweep)
      console.log(`  σ = ${row.sigma.toFixed(2)}: Q alone ${row.alone}, with parties ${row.parties}`)
    return data
  },
}

const wanted = process.argv.slice(2)
const folder = new URL('../src/data/figures/', import.meta.url)
await mkdir(folder, { recursive: true })

for (const [name, build] of Object.entries(builders)) {
  if (wanted.length > 0 && !wanted.includes(name))
    continue
  const started = performance.now()
  console.log(`${name}:`)
  const data = build()
  await writeFile(new URL(`${name}.json`, folder), `${JSON.stringify(data)}\n`)
  console.log(`  wrote src/data/figures/${name}.json in ${((performance.now() - started) / 1000).toFixed(1)} s`)
}
