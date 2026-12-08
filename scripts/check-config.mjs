// @env node
import { readFile } from 'node:fs/promises'
import process from 'node:process'
import { cvSchema } from '../src/data/schema.ts'
import { renderMath } from '../src/utils/math.ts'

/** Every string in the parsed config, with its path, so `$…$` maths can be typeset. */
function* strings(value, path = []) {
  if (typeof value === 'string') {
    yield [
      path.join('.'),
      value,
    ]
  }
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value))
      yield* strings(child, [...path, key])
  }
}

function mathErrors(data) {
  const errors = []
  for (const [path, value] of strings(data)) {
    try {
      renderMath(value)
    }
    catch (error) {
      errors.push(`${path}: ${error instanceof Error
        ? error.message
        : String(error)}`)
    }
  }
  return errors
}

try {
  const content = JSON.parse(await readFile(new URL('../cv.json', import.meta.url), 'utf8'))
  const result = cvSchema.safeParse(content)
  if (!result.success) {
    for (const issue of result.error.issues)
      console.error(`${issue.path.join('.') || 'cv.json'}: ${issue.message}`)
    process.exitCode = 1
  }
  else {
    const errors = mathErrors(result.data)
    for (const message of errors)
      console.error(message)
    if (errors.length > 0)
      process.exitCode = 1
    else
      console.log(`cv.json is valid: ${result.data.sections.filter(section => section.enabled).length} enabled sections, ${result.data.projects.length} projects.`)
  }
}
catch (error) {
  console.error(`Cannot read cv.json: ${error instanceof Error
    ? error.message
    : String(error)}`)
  process.exitCode = 1
}
