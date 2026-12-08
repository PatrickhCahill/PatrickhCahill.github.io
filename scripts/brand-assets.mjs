// @env node
// Regenerates the app icons and the link-preview image from public/favicon.svg
// and cv.json (name, role, research areas, photo and palette). Run it again
// after changing any of those: pnpm brand-assets
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = fileURLToPath(new URL('..', import.meta.url))
const publicDir = join(root, 'public')
const require = createRequire(import.meta.url)
const cv = JSON.parse(readFileSync(join(root, 'cv.json'), 'utf8'))
const mark = readFileSync(join(publicDir, 'favicon.svg'), 'utf8')

const MIME = {
  '.avif': 'image/avif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

function dataUrl(file) {
  return `data:${MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'};base64,${readFileSync(file).toString('base64')}`
}

function font(pkg, file) {
  return dataUrl(join(dirname(require.resolve(pkg)), 'files', file))
}

function escape(value) {
  return String(value).replace(/[&<>"]/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
  })[character])
}

/** Reads the palette for basics.theme from the stylesheet so the card matches the site. */
function palette() {
  const css = readFileSync(join(root, 'src/styles/foundations/foundation.css'), 'utf8')
  const block = selector => css.match(new RegExp(`${selector.replace(/[[\]"]/g, '\\$&')}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
  const token = (source, name) => source.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]?.trim()
  const base = block(':root')
  const theme = block(`:root[data-theme="${cv.basics.theme ?? 'red'}"]`)
  return {
    bg: token(theme, 'bg') ?? token(base, 'bg') ?? '#f2eadb',
    fg: token(theme, 'fg') ?? token(base, 'fg') ?? '#121110',
    accent: token(theme, 'accent') ?? token(base, 'accent') ?? '#f03a17',
  }
}

function photoSource() {
  const image = cv.basics.image
  if (!image)
    return undefined
  if (/^https?:\/\//i.test(image))
    return image
  return dataUrl(join(publicDir, image.replace(/^\/+/, '')))
}

function shareCard() {
  const { bg, fg, accent } = palette()
  const name = cv.hero.nameLines?.length
    ? cv.hero.nameLines
    : [cv.basics.name]
  const role = cv.hero.role || cv.basics.label
  const tags = (cv.hero.marquee ?? []).slice(0, 3).join(' / ')
  const host = new URL(cv.site.url).host
  const photo = photoSource()
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Anton; src: url(${font('@fontsource/anton', 'anton-latin-400-normal.woff2')}); }
@font-face { font-family: Serif; font-style: italic; src: url(${font('@fontsource/instrument-serif', 'instrument-serif-latin-400-italic.woff2')}); }
@font-face { font-family: Mono; src: url(${font('@fontsource-variable/jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2')}); }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; background: ${bg}; color: ${fg}; font-family: Mono, monospace; position: relative; }
.plane { position: absolute; inset: 0 0 0 auto; width: 560px; background: ${accent}; clip-path: polygon(52% 0, 100% 0, 100% 100%, 0 100%); }
header { position: absolute; left: 56px; right: 56px; top: 44px; display: flex; align-items: center; gap: 18px; padding-bottom: 22px; border-bottom: 2px solid ${fg}; font-size: 18px; letter-spacing: .12em; text-transform: uppercase; }
header svg { width: 52px; height: 52px; display: block; }
h1 { position: absolute; left: 52px; top: 150px; font-family: Anton; font-weight: 400; font-size: 128px; line-height: .94; letter-spacing: .02em; text-transform: uppercase; }
.role { position: absolute; left: 56px; top: 420px; max-width: 600px; font-family: Serif; font-style: italic; font-size: 40px; line-height: 1.1; }
.tags { position: absolute; left: 56px; bottom: 42px; font-size: 17px; letter-spacing: .08em; text-transform: uppercase; }
figure { position: absolute; right: 96px; top: 136px; width: 290px; height: 362px; border: 6px solid ${fg}; background: ${bg}; box-shadow: 14px 14px 0 ${fg}; rotate: -3deg; }
figure img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style></head><body>
<div class="plane"></div>
<header>${mark}<span>${escape(host)}</span></header>
<h1>${name.map(escape).join('<br>')}</h1>
<p class="role">${escape(role)}</p>
${tags
  ? `<p class="tags">${escape(tags)}</p>`
  : ''}
${photo
  ? `<figure><img src="${photo}" alt=""></figure>`
  : ''}
</body></html>`
}

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const [file, size] of [
    ['apple-touch-icon.png', 180],
  ]) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<style>* { margin: 0 } svg { display: block; width: 100vw; height: 100vh }</style>${mark}`)
    writeFileSync(join(publicDir, file), await page.screenshot())
    console.log(`public/${file} (${size}×${size})`)
  }
  await page.setViewportSize({ width: 1200, height: 630 })
  await page.setContent(shareCard(), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  writeFileSync(join(publicDir, 'og.png'), await page.screenshot())
  console.log('public/og.png (1200×630)')
}
catch (error) {
  console.error(error instanceof Error
    ? error.message
    : String(error))
  process.exitCode = 1
}
finally {
  await browser.close()
}
