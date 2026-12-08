import { expect, test } from '@playwright/test'
import { cv } from '../helpers/cv'
import { waitForScrollReady } from './scroll-helpers'

test.describe('configurable hero', () => {
  test('type remix changes the arrangement without changing the name or character widths', async ({ page }) => {
    test.skip(!cv.hero.typography.mixed || !cv.hero.typography.shuffle, 'Type remix is disabled in configuration')
    await page.goto('./')
    await waitForScrollReady(page)
    const heading = page.locator('[data-type-mix]')
    const glyphs = heading.locator('[data-type-glyph]')
    await expect(heading).toHaveAccessibleName(cv.basics.name)
    await expect.poll(() => heading.locator('[data-hero-letter]').evaluateAll(elements => elements.every((element) => {
      const style = getComputedStyle(element)
      const transform = style.transform === 'none'
        ? undefined
        : style.transform
      return Number(style.opacity) === 1 && new DOMMatrixReadOnly(transform).isIdentity
    }))).toBe(true)
    const before = await glyphs.evaluateAll(elements => elements.map(element => element.getAttribute('data-type-variant')))
    const text = await heading.textContent()
    const widths = await heading.locator('[data-hero-letter]').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().width))

    await page.locator('[data-type-remix]').click()
    await expect.poll(async () => JSON.stringify(await glyphs.evaluateAll(elements => elements.map(element => element.getAttribute('data-type-variant')))) !== JSON.stringify(before)).toBe(true)
    expect(await heading.textContent()).toBe(text)
    expect(await heading.locator('[data-hero-letter]').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().width))).toEqual(widths)
    await expect(heading).toHaveAccessibleName(cv.basics.name)
  })

  test('reduced motion keeps the full name accessible', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./')
    await waitForScrollReady(page)
    await expect(page.locator('#hero-title')).toHaveAccessibleName(cv.basics.name)
    if (cv.hero.typography.mixed && cv.hero.typography.shuffle) {
      await page.locator('[data-type-remix]').click()
      await expect(page.locator('[data-type-mix]')).toHaveAttribute('data-type-iteration', String(cv.hero.typography.seed + 1))
      expect(await page.locator('[data-type-glyph]').evaluateAll(elements => elements.flatMap(element => element.getAnimations()).length)).toBe(0)
    }
  })
})
