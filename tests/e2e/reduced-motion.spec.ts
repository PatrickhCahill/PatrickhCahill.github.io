import { expect, test } from '@playwright/test'
import { features, projectCount } from '../helpers/cv'
import { waitForScrollReady } from './scroll-helpers'

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('scroll and reveal content is visible without scrolling', async ({ page }) => {
    await page.goto('./')
    await waitForScrollReady(page)

    expect(await page.evaluate(() => window.scrollY)).toBe(0)

    const items = await page.evaluate(() => {
      const elements = [
        ...document.querySelectorAll<HTMLElement>('[data-scroll], [data-reveal]'),
      ]

      return elements.map((element) => {
        const style = getComputedStyle(element)
        return {
          className: typeof element.className === 'string'
            ? element.className
            : '',
          display: style.display,
          visibility: style.visibility,
          opacity: Number(style.opacity),
        }
      })
    })

    expect(items.length).toBeGreaterThan(0)

    const hidden = items.filter(item =>
      item.opacity === 0 || item.display === 'none' || item.visibility === 'hidden',
    )
    expect(hidden, JSON.stringify(hidden, null, 2)).toEqual([])
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
    await expect(page.locator('html')).not.toHaveAttribute('data-smooth-scroll', 'true')
    if (projectCount() >= 2) {
      await expect(page.locator('[data-project-exhibition]')).not.toHaveAttribute('data-project-scroll', 'true')
      const first = await page.locator('#project-1').boundingBox()
      const second = await page.locator('#project-2').boundingBox()
      expect(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height)
    }
  })

  test('changing the system preference tears down and restores scroll effects', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('./')
    await waitForScrollReady(page)
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full')
    if (!isMobile && features.projectExhibition)
      await expect(page.locator('[data-project-exhibition]')).toHaveAttribute('data-project-scroll', 'true')

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
    await expect(page.locator('html')).not.toHaveAttribute('data-smooth-scroll', 'true')
    if (projectCount() > 0)
      await expect(page.locator('[data-project-exhibition]')).not.toHaveAttribute('data-project-scroll', 'true')
    await expect(page.locator('.hero__pin')).toHaveCSS('position', 'static')
    await expect(page.locator('#about [data-ink-word]').first()).toHaveCSS('opacity', '1')
    await expect(page.locator('#about [data-title] .char').first()).toHaveCSS('transform', 'none')

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full')
    if (!isMobile && features.projectExhibition)
      await expect(page.locator('[data-project-exhibition]')).toHaveAttribute('data-project-scroll', 'true')
  })
})
