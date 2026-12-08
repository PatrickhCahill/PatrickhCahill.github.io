import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { goToSection, waitForScrollReady } from './scroll-helpers'

async function pointAt(page: Page, control: Locator): Promise<{ x: number, y: number }> {
  await expect(control).toBeInViewport()
  const box = await control.boundingBox()
  expect(box).not.toBeNull()
  const point = { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }
  await page.mouse.move(point.x, point.y)
  return point
}

async function assertIndicatorAligned(page: Page, link: Locator): Promise<void> {
  const indicator = page.locator('[data-dock-indicator]')
  await expect(indicator).toBeVisible()
  await expect.poll(async () => {
    const target = await link.boundingBox()
    const current = await indicator.boundingBox()
    if (!target || !current)
      return Number.POSITIVE_INFINITY
    return Math.abs(current.x - target.x) + Math.abs(current.width - target.width)
  }).toBeLessThan(4)
}

test.describe('floating navigation', () => {
  test('the index button reopens a closing menu and keeps navigation usable', async ({ page }) => {
    await page.goto('./')
    await waitForScrollReady(page)
    const trigger = page.locator('[data-index-open]')
    const dialog = page.locator('#indexDialog')
    await trigger.click()
    await expect(dialog).toHaveAttribute('data-menu-state', 'open')

    await page.keyboard.press('Escape')
    await trigger.click()
    await expect(dialog).toHaveAttribute('data-menu-state', 'open')
    await expect(dialog.getByRole('searchbox')).toHaveCount(0)
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('html')).toHaveClass(/\bindex-open\b/)

    await dialog.locator('[data-index-link][href="#publications"]').click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/#publications$/)
    await expect(page.locator('#publications')).toBeFocused()
    await expect(page.locator('#publications-title')).toBeInViewport()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('html')).not.toHaveClass(/\bindex-open\b/)

    // Cmd/Ctrl+K belongs to the browser: it no longer opens the index.
    await page.keyboard.press('ControlOrMeta+k')
    await expect(dialog).toBeHidden()
  })

  test('the small-screen section index remains clickable without JavaScript', async ({ browser, baseURL, isMobile }) => {
    test.skip(isMobile, 'One native fallback check covers the shared markup')
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    await page.goto(baseURL!)
    await page.locator('.topbar__fallback a[href="#publications"]').click()
    await expect(page).toHaveURL(/#publications$/)
    await expect(page.locator('#publications-title')).toBeInViewport()
    await context.close()
  })

  test('floating navigation remains inset and tracks the real active section', async ({ page, isMobile }) => {
    await page.goto('./')
    await waitForScrollReady(page)
    const topbar = page.locator('.topbar')
    await expect(topbar).toHaveAttribute('data-nav-layout', 'split')
    await expect(topbar).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(topbar).toHaveCSS('pointer-events', 'none')
    for (const tile of await page.locator('.topbar__brand, .topbar__appearance, .topbar__index-tile').all())
      await expect(tile).toHaveCSS('pointer-events', 'auto')
    await expect(topbar).toHaveCSS('position', 'fixed')
    await expect(topbar).toHaveAttribute('data-dock-state', 'top')
    await goToSection(page, 'about')
    await expect(topbar).toHaveAttribute('data-dock-state', 'scrolled')
    const box = await topbar.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThan(0)
    expect(box!.y).toBeGreaterThan(0)
    expect(box!.x + box!.width).toBeLessThan(page.viewportSize()!.width)
    await expect(page.locator('[data-index-open]')).toBeInViewport()

    if (!isMobile) {
      const active = page.locator('.topbar__nav [aria-current="location"]')
      await expect(active).toHaveCount(1)
      await expect(active).toHaveAttribute('href', '#about')
      await assertIndicatorAligned(page, active)
      const research = await pointAt(page, page.locator('.topbar__nav a[href="#publications"]'))
      await assertIndicatorAligned(page, page.locator('.topbar__nav a[href="#publications"]'))
      await page.mouse.click(research.x, research.y)
      await expect(page.locator('#publications')).toBeFocused()
      await expect(active).toHaveAttribute('href', '#publications')
      await assertIndicatorAligned(page, active)
      await expect(page.locator('#publications-title')).toBeInViewport()
    }

    await goToSection(page, 'contact')
    await expect(topbar).toBeInViewport()
    await expect(page.locator('#contact-title')).toBeInViewport()
  })
})
