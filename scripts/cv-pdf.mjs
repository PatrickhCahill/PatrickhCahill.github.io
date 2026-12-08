// @env node
// Renders the built site's print view to dist/cv.pdf, and copies it to
// public/cv.pdf (gitignored) so `pnpm dev` serves it too.
// Run after `pnpm run build`; the Pages workflow does this on every deploy.
import { copyFile, readFile, stat } from 'node:fs/promises'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'astro'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = new URL('../dist/cv.pdf', import.meta.url)
const devCopy = new URL('../public/cv.pdf', import.meta.url)
const port = 4330

const cv = JSON.parse(await readFile(new URL('../cv.json', import.meta.url), 'utf8'))
const base = `/${(cv.site?.base ?? '/').replace(/^\/|\/$/g, '')}/`.replace('//', '/')

const server = await preview({
  root,
  logLevel: 'warn',
  server: { port, host: '127.0.0.1' },
})
const browser = await chromium.launch()

try {
  const page = await browser.newPage()
  await page.emulateMedia({ media: 'print', colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto(`http://127.0.0.1:${port}${base}`, { waitUntil: 'networkidle' })
  await page.evaluate(async () => {
    await document.fonts.ready
    // Run the site's own print hooks: close dialogs and drop dark mode.
    window.dispatchEvent(new Event('beforeprint'))
  })
  await page.pdf({
    path: fileURLToPath(output),
    preferCSSPageSize: true,
    printBackground: true,
  })
  await copyFile(output, devCopy)
  const { size } = await stat(output)
  console.log(`Wrote dist/cv.pdf and public/cv.pdf (${Math.round(size / 1024)} KB).`)
}
catch (error) {
  console.error(error)
  process.exitCode = 1
}
finally {
  await browser.close()
  await server.stop()
}
